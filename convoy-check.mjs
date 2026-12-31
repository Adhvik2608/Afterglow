// Full Chrome clients on isolated saves. Use real menus, renderer, room worker
// and SQLite tables. The harness stages destinations and a host weather change.
// node convoy-check.mjs [--canvas | --mixed] [--relay] [--wan]
// Mixed runs a WebGL host and a separate WebGL-disabled Chrome guest.
import {DatabaseSync} from 'node:sqlite'
import {readFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import assert from 'node:assert/strict'
import {build} from 'esbuild'
import {chromium} from 'playwright'
import {roomAPI} from './room-worker.js'

const forceTurn=process.argv.includes('--turn')
const env=forceTurn?{TURN_SHARED_SECRET:process.env.TURN_SHARED_SECRET,TURN_URLS:process.env.TURN_URLS}:{}
if(forceTurn)assert.ok(env.TURN_SHARED_SECRET&&env.TURN_URLS)
const canvas=process.argv.includes('--canvas'),mixed=process.argv.includes('--mixed')
const river=true
assert.ok(!(canvas&&mixed),'Choose one renderer mode')
const mode=mixed?'WebGL host + Canvas guest':canvas?'Canvas':'WebGL'
const root=new URL('.',import.meta.url),read=file=>readFileSync(new URL(file,root),'utf8')
const base='https://afterglow.example/',endpoint=base+'api/race'
const db=new DatabaseSync(':memory:')
db.exec(read('0000_rooms.sql'))
const DB={prepare(sql){return {bind(...args){
 const statement=db.prepare(sql)
 return {first:()=>statement.get(...args),run:()=>statement.run(...args)}
}}},batch(items){for(const item of items)item.run()}}
const riverTools=river?`
import {streetRoster as visitRoster} from './street-visits.js'
import {setClimate as setHostWeather} from './climate.js'
window.setBridgeWeather=()=>setHostWeather(g,'Heavy Rain',17,false)
window.parkAt=p=>relocate(g,p.x,p.z,p.a,true,true)
window.visitorsAt=id=>{
  const pool=visitRoster(g)
  return pool.crowd.slice(g.walkers,pool.walkers).filter(p=>p.placeId===id)
    .map(p=>[p.actorId,p.stage,p.x,p.z,p.skin,p.jacket,p.hair])
}`:''
const script=(await build({bundle:true,minify:true,write:false,target:'es2020',
 stdin:{resolveDir:fileURLToPath(root),contents:read('main.js')+'\nwindow.state=()=>g;window.cashNow=bank;'+riverTools}
})).outputFiles[0].text
const html=read('base.html')
 .replace('/*SHELL*/',()=>read('shell.css').replace('GRIDART',readFileSync(new URL('grid.webp',root)).toString('base64')))
 .replace('/*MAIN*/',()=>script.replace(/<\/script/gi,'<\\/script'))
const launch=flat=>chromium.launch({channel:'chrome',headless:true,args:[
 flat?'--disable-webgl':'--enable-unsafe-swiftshader','--disable-background-timer-throttling',
 '--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows'
]})
const browser=await launch(canvas)
let fallback,dropNext=false,dropped=null,interrupted=0
const errors=[],pages=[],wire=[]
async function client(url,cash){
 if(mixed&&pages.length===1)fallback=await launch(true)
 const page=await (fallback||browser).newPage({viewport:{width:760,height:464}})
 const id=pages.push(page)-1
 if(process.argv.includes('--redial'))await page.addInitScript(()=>{
   window.channelsUsed=0
   const send=RTCDataChannel.prototype.send
   RTCDataChannel.prototype.send=function(body){
     if(this.label==='road'&&window.road!==this){window.road=this;window.channelsUsed++}
     return send.call(this,body)
   }
 })
 if(process.argv.includes('--oneway')&&id===0)await page.addInitScript(()=>{
   const send=RTCDataChannel.prototype.send
   RTCDataChannel.prototype.send=function(body){
     if(window.dropPoses&&[32,52].includes(body.byteLength))return
     return send.call(this,body)
   }
 })
 if(forceTurn)await page.addInitScript(()=>{
   const Real=window.RTCPeerConnection
   window.RTCPeerConnection=class extends Real{
     constructor(config){super({...config,iceTransportPolicy:'relay'})}
   }
 })
 if(process.argv.includes('--relay'))await page.addInitScript(()=>{window.RTCPeerConnection=undefined})
 page.setDefaultTimeout(23000)
 page.on('pageerror',e=>errors.push([id,e.message]))
 page.on('requestfailed',req=>{
   if(dropped?.request===req){interrupted++;return}
   errors.push([id,'Unexpected network failure',req.failure()?.errorText])
 })
 page.on('console',m=>{
   if(m.type()!=='error')return
   if(id===1&&dropped&&m.location().url===endpoint&&m.text().includes('net::ERR_CONNECTION_RESET')&&!dropped.reported){
     dropped.reported=true
     return
   }
   errors.push([id,m.text().slice(-560)])
 })
 await page.addInitScript(money=>localStorage.setItem('vesper.afterglow.racing.v2',JSON.stringify({
   cash:money,settings:{quality:'eco',mute:true,radio:false,stable:true,resolution:.55,adaptive:false}
 })),cash)
 await page.route('**/*',async route=>{
   const req=route.request()
   if(req.url()!==endpoint){
     if(req.isNavigationRequest()&&req.url().startsWith(base))return route.fulfill({contentType:'text/html',body:html})
     return route.fulfill({status:204})
   }
   const body=req.postData(),msg=JSON.parse(body)
   // Vary each half of the delay deterministically. Drop one guest response
   // *after* committing its frame so the next request has an old baseline.
   const wan=process.argv.includes('--wan')
   const lag=wan&&msg.action==='convoy.pulse'?75+(msg.frame[0]*17+id*3)%128:wan&&msg.action==='convoy.sync'?90+msg.frame[0]*17%62:mixed&&msg.action==='convoy.sync'?25+(msg.frame[0]*8+id*5)%21:0
   if(lag)await delay(lag)
   if(msg.world&&/"(?:cash|balance|wallet|inventory|spent|bank|career|stats|mods|save)"\s*:/i.test(JSON.stringify(msg.world))){
     errors.push([id,'Private player state in shared world update'])
   }
   if(wan&&msg.action==='convoy.pulse'&&msg.frame[0]%6===0)return route.fulfill({status:200,body:'{"near":[]}',contentType:'application/json'})
   const reply=await roomAPI(new Request(endpoint,{method:'POST',body,headers:{'content-type':'application/json'}}),{DB,...env})
   const data=await reply.text(),response=JSON.parse(data)
   if(response.world?.events?.some(r=>r[3]<=-4)&&wire.length%4===0)console.log('relayed',id,response.world.events[0])
   if(!reply.ok)errors.push([id,msg.action,reply.status,response.error])
   if(msg.action==='convoy.sync')wire.push({id,owner:response.world?.owner,version:msg.world?.v,
      cars:!!response.world?.street?.cars,people:!!response.world?.street?.people,
      venue:!!msg.world?.indoor,latency:lag*2,bytes:Buffer.byteLength(body)})
   if(lag)await delay(lag)
   if(dropNext&&id===1&&reply.ok&&response.world?.street?.cars.length){
     dropNext=false
     dropped={request:req,stamp:response.world.stamp}
     return route.abort('connectionreset')
   }
   return route.fulfill({status:reply.status,body:data,contentType:'application/json'})
 })
 await page.goto(url)
 await page.waitForFunction(()=>document.querySelector('#profile').textContent.length>0)
 return page
}
const click=(p,action)=>p.click('#convoyPanel [data-action='+action+']')
const back=p=>p.click('#convoyPanel header [data-action=close]')
const both=fn=>Promise.all(pages.map(fn))
const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms))
async function until(label,check){
 const deadline=Date.now()+16000
 let result
 do{
   result=await check()
   if(result.ok)return result
   await delay(95)
 }while(Date.now()<deadline)
 assert.fail(label+' '+JSON.stringify(result))
}
import {riverPlanting} from './river-planting.js'
import {riverStops} from './river-plan.js'
import {mkdirSync} from 'node:fs'
const folder=process.env.FRAMES||'reports/convoy'
mkdirSync(folder,{recursive:true})
async function place(page,x,z,a=0,v=0){
 await page.evaluate(p=>{
   const g=state()
   g.place=0;g.density=0;g.damage=g.mods.damage=0
   parkAt(p);g.v=g.speed=p.v
 },{x,z,a,v})
}
const info=p=>p.evaluate(()=>{
 const g=state(),s=g.shared
 const peer=g.meet.peers.list[1-s?.self]
 const cone=g.surfaces.cones.items[0]
 return {pos:[g.x,g.z],recent:peer?.lastContact,hit:s?.lastCrash,v:g.speed,damage:g.damage,wear:peer?.wear,name:peer?.name,label:peer?.label,driver:peer?.walk,
 active:s?.link.active,fast:peer?.fast,rev:s?.props.rev,patch:s?.props.patches.map(e=>e.id),cone:[cone.u,cone.v,cone.turn,cone.age],
 errors:document.querySelector('#convoyPanel [role=status]')?.textContent}
})
try{
 const a=await client(base,173)
 await a.click('#multi');await a.click('[data-act=crewCruise]')
 await a.fill('[data-nick]','Solstice')
 await click(a,'create')
 await a.waitForFunction(()=>state().meet.active)
 const invite=await a.locator('#convoyPanel [data-share] input').inputValue()
 await back(a)
 const b=await client(invite,241)
 await b.waitForFunction(()=>state()?.shared&&!document.querySelector('dialog[open]'))
 await both(p=>p.waitForFunction(()=>state()?.meet.nearby===1))
 await b.waitForFunction(()=>state().meet.peers.list[0].name==='Solstice')
 if(!process.argv.includes('--relay'))await both(p=>p.waitForFunction(()=>state().shared.link.active&&state().meet.peers.list[1-state().shared.self].fast))
 if(process.argv.includes('--redial')){
   const start=Date.now()
   await b.evaluate(()=>window.road.close())
   await both(p=>p.waitForFunction(()=>window.channelsUsed>=2&&state().shared.link.active&&state().meet.peers.list[1-state().shared.self].fast))
   console.log('Road restored on both clients',Date.now()-start,'ms')
 }
 if(forceTurn){
   await both(p=>p.waitForFunction(()=>state().shared.link.turn===1))
   console.log('TURN selected',await both(p=>p.evaluate(()=>state().shared.link.summary)))
 }
 if(process.argv.includes('--oneway')){
   const before=await b.evaluate(()=>state().meet.peers.list[0].pulses)
   await a.evaluate(()=>{window.dropPoses=true})
   await b.waitForFunction(n=>state().meet.peers.list[0].pulses>=n+4,before)
   assert.equal(await a.evaluate(()=>state().shared.link.active),1)
   await a.evaluate(()=>{window.dropPoses=false})
   await b.waitForFunction(()=>state().shared.link.active)
   console.log('One-way loss recovered through motion relay, then back to WebRTC')
 }
 await place(a,3.6,82);await place(b,3.6,96)
 if(process.argv.includes('--relay'))await both(p=>p.waitForFunction(()=>state().meet.peers.list[1-state().shared.self].pulses>1))
 await b.waitForFunction(()=>state().meet.peers.list[0].label)
 await delay(600)
 console.log('Driving',await info(b))
 await b.screenshot({path:folder+'/tag.jpg'})
 await a.keyboard.press('f')
 await b.waitForFunction(()=>state().meet.peers.list[0].walk)
 await delay(750)
 await b.screenshot({path:folder+'/foot.jpg'})
 console.log('Walking',await info(b))
 await a.keyboard.press('f')
 await a.waitForFunction(()=>!state().walking)
 await place(a,3.6,80);await place(b,3.6,93)
 await delay(700)
 await b.evaluate(()=>{state().v=state().speed=18})
 await both(p=>p.waitForFunction(()=>state().damage>0))
 await both(p=>p.waitForFunction(()=>state().shared.confirmedImpact))
 const commits=await both(p=>p.evaluate(()=>state().shared.confirmedImpact))
 assert.deepEqual(commits[0],commits[1])
 console.log('Common impact',commits[0])
 await delay(1300)
 const hits=await both(p=>p.evaluate(()=>state().shared.props.patches.filter(e=>e.id===25).map(e=>e.seq)))
 assert.deepEqual(hits,[[commits[0].seq],[commits[0].seq]])
 console.log('One confirmed collision per driver',hits)
 console.log('Peer crash',await both(info))
 await both(p=>p.waitForFunction(()=>state().meet.peers.list[1-state().shared.self].wear))
 await place(a,1450,-4234);await place(b,1459.5,-4237,0,15)
 await both(p=>p.waitForFunction(()=>state().surfaces.cones.items[0].age===2))
 const pair=await both(info)
 console.log('Shared knockdown',pair)
 assert.deepEqual(pair[0].cone,pair[1].cone)
 const c=await client(invite,283)
 await c.waitForFunction(()=>state().shared?.props.cones[0])
 await place(c,1449,-4254)
 await c.waitForFunction(()=>state().surfaces.cones.items[0].age===2)
 assert.deepEqual((await info(c)).cone,pair[0].cone)
 console.log('Late join matched')
 const stop=riverStops[0],plant=riverPlanting(stop.x,stop.z,264)[0],angle=plant.a+Math.PI/2
 await place(a,plant.x+15,plant.z)
 await place(c,plant.x-16,plant.z)
 await place(b,plant.x-Math.sin(angle)*7,plant.z+Math.cos(angle)*7,angle,15)
 await both(p=>p.waitForFunction(()=>[19,20].every(id=>state().shared.props.patches.some(e=>e.id===id))))
 const stamps=await both(p=>p.evaluate(()=>state().shared.props.patches.map(e=>e.seq)))
 console.log('Foliage and wood hit',stamps)
 assert.deepEqual(stamps[0],stamps[1]);assert.deepEqual(stamps[1],stamps[2])
 assert.deepEqual(errors,[])
 console.log('PASS three clients')
}finally{
 for(const p of pages)console.log(await info(p).catch(()=>null))
 console.log(errors.slice(0,4))
 await fallback?.close();await browser.close();db.close()
}

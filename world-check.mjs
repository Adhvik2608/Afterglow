// Full Chrome clients on isolated saves. Use real menus, renderer, room worker
// and SQLite tables. The harness stages destinations and a host weather change.
// node world-check.mjs [--canvas | --mixed] [--river]
// Mixed runs a WebGL host and a separate WebGL-disabled Chrome guest.
import {DatabaseSync} from 'node:sqlite'
import {readFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import assert from 'node:assert/strict'
import {build} from 'esbuild'
import {chromium} from 'playwright'
import {roomAPI} from './room-worker.js'

const canvas=process.argv.includes('--canvas'),mixed=process.argv.includes('--mixed')
const river=process.argv.includes('--river')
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
   errors.push([id,m.text().slice(-280)])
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
   const lag=mixed&&msg.action==='convoy.sync'?25+(msg.frame[0]*8+id*5)%21:0
   if(lag)await delay(lag)
   if(msg.world&&/"(?:cash|balance|wallet|inventory|spent|bank|career|stats|mods|save)"\s*:/i.test(JSON.stringify(msg.world))){
     errors.push([id,'Private player state in shared world update'])
   }
   const reply=await roomAPI(new Request(endpoint,{method:'POST',body,headers:{'content-type':'application/json'}}),{DB})
   const data=await reply.text(),response=JSON.parse(data)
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
async function street(){
 const pair=await both(page=>page.evaluate(()=>{
   const g=state()
   return {frame:g.frame,cars:g.traffic.slice(0,g.count).map(c=>[c.id,c.x,c.z,c.a,c.v]),
     people:g.crowd.slice(0,g.walkers).map((p,i)=>[i,p.x,p.z,p.angle,p.speed,p.skin,p.jacket,p.hair])}
 }))
 function matched(key,tolerance){
   const rows=pair[0][key],other=pair[1][key]
   let close=0,moving=0
   for(const [i,x,z,a,v,...style] of rows){
     const peer=other[i]
     if(!peer||peer[0]!==i||style.some((value,index)=>value!==peer[5+index]))continue
     if(Math.hypot(peer[1]-x,peer[2]-z)>tolerance||Math.cos(peer[3]-a)<.72)continue
     close++
     if(v>.5&&peer[4]>.5)moving++
   }
   const n=Math.min(rows.length,other.length)
   return {ok:n>=4&&rows.length===other.length&&close>=n*.9&&moving>=1,close,moving,n}
 }
 const cars=matched('cars',5.8),people=matched('people',1.25)
 return {ok:cars.ok&&people.ok,cars,people}
}
async function driveTo(page,x,z){
 await page.evaluate(([x,z])=>{
   const g=state()
   Object.assign(g,{x,z,a:0,speed:0,v:0,slide:0,yawRate:0,turn:0,heat:false})
 },[x,z])
}
async function cafe(page,index){
 await driveTo(page,6,63+index*6)
 await page.waitForFunction(()=>state().v<1&&!state().airborne&&!state().garage)
 await page.keyboard.press('f')
 await page.waitForFunction(()=>state().walking&&!state().character.entry)
 await page.evaluate(()=>{
   const g=state(),a=g.cityPlaces.find(p=>p.id===5050)
   g.x=a.x;g.z=a.z;g.character.floorY=a.floor;g.a=g.character.yaw=a.a
 })
 await page.waitForFunction(()=>state().nearPlace?.id===5050)
 await page.keyboard.press('y')
 await page.waitForFunction(()=>state().room?.id===5050)
 assert.equal(await page.evaluate(()=>state().room.type),'cafe')
}
async function parkAt(page,p){
 assert.ok(await page.evaluate(point=>window.parkAt(point),p))
 await page.waitForFunction(()=>state().v<1&&!state().airborne&&!state().walking)
}
async function moveForward(page,distance){
 const [x,z,a,fixed]=await page.evaluate(()=>[state().x,state().z,state().a,state().walking&&state().flat])
 // The top-down Canvas map faces north. Use the closest compass keys
 // there, while walking straight ahead in the orbit view.
 const keys=fixed?['w','wd','d','ds','s','sa','a','aw'][(8+Math.round(a*4/Math.PI))%8]:'w'
 for(const key of keys)await page.keyboard.down(key)
 try{
   await page.waitForFunction(([x,z,d])=>Math.hypot(state().x-x,state().z-z)>d,[x,z,distance])
 }finally{for(const key of keys)await page.keyboard.up(key)}
}
async function riverWorld(){
 const {riverStops,riverRoads,riverSample,bridgeMid,nearRiverRoad}=await import('./river-plan.js')
 const start=riverStops[0],road=riverRoads()[nearRiverRoad(start.x,start.z).id]
 const s=nearRiverRoad(start.x,start.z).s
 assert.ok(await pages[0].evaluate(()=>window.setBridgeWeather()))
 await both((page,i)=>parkAt(page,riverSample(road,s-12*i,3.3)))
 await both(p=>p.waitForFunction(()=>{
   const g=state()
   return g.meet.nearby===1&&g.shared.owner===0&&g.count>3&&g.traffic[0].x>7000&&
     g.walkers>3&&g.crowd[0].x>7000&&g.meet.peers.list[1-g.shared.self].x>7000
 }))
 const match=await until('Prism Bridge shared traffic',street)
 const climate=await until('Heavy rain at 17:00 on host and guest',async()=>{
   const pair=await both(page=>page.evaluate(()=>{
     const g=state()
     return {name:g.weather,hour:g.hour,rate:g.clockRate,rain:g.rain,wet:g.wetness,sky:g.shared.climate}
   }))
   const packet=pair[1].sky
   const ok=pair.every(p=>p.name==='Heavy Rain'&&Math.abs(p.hour-17)<1/60&&p.rate===0&&
       p.rain>.55&&p.wet>.5)&&packet?.[0]===4&&packet[1]===1020&&packet[2]===0&&
       Math.abs(pair[0].rain-pair[1].rain)<.08&&Math.abs(pair[0].wet-pair[1].wet)<.07
   return {ok,pair}
 })
 console.log('Convoy weather and time',JSON.stringify(climate.pair))
 await both(p=>moveForward(p,7))
 const speeds=await both(p=>p.evaluate(()=>state().v))
 assert.ok(speeds.every(v=>v>1))
 console.log('Prism Bridge driving, speeds (m/s)',speeds,match)
 // Start at the shoulder of the elevated span, then use the real exit
 // and walk controls. Compare each character to the other client's view.
 await both((p,i)=>parkAt(p,riverSample(road,bridgeMid(road)-12*i,2.6-road.width/2)))
 await both(async p=>{
   await p.keyboard.press('f')
   await p.waitForFunction(()=>state().walking&&!state().character.entry)
   await moveForward(p,2)
 })
 const feet=await until('Bridge foot poses and floor heights',async()=>{
   const pair=await both(page=>page.evaluate(()=>{
     const g=state(),p=g.meet.peers.list[1-g.shared.self]
     return {actual:[g.x,g.z,g.character.floorY],remote:p.walk?[p.wx,p.wz,p.floorY]:null}
   }))
   const ok=pair.every(({actual:[x,z,y]},i)=>{
     const p=pair[1-i].remote
     return p&&y>6&&Math.abs(p[2]-y)<.2&&Math.hypot(x-p[0],z-p[1])<.5
   })
   return {ok,pair}
 })
 console.log('Both guests on foot above water',JSON.stringify(feet.pair))
 // Locate a real river venue through the live city registry.
 await both((page,i)=>parkAt(page,riverSample(road,s-12*i,3.3)))
 await pages[0].waitForFunction(()=>state().cityPlaces.some(v=>v.type==='cafe'&&v.id>=500000))
 const door=await pages[0].evaluate(()=>{
   const g=state(),distance=p=>Math.hypot(p.x-g.x,p.z-g.z)
   return g.cityPlaces.filter(p=>p.type==='cafe'&&p.id>=500000).sort((a,b)=>distance(a)-distance(b))[0]
 })
 const {id,a}=door,f=Math.sin(a),h=Math.cos(a)
 await both(async (p,i)=>{
   // Approach from the apron outside the shop with room to open the door.
   const side=1.86+(i?1.15:-1.15)
   await parkAt(p,{x:door.x-5.5*f+side*h,z:door.z+5.5*h+side*f,a})
   await p.keyboard.press('f')
   await p.waitForFunction(()=>state().walking&&!state().character.entry)
   await moveForward(p,2.75)
   await p.waitForFunction(id=>state().nearPlace?.id===id,id)
 })
 const guests=await until('Shared river shop door visits',async()=>{
   const [u,v]=await both(p=>p.evaluate(id=>window.visitorsAt(id),id))
   const ok=u.length>0&&u.length===v.length&&u.every(([key,stage,x,z,...look])=>
     v.some(row=>row[0]===key&&row[1]===stage&&Math.hypot(x-row[2],z-row[3])<.65&&
       look.every((value,i)=>value===row[i+4])))
   return {ok,u,v}
 })
 console.log('Door visits matched at',door.name,id,guests.u.map(row=>row.slice(0,2)))
 await both(async p=>{
   await p.keyboard.press('y')
   await p.waitForFunction(id=>state().room?.id===id,id)
   assert.equal(await p.evaluate(()=>state().room.type),'cafe')
 })
 console.log('Both entered',door.name)
}
try{
 const host=await client(base,173)
 await host.click('#multi');await host.click('[data-act=crewCruise]')
 await click(host,'create')
 await host.waitForFunction(()=>state().meet.active)
 const invite=await host.locator('#convoyPanel [data-share] input').inputValue()
 assert.equal(new URL(invite).searchParams.get('mode'),'Cruise')
 const guest=await client(invite.replace('&go=1',''),241)
 await click(guest,'join')
 await guest.waitForFunction(()=>state().meet.active)
 await both(back)
 await both(async (p,id)=>{
   await p.waitForFunction(()=>state().meet.nearby===1&&state().count>3&&state().walkers>3)
   assert.equal(await p.evaluate(()=>state().flat),canvas||mixed&&id===1)
 })
 await both(p=>p.waitForFunction(()=>state().time>5))
 const starts=await both(p=>p.evaluate(()=>[state().x,state().z,state().speed]))
 for(const [i,[x,z,v]] of starts.entries()){
   assert.ok(Math.hypot(x-(i?7.55:3.6),z-87-i*6.5)<.1&&Math.abs(v)<.1,'Preserve host and park joining guest '+[i,x,z,v])
 }
 console.log(mode,'live invitation joined, stationary curb positions',starts)
 await both((page,i)=>page.waitForFunction(id=>{
   const s=state().shared
   return s?.owner===0&&s.self===id&&(!id||s.stamp>0)
 },i))
 const first=await until('Shared cars and walking NPCs',street)
 console.log('Outdoor world',first)
 if(mixed){
   dropNext=true
   await until('Drop a guest sync',async()=>({ok:interrupted===1&&dropped?.stamp>0,interrupted}))
   await guest.waitForFunction(stamp=>{
     const g=state()
     return g.shared?.owner===0&&g.shared.following&&g.shared.stamp>stamp&&g.meet.nearby===1
   },dropped.stamp)
   const recovered=await until('Street convergence after lost response',street)
   console.log('Recovered after one dropped guest response',recovered)
 }
 await driveTo(guest,531.6,87)
 await guest.waitForFunction(()=>state().shared.owner===1&&state().count>3)
 await host.waitForFunction(()=>state().shared.owner===0)
 const stamp=await guest.evaluate(()=>state().shared.stamp)
 await driveTo(guest,-3.1,87)
 await guest.waitForFunction(before=>state().shared.owner===0&&state().shared.stamp>before,stamp)
 await until('Rejoined street and NPCs',street)
 console.log('Split to a distant street and rejoined the original street')
 // Leave the replicated car untouched. Aim the guest's vehicle at its rear
 // bumper, then require a real impact and a matching host acknowledgement.
 const target=await guest.evaluate(()=>{
   const g=state(),distance=c=>Math.hypot(c.x-g.x,c.z-g.z)
   const list=g.traffic.slice(0,g.count).filter(c=>c.alive&&!c.bike&&c.id%6!==5&&!c.corner&&distance(c)<118)
   list.sort((a,b)=>distance(a)+a.v*3-distance(b)-b.v*3)
   const c=list[0]
   if(!c)throw Error('No nearby traffic to test a guest collision')
   const gap=4.14
   Object.assign(g,{x:c.x-gap*Math.sin(c.a),z:c.z+gap*Math.cos(c.a),a:c.a,
      speed:29,v:29,slide:0,yawRate:0,heat:false})
   return {id:c.id,x:c.x,z:c.z}
 })
 await guest.waitForFunction(()=>state().incident?.kind==='traffic'&&state().incident.deltaV>2.35)
 await host.waitForFunction(id=>{
   const g=state(),hit=g.shared?.lastCrash
   return hit?.seat===1&&hit.id===id&&hit.deltaV>2.35&&g.incident?.kind==='traffic'&&g.traffic[id].hazards>0
 },target.id)
 const hit=await host.evaluate(()=>{const {id,seat,deltaV}=state().shared.lastCrash;return {id,seat,deltaV}})
 assert.equal(hit.id,target.id)
 console.log('Guest crash received at host with hazards',hit)
 if(river)await riverWorld()
 else {
   await both(cafe)
   console.log('Both entered Ember Café')
 }
 await both(p=>p.waitForFunction(()=>{
   const g=state()
   return g.indoorSync?.activePeers===1&&g.indoorSync.owner===0&&g.indoorStage?.crew.some(p=>p.inside)
 }))
 await both(p=>p.waitForSelector('#roomCompany:visible'))
 const room=await until('Counter crew poses',async()=>{
   const [a,b]=await both(p=>p.evaluate(()=>state().indoorStage.crew.filter(n=>n.inside)
      .map(n=>[n.actorId,n.role,n.x,n.z,n.angle])))
   const common=a.filter(([id,role,x,z,angle])=>b.some(p=>p[0]===id&&p[1]===role&&Math.hypot(p[2]-x,p[3]-z)<.71&&Math.cos(p[4]-angle)>.5))
   return {ok:common.length>=2&&common.length===a.length&&a.length===b.length,total:[a.length,b.length],matched:common.length}
 })
 console.log('Interior crew',room)
 if(river){
   const ground=await host.evaluate(()=>state().room.id)
   const ride=async(p,code)=>{
     await p.keyboard.press('0')
     await p.click('#handset [data-act="floors"]')
     await p.click('#handset [data-act="lift-'+code+'"]')
     await p.waitForFunction(level=>state().floorCode===level,code)
   }
   const together=()=>both(p=>p.waitForFunction(()=>state().indoorSync.activePeers===1&&state().indoorSync.owner===0))
   const apart=()=>both(p=>p.waitForFunction(()=>state().indoorSync.activePeers===0))
   await ride(guest,'L2')
   await apart()
   assert.equal(await host.evaluate(()=>state().room.id),ground)
   await ride(host,'L2')
   await together()
   assert.equal(await host.evaluate(()=>state().room.id),ground+40000000)
   await ride(host,'B1')
   await apart()
   await ride(guest,'B1')
   await together()
   assert.equal(await guest.evaluate(()=>state().room.id),ground+20000000)
   await both(p=>ride(p,'G'))
   await together()
   console.log('Co-op floors isolated and reunited at lounge, motor court and original cafe')
 }
 // Walk a few steps and verify the remote actor follows into the room.
 const start=await host.evaluate(()=>{const p=state().indoorSync.peers[0];return [p.seat,p.x,p.z]})
 assert.equal(start[0],1)
 await guest.keyboard.down('w')
 try{
   await host.waitForFunction(([,x,z])=>{
     const p=state().indoorSync.peers[0]
     return p?.seat===1&&Math.hypot(x-p.x,z-p.z)>.33
   },start)
 }finally{await guest.keyboard.up('w')}
 await until('Guest indoor pose',async()=>{
   const [view,actual]=await both((page,i)=>page.evaluate(id=>{
     const p=id?state().indoorStage:state().indoorSync.peers[0]
     return [p.x,p.z]
   },i))
   const error=Math.hypot(view[0]-actual[0],view[1]-actual[1])
   return {ok:error<.25,error}
 })
 const before=await both(p=>p.evaluate(()=>[cashNow(),state().career.stats.spent]))
 await guest.keyboard.press('t')
 await guest.click('#cityDesk [data-do=buy0]')
 assert.match(await guest.locator('#cityDesk .cdNote').textContent(),/refilled/)
 await host.waitForFunction(()=>state().indoorSync.lastAction?.includes('checked out')&&
   document.querySelector('#roomCompany')?.textContent.includes('Driver 2 checked out'))
 const after=await both(p=>p.evaluate(()=>[cashNow(),state().career.stats.spent]))
 assert.deepEqual(after[0],before[0])
 assert.deepEqual(after[1],[before[1][0]-8,before[1][1]+8])
 await guest.click('#cityDesk [data-do=close]')
 await guest.click('#roomExit')
 await guest.waitForFunction(()=>!state().room)
 await host.waitForFunction(()=>state().indoorSync.activePeers===0&&!!state().room)
 assert.ok(wire.some(m=>m.id===1&&m.version===1&&m.cars&&m.people))
 assert.ok(wire.some(m=>m.id===1&&m.owner===1))
 for(const id of [0,1])assert.ok(wire.some(m=>m.id===id&&m.venue))
 console.log('Guest checkout observed, only guest charged $8, café departure propagated')
 // Check the reverse direction with the other driver outside the same shop.
 await host.keyboard.press('t')
 await host.click('#cityDesk [data-do=buy1]')
 assert.match(await host.locator('#cityDesk .cdNote').textContent(),/refilled/)
 await guest.waitForFunction(()=>state().shared.shopFeed==='Driver 1 checked out'&&!state().room)
 const streetSale=await both(p=>p.evaluate(()=>[cashNow(),state().career.stats.spent]))
 assert.deepEqual(streetSale[0],[before[0][0]-14,before[0][1]+14])
 assert.deepEqual(streetSale[1],after[1])
 console.log('Host checkout delivered to the guest outside, only host charged $14')
 await host.click('#cityDesk [data-do=close]')
 await host.click('#roomExit')
 await host.waitForFunction(()=>!state().room&&state().meet.nearby===1)
 for(const p of [guest,host]){
   await p.evaluate(()=>state().meet.menu())
   await click(p,'leave')
   await p.waitForFunction(()=>!state().meet.active)
   if(p===guest)await host.waitForFunction(()=>state().meet.nearby===0)
 }
 await until('Server processed the last leave request',async()=>({
   ok:db.prepare('SELECT COUNT(*) AS n FROM vesper_rooms').get().n===0
 }))
 if(mixed){
   assert.equal(interrupted,1)
   const delays=wire.map(m=>m.latency)
   assert.ok(delays.every(ms=>ms>=50&&ms<=90))
   console.log('Injected round-trip delay (ms)',Math.min(...delays),'to',Math.max(...delays))
 }
 assert.deepEqual(errors,[])
 console.log(mode,'both seats left, room deleted, no unexpected errors. Syncs:',wire.length,'peak request bytes:',Math.max(...wire.map(m=>m.bytes)))
}catch(e){
 console.error('Console/API errors',errors.slice(-4),'latest syncs',wire.slice(-4))
 for(const page of pages)console.error(await page.evaluate(()=>{
   const g=window.state?.()
   return {x:g?.x,z:g?.z,frame:g?.frame,near:g?.meet?.nearby,flat:g?.flat,walking:g?.walking,
     active:g?.meet?.active,garage:g?.garage,room:g?.room?.id,peers:g?.indoorSync?.activePeers,
     action:g?.indoorSync?.lastAction,owner:g?.shared?.owner,stamp:g?.shared?.stamp,
     crash:g?.shared?.lastCrash,localImpact:g?.incident?.kind,activeDoors:g?.nearPlace?.id,
     stage:g?.indoorStage&&[g.indoorStage.x,g.indoorStage.z],
     dialog:document.querySelector('dialog[open]')?.id,status:document.querySelector('#convoyPanel [role=status]')?.textContent}
 }).catch(()=>null))
 throw e
}finally{
 await fallback?.close()
 await browser.close()
 db.close()
}

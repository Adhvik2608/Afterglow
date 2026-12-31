// Chrome QA for the full driving and camera path. Private in-memory build,
// local SQLite room and fresh browser profiles. No remote services needed.
// node stunt-check.mjs [output-directory]
import {chromium} from 'playwright'
import {build} from 'esbuild'
import {DatabaseSync} from 'node:sqlite'
import {readFileSync,mkdirSync} from 'node:fs'
import {resolve,join} from 'node:path'
import {fileURLToPath} from 'node:url'
import assert from 'node:assert/strict'
import {roomAPI} from './room-worker.js'
const root=new URL('.',import.meta.url)
const read=f=>readFileSync(new URL(f,root),'utf8')
const output=resolve(process.argv[2]||fileURLToPath(new URL('../../district/stunts/',root)))
mkdirSync(output,{recursive:true})
const source=read('main.js'),entry='function loop(now){'
assert.ok(source.includes(entry))
// Drive the actual main.js simulation and paint callbacks on a deterministic
// clock. Low software rendering throughput cannot affect timing assertions.
const driver=String.raw`
window.driver=()=>g
window.stage=(i,enabled,pov,speed)=>{
 window.stuntManual=true
 if(!g.roam||g.flat||g.mode!=='Cruise'||!three)throw Error('WebGL free roam required')
 settings.jumpCam=enabled;settings.stable=false;view=pov;acc=0
 g.density=0;g.clock='Day';g.rain=g.wetness=0
 setClimate(g,'Clear',17.2,true)
 if(!relocate(g,1400+i*264,-4352.4,Math.PI*.5,true))throw Error('Could not stage takeoff')
 g.speed=g.v=speed;g.gear=4
 let ticks=0,peak=0,heading=0,landed=false,launch=0,blended=0,flags=0
 const start=g.time,wall=Math.max(performance.now(),lastHud+50)
 function frame(){
   for(let k=0;k<5;k++){
     const was=g.airborne
     if(g.shotBlend>.8)blended++
     worldTime+=fixed;ticks++;simulate(fixed)
     if(g.cinematicJump){launch=g.jumpIndex;flags++}
     if(was&&!g.airborne)landed=true
   }
   paint(wall+1000*ticks*fixed,false)
   const blend=g.shotBlend||0
   peak=Math.max(peak,blend)
   const angle=Math.abs(Math.atan2(Math.sin(g.cameraHeading-g.a),Math.cos(g.cameraHeading-g.a)))
   if(g.airborne)heading=Math.max(heading,angle)
   return {launch,flags,peak,heading,angle,blend,blended,ticks,elapsed:g.time-start,wall:ticks*fixed,
     mode:g.viewMode,cam:view,air:g.airborne,index:g.jumpIndex,hit:g.hit,landed,online:g.meet.active,
     y:g.vehicleY,speed:g.speed,impact:g.landingSpeed||0,active:g.cinematicJump,flat:g.flat}
 }
 window.phase=phase=>{
   let state
   for(let i=0;i<90;i++){
     state=frame()
     if(phase==='takeoff'&&state.air&&g.airTime>.62||
        phase==='landing'&&state.landed||
        phase==='settled'&&state.landed&&state.blend===0&&g.time-g.landedAt>.95)return state
   }
   throw Error('Timeout '+phase+' '+JSON.stringify(state))
 }
 return frame()
}
`
const script=(await build({stdin:{resolveDir:fileURLToPath(root),contents:
  source.replace(entry,entry+'if(window.stuntManual){requestAnimationFrame(loop);return}')+driver},
  bundle:true,minify:true,write:false,target:'es2020'})).outputFiles[0].text
const html=read('base.html')
 .replace('/*SHELL*/',()=>read('shell.css').replace('GRIDART',readFileSync(new URL('grid.webp',root)).toString('base64')))
 .replace('/*MAIN*/',()=>script.replace(/<\/script/gi,'<\\/script'))
const db=new DatabaseSync(':memory:')
db.exec(read('0000_rooms.sql'))
const DB={prepare(sql){return {bind(...args){
 const q=db.prepare(sql);return {first:()=>q.get(...args),run:()=>q.run(...args)}
}}},batch(items){for(const q of items)q.run()}}
const base='https://afterglow.example/',errors=[]
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader','--disable-background-timer-throttling','--disable-renderer-backgrounding']})
async function open(url=base,guest=false){
 const p=await browser.newPage({viewport:guest?{width:720,height:420}:{width:1152,height:648}})
 p.setDefaultTimeout(30000)
 p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
 p.on('console',m=>{if(m.type()==='error'||m.text().includes('Switching to pixel mode')){
   errors.push(m.text().slice(0,300));console.error(m.text().slice(0,480))
 }})
 await p.addInitScript(guest=>{
   localStorage.setItem('vesper.afterglow.racing.v2',JSON.stringify({settings:{jumpCam:true,mute:true,stable:false,
     adaptive:false,quality:guest?'eco':'showcase',radio:false}}))
   if(guest){
     const get=HTMLCanvasElement.prototype.getContext
     HTMLCanvasElement.prototype.getContext=function(k,...args){return k.startsWith('webgl')?null:get.call(this,k,...args)}
   }
 },guest)
 await p.route('**/*',async route=>{
   const req=route.request()
   if(req.url()===base+'api/race'){
     const r=await roomAPI(new Request(req.url(),{method:'POST',body:req.postData(),headers:{'content-type':'application/json'}}),{DB})
     return route.fulfill({status:r.status,contentType:'application/json',body:await r.text()})
   }
   if(req.isNavigationRequest()&&req.url().startsWith(base))return route.fulfill({contentType:'text/html',body:html})
   return route.fulfill({status:204})
 })
 await p.goto(url)
 await p.waitForFunction(()=>document.querySelector('#profile').textContent.length)
 return p
}
async function jump(p,i,enabled,pov,online=false){
 const name=online?'convoy':!enabled?'camera-off':'launch-'+(i+1)
 const stage=await p.evaluate(args=>window.stage(...args),[i,enabled,pov,38+i*3])
 assert.equal(stage.flat,false)
 assert.equal(stage.mode,pov)
 assert.equal(stage.online,online)
 const phase=id=>p.evaluate(k=>window.phase(k),id)
 const takeoff=await phase('takeoff')
 assert.equal(takeoff.active,true)
 assert.equal(takeoff.index,i+1)
 assert.equal(takeoff.mode,pov)
 assert.equal(takeoff.hit,0)
 const capture=tag=>p.screenshot({path:join(output,name+'-'+tag+'.jpg'),quality:92})
 await capture('air')
 const landing=await phase('landing')
 assert.ok(landing.landed&&!landing.active&&landing.impact>7)
 const end=await phase('settled')
 assert.ok(!end.air&&!end.active)
 assert.equal(end.mode,pov)
 assert.equal(end.cam,pov)
 assert.ok(end.angle<.08)
 assert.equal(end.blend,0)
 assert.equal(end.hit,0)
 if(enabled&&!online){
   assert.ok(takeoff.blend>.8&&takeoff.heading>.24&&end.heading<1.12,JSON.stringify(takeoff))
   assert.ok(landing.blend>0&&landing.blend<end.peak&&end.peak>.95,JSON.stringify(landing))
   assert.ok(end.wall-end.elapsed>.2)
 }else{
   assert.equal(end.peak,0)
   assert.ok(Math.abs(end.elapsed-end.wall)<1e-5)
 }
 if(i===2&&!online)await capture('return')
 console.log(name,JSON.stringify({pov,peak:end.peak,heading:takeoff.heading,impact:landing.impact,return:end.blend,
   simulation:end.elapsed,clock:end.wall,online:end.online}))
}
const click=(p,action)=>p.click('#convoyPanel [data-action='+action+']')
try{
 const p=await open()
 await p.click('#heist')
 await p.waitForSelector('#web:visible')
 await p.waitForFunction(()=>window.driver()?.roam&&driver().time>.1)
 for(let i=0;i<3;i++)await jump(p,i,true,i%2)
 await jump(p,0,false,0)
 await p.evaluate(()=>driver().meet.menu('Cruise'))
 await click(p,'create')
 await p.waitForFunction(()=>driver().meet.active)
 const invite=await p.locator('#convoyPanel [data-share] input').inputValue()
 const guest=await open(invite.replace('&go=1',''),true)
 await click(guest,'join')
 await guest.waitForFunction(()=>driver().meet.active)
 await guest.click('#convoyPanel header [data-action=close]')
 await p.click('#convoyPanel header [data-action=close]')
 await p.waitForFunction(()=>!driver().garage&&driver().meet.peers.list[1].marker)
 await jump(p,1,true,1,true)
 assert.deepEqual(errors,[])
 console.log('Three ramps, two returning POVs, camera-off and a live two-client convoy passed.')
}finally{await browser.close();db.close()}

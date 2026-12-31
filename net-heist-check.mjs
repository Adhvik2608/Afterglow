// Chrome integration test. Uses the production dispatcher and SQLite in
// memory. Scripted transforms stand in for the players' steering input.
import {DatabaseSync} from 'node:sqlite'
import {readFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import assert from 'node:assert/strict'
import {build} from 'esbuild'
import {chromium} from 'playwright'
import {roomAPI} from './room-worker.js'
const canvas=process.argv.includes('--canvas')
const db=new DatabaseSync(':memory:')
db.exec(readFileSync(new URL('./0000_rooms.sql',import.meta.url),'utf8'))
const DB={prepare(query){return {bind(...values){
 const stmt=db.prepare(query)
 return {first:()=>stmt.get(...values),run:()=>stmt.run(...values)}
}}},batch(items){for(const item of items)item.run()}}
const code=(await build({bundle:true,write:false,stdin:{resolveDir:fileURLToPath(new URL('.',import.meta.url)),contents:`
 import {createDrive} from './roam-drive.js'
 import {meetWorld} from './net-meet.js'
 import {action} from './sandbox.js'
 import * as T from 'three'
 const {g}=createDrive('pro',{assist:'partial'})
 const flat=${canvas},scene=flat?null:new T.Scene(),renderer=flat?null:new T.WebGLRenderer(),camera=flat?null:new T.PerspectiveCamera(58,640/384,.16,270)
 if(renderer){renderer.setSize(640,384);document.body.append(renderer.domElement)}
 if(flat&&document.createElement('canvas').getContext('webgl2'))throw Error('WebGL should be unavailable')
 const hud=document.createElement('canvas');hud.width=640;hud.height=384
 document.body.append(hud);const c=hud.getContext('2d')
 const m=meetWorld(scene,g),q={level:2,instances:0}
 window.g=g;window.m=m;window.toggle=()=>action(g,'KeyF')
 window.payouts=[];g.notify=(type,n)=>{if(type==='payday')payouts.push(n)}
 window.walkers=0
 function frame(){
  g.time=performance.now()*.001
  q.instances=0;m.draw(g.time,q)
  if(renderer){
    camera.position.set(g.x,3.1,g.z+12);camera.lookAt(g.x,1,g.z)
    renderer.render(scene,camera)
    window.walkers=scene.children.filter(o=>o.visible&&o.material?.uniforms?.bones).length
  }else{
    window.walkers=m.peers.list.filter((p,i)=>m.peers.rendered[i]&&p.walk&&!(p.flags&8)).length
  }
  c.clearRect(0,0,640,384);m.hud(c,640,384)
  c.save();c.translate(320,192);m.map(c,1);c.restore()
  requestAnimationFrame(frame)
 }
 frame()
 if(!location.search)m.menu('Heist')
`}})).outputFiles[0].text
const browser=await chromium.launch({channel:'chrome',headless:true,args:[canvas?'--disable-webgl':'--enable-unsafe-swiftshader','--disable-background-timer-throttling','--disable-renderer-backgrounding']})
const base='https://vesper.example/',errors=[]
async function client(url){
 const page=await browser.newPage({viewport:{width:640,height:384}})
 page.setDefaultTimeout(9000)
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',e=>{if(e.type()==='error')errors.push(e.text().slice(-230))})
 await page.route('**/*',async r=>{
   if(r.request().url()!==base+'api/race'){
    return r.fulfill({contentType:'text/html',body:'<!DOCTYPE html><style>:root{--orange:#fa5523;--display:Arial}body{background:#182533}canvas{position:absolute;top:0;left:0}</style><body><script>'+code+'</script></body>'})
   }
   const req=new Request(base+'api/race',{method:'POST',body:r.request().postData(),headers:{'content-type':'application/json'}})
   const data=r.request().postDataJSON()
   if(process.argv.includes('--queue')&&data.action==='convoy.sync'&&data.frame[0]%6===4)
     await new Promise(done=>setTimeout(done,74))
   const response=await roomAPI(req,{DB})
   if(!response.ok)console.log('Room response',response.status,data.action,data.frame?.[0])
   await r.fulfill({status:response.status,body:await response.text(),contentType:'application/json'})
 })
 await page.goto(url)
 return page
}
const click=(page,key)=>page.click('[data-action='+key+']')
const at=(page,stage)=>page.waitForFunction(expected=>g.coop.stage===expected,stage)
const delay=ms=>new Promise(f=>setTimeout(f,ms))
try{
 const a=await client(base)
 await click(a,'create')
 await a.waitForFunction(()=>m.active)
 const link=await a.locator('[data-share] input').inputValue()
 assert.ok(link.includes('mode=Heist'))
 const b=await client(link.replace('&go=1',''))
 await click(b,'join')
 await Promise.all([a,b].map(async p=>{
   await p.waitForFunction(()=>m.nearby===1&&g.coop.count===2)
   await p.click('header [data-action=close]')
 }))
 console.log('Invite linked, both vehicles visible')
 let x=0,z=87
 async function to(X,Z){
   const dx=X-x,dz=Z-z,n=Math.ceil(Math.hypot(dx,dz)/10)
   for(let i=0;i<n;i++){
     await delay(155);x+=dx/n;z+=dz/n
     await Promise.all([a,b].map((p,j)=>p.evaluate(([x,z])=>{g.x=x;g.z=z},[x+(j?-3:3),z])))
   }
 }
 await to(0,31)
 await Promise.all([at(a,1),at(b,1)])
 await a.evaluate(()=>toggle())
 await b.waitForFunction(()=>walkers===1)
 await Promise.all([at(a,2),at(b,2)])
 console.log('Two roles linked, remote character and parked car shown')
 await a.evaluate(()=>toggle())
 await Promise.all([at(a,3),at(b,3)])
 await b.reload()
 await click(b,'resume')
 await at(b,3)
 await b.click('header [data-action=close]')
 console.log('Guest reload recovered the active job and pose')
 await to(0,-132);await at(a,4)
 await to(264,-132);await at(b,5)
 await to(264,-264)
 for(const p of [a,b]){
   await at(p,6)
   assert.deepEqual(await p.evaluate(()=>payouts),[8500])
 }
 console.log('Six objectives shared, both drivers paid once')
 for(const p of [b,a]){
  await p.evaluate(()=>m.menu())
  await click(p,'leave');await p.evaluate(()=>m.dispose())
 }
 // A new free-roam room begins in a distant district. Invitations must
 // preserve its host position, while guests can choose to travel there.
 const host=await client(base)
 await host.evaluate(()=>{
  g.mode='Cruise';g.x=5283.6;g.z=5274;g.a=0
  m.menu('Cruise')
 })
 await click(host,'create')
 await host.waitForFunction(()=>m.active)
 const invite=await host.locator('[data-share] input').inputValue()
 const guest=await client(invite.replace('&go=1',''))
 await click(guest,'join')
 await guest.waitForFunction(()=>m.rally.active&&m.rally.x>5000)
 await click(host,'pin')
 await guest.waitForFunction(()=>m.rally.pinned)
 await click(guest,'travel')
 await guest.waitForFunction(()=>Math.hypot(g.x-m.rally.x,g.z-m.rally.z)<24&&m.nearby===1)
 await click(host,'pin')
 await host.click('header [data-action=close]')
 await host.evaluate(()=>toggle())
 await guest.waitForFunction(()=>!m.rally.pinned&&walkers===1)
 await host.evaluate(()=>{g.room={id:17,x:g.x,z:g.z,name:'Market'}})
 await guest.waitForFunction(()=>m.rally.indoors&&walkers===0&&m.nearby===1)
 await host.evaluate(()=>{g.room=null})
 await guest.waitForFunction(()=>walkers===1)
 console.log('Cruise location preserved, travel to a 7 km pin, indoor actor hidden, outdoor actor restored')
 for(const p of [host,guest])await p.evaluate(()=>m.dispose())
 assert.deepEqual(errors,[])
}finally{
 if(errors.length)console.log(errors)
 await browser.close();db.close()
}

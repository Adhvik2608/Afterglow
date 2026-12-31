import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {DatabaseSync} from 'node:sqlite'
import {roomAPI} from './room-worker.js'
import {PeerPool,ConvoyDecoder,encodeFoot,encodePose,encodeVehicleY} from './net-state.js'

function session(t){
 let time=12000000
 t.mock.method(Date,'now',()=>time)
 const db=new DatabaseSync(':memory:')
 db.exec(readFileSync(new URL('./0000_rooms.sql',import.meta.url),'utf8'))
 t.after(()=>db.close())
 const DB={prepare(query){return {bind(...params){
    const statement=db.prepare(query)
    return {first:()=>statement.get(...params),run:()=>statement.run(...params)}
 }}},batch(group){for(const s of group)s.run()}}
 async function send(data,status=200){
  const request=new Request('https://city.example/api/race',{method:'POST',body:JSON.stringify(data),headers:{'content-type':'application/json'}})
  const res=await roomAPI(request,{DB}),body=await res.json()
  assert.equal(res.status,status,JSON.stringify(body))
  return body
 }
 const frame=(x,z,flags=0)=>[time,100*x,100*z,0,0,0x22ccff,2,flags]
 const sync=(seat,x,z,foot=null,paid=false)=>send({...seat,action:'convoy.sync',frame:frame(x,z,foot?2:0),foot,paid})
 return {send,sync,frame,wait:ms=>{time+=ms}}
}
test('Four-seat job cap, malformed actors and out-of-map poses',async t=>{
 const {send,frame}=session(t)
 const h=await send({action:'convoy.create',kind:'Heist'})
 for(let i=1;i<4;i++)assert.equal((await send({action:'convoy.join',code:h.code})).seat,i)
 await send({action:'convoy.join',code:h.code},409)
 await send({...h,action:'convoy.sync',frame:frame(0,0,2),foot:[1,2,3]},400)
 await send({...h,action:'convoy.sync',frame:frame(21474836.48,0)},400)
})
test('Solo cannot clear a stage. Crew use a walker and driver, recover, drive gates and claim one payout per seat',async t=>{
 const {send,sync,wait}=session(t)
 const h=await send({action:'convoy.create',kind:'Heist'})
 let u=await sync(h,3,31)
 wait(3500)
 u=await sync(h,3,31);assert.equal(u.job.stage,0)
 const b=await send({action:'convoy.join',code:h.code})
 async function pair(x,z,foot=null){
   wait(320)
   const a=await sync(h,x+3,z,foot)
   const c=await sync(b,x-3,z)
   return [a,c]
 }
 let v
 for(let i=0;i<13;i++)[,v]=await pair(0,31)
 assert.equal(v.job.stage,1)
 const foot=[470,3100,0,0,1,4,1,0]
 for(let i=0;i<12;i++)[,v]=await pair(0,31,foot)
 assert.equal(v.job.stage,2)
 assert.deepEqual(v.walk,[[0,...foot]])
 wait(11000)
 const restored=await sync(h,3,31)
 assert.equal(restored.job.stage,2)
 for(let i=0;i<7;i++)[,v]=await pair(0,31)
 assert.equal(v.job.stage,3)
 for(let i=1;i<=8;i++)[,v]=await pair(0,31-i*20)
 assert.equal(v.job.stage,4)
 for(let i=1;i<=12;i++)[,v]=await pair(i*22,-132)
 assert.equal(v.job.stage,5)
 for(let i=1;i<=6;i++)[,v]=await pair(264,-132-i*22)
 for(let i=1;i<=8;i++)[u,v]=await pair(264,-264)
 assert.equal(u.job.reward,8500);assert.equal(v.job.reward,8500)
 assert.equal(v.job.stage,6)
 wait(200)
 assert.equal((await sync(h,267,-264,null,true)).job.reward,0)
 wait(200)
 assert.equal((await sync(h,267,-264)).job.reward,0)
 await send({action:'convoy.join',code:h.code},409)
})
test('Parked car remains visible when its remote driver walks and rejoins the vehicle near a map edge',async t=>{
 const {send,sync,wait}=session(t)
 const h=await send({action:'convoy.create',kind:'Cruise'})
 const b=await send({action:'convoy.join',code:h.code})
 const state={walking:true,x:6597,z:-6590,a:1.7,speed:4.5,park:{x:6600,z:-6590,a:1.7},driver:1,drivers:[{}, {hat:true,outfit:3}],character:{height:.52},vehicle:{id:3}}
 const foot=encodeFoot([],state),car=encodePose([],state,1)
 assert.equal(car[1],660000);assert.equal(foot[0],659700)
 await sync(h,6600,-6590,foot)
 const frame=await sync(b,6600,-6590)
 const pool=new PeerPool()
 pool.accept(frame.near,frame.far,100)
 pool.walkers(frame.walk)
 pool.sample(200)
 const p=pool.list[0]
 assert.equal(p.x,6600);assert.equal(p.wx,6597);assert.ok(p.walk&&p.wy>.51)
 wait(300)
 await sync(h,6600,-6590)
 const end=await sync(b,6600,-6590)
 pool.accept(end.near,end.far,400)
 assert.ok(!p.walk)
})
test('Four active players must all commit to scout, link, acquire, gates and drop',async t=>{
 const {send,sync,wait}=session(t)
 const h=await send({action:'convoy.create',kind:'Heist'})
 const crew=[h]
 for(let i=0;i<3;i++)crew.push(await send({action:'convoy.join',code:h.code}))
 async function convoy(x,z,phase='drive'){
   wait(310)
   let last
   for(let i=0;i<4;i++){
    const driver=crew[i]
    const foot=phase==='hack'&&i===0?[610,3010,0,0,1,1,1,0]:null
    last=await sync(driver,x+(i<2?3:-3),z+(i>1?5:0)+(phase==='late'&&i===3?20:0),foot)
    assert.equal(last.count,4);assert.equal(last.job.members,15)
   }
   return last.job
 }
 let result
 for(let i=0;i<10;i++)result=await convoy(0,31,'late')
 assert.equal(result.stage,0)
 assert.equal(result.ready,3)
 for(let i=0;i<9;i++)result=await convoy(0,31)
 assert.equal(result.stage,1)
 for(let i=0;i<15;i++)result=await convoy(0,31,'hack')
 assert.equal(result.stage,2);assert.equal(result.link,1)
 for(let i=0;i<8;i++)result=await convoy(0,31)
 assert.equal(result.stage,3)
 for(let i=1;i<=8;i++)result=await convoy(0,31-i*20)
 assert.equal(result.stage,4)
 for(let i=1;i<=12;i++)result=await convoy(i*22,-132)
 assert.equal(result.stage,5)
 for(let i=1;i<=6;i++)result=await convoy(264,-132-i*22)
 for(let i=0;i<9;i++)result=await convoy(264,-264)
 assert.equal(result.stage,6)
 wait(200)
 for(const member of crew)assert.equal((await sync(member,264,-264)).job.reward,8500)
})

test('Cruise host pin survives movement and only the host can replace or clear it',async t=>{
 const {send,wait,frame}=session(t)
 const a=await send({action:'convoy.create',kind:'Cruise'})
 const b=await send({action:'convoy.join',code:a.code})
 const sync=(room,pose,pin=0,foot=null)=>send({...room,action:'convoy.sync',frame:pose,navigation:1,pin,foot})
 const p=frame(6600,-6600)
 const host=await sync(a,p,1)
 assert.deepEqual(host.rally,[660000,-660000,0,3])
 const visitor=await sync(b,frame(-6600,6600),-1)
 assert.deepEqual(visitor.rally,host.rally)
 wait(200)
 assert.deepEqual((await sync(a,frame(12,-14))).rally,host.rally)
 assert.deepEqual((await sync(b,frame(302,-9),1)).rally,host.rally)
 wait(200)
 await sync(a,frame(12,-14,10),-1,[980,-1580,1,0,1,3,0,0])
 const inside=await sync(b,frame(9,0))
 assert.deepEqual(inside.rally,[980,-1580,1,2])
 assert.ok(inside.near[0][8]&8)
 wait(200)
 await send({...a,action:'convoy.sync',frame:frame(-21474836.48,0)},400)
 await send({...a,action:'convoy.sync',frame:frame(0,0,8)},400)
 await send({...a,action:'convoy.sync',frame:frame(0,0,10),foot:[2147483648,3000,0,0,1,1,0,0]},400)
})

test('Rendezvous uses a legal road beside the pin and rejects stale, indoor and co-op travel',async()=>{
 const {createRally,travelToRally,targetRally}=await import('./net-rally.js')
 const {createDrive,offset}=await import('./roam-drive.js')
 const {g}=createDrive('racer',{assist:'partial'})
 g.mode='Cruise'
 const r=createRally()
 targetRally(r,[660000,660000,0,3],false,100)
 g.room={id:1}
 assert.equal(travelToRally(g,r,5,150),false)
 g.room=null;g.coop={active:true}
 assert.equal(travelToRally(g,r,5,150),false)
 g.coop.active=false
 assert.equal(travelToRally(g,r,5,3800),false)
 for(const coords of [[660000,660000],[-660000,32000],[528640,-528000],[-90200,500000]]){
   const positions=new Set()
   targetRally(r,[...coords,0,3],false,100)
   for(let i=0;i<60;i++){
     assert.ok(travelToRally(g,r,i,115))
     assert.ok(Math.max(Math.abs(g.x),Math.abs(g.z))<6600)
     assert.ok(Math.min(Math.abs(offset(g.x)),Math.abs(offset(g.z)))<=8)
     assert.ok(Math.hypot(r.x-g.x,r.z-g.z)<170)
     positions.add(g.x+'@'+g.z)
   }
   assert.equal(positions.size,60)
 }
 g.activity.dispose()
})

test('Beyond the road grid, nearby walkers share their level while the cars stay parked',async t=>{
 const {send,sync,wait,frame}=session(t)
 const host=await send({action:'convoy.create',kind:'Cruise'})
 const guest=await send({action:'convoy.join',code:host.code})
 const actor={walking:true,x:9324.12,z:-15702.9,a:0,speed:9,driver:0,drivers:[{hat:true,outfit:2}],character:{floorY:134.26,height:1.3}}
 const buffer=[]
 const hostSample=()=>sync(host,6599,-6600,encodeFoot(buffer,actor))
 const guestSample=levels=>send({...guest,action:'convoy.sync',frame:frame(6581,432,2),levels,foot:[932500,-1570000,0,0,1,1,0,0]})
 const pool=new PeerPool(),peer=pool.list[0]
 function receive(snapshot,at){
   pool.accept(snapshot.near,snapshot.far,at)
   pool.walkers(snapshot.walk)
   pool.sample(at)
 }
 await hostSample()
 assert.deepEqual(buffer,[932412,-1570290,0,900,0,2,1,130,13426])
 const elevated=await guestSample(1)
 assert.deepEqual(elevated.walk,[[0,...buffer]])
 receive(elevated,1000)
 assert.equal(peer.x,6599);assert.equal(peer.z,-6600)
 assert.ok(Math.abs(peer.wx-actor.x)<.001&&Math.abs(peer.wz-actor.z)<.001)
 assert.equal(peer.wy,1.3)
 assert.ok(Math.abs(peer.floorY-134.26)<.001)
 pool.reconcile(actor.x,actor.z,100,false)
 assert.equal(pool.rendered[0],1)
 wait(250)
 actor.character.floorY=136.26
 actor.character.height=0
 await hostSample()
 receive(await guestSample(1),1250)
 pool.sample(1320)
 assert.ok(peer.floorY>134.26&&peer.floorY<136.26)
 pool.sample(1450)
 assert.ok(Math.abs(peer.floorY-136.26)<.001)
 assert.equal(peer.wy,0)
 wait(250)
 const legacy=await guestSample(undefined)
 assert.deepEqual(legacy.walk,[[0,...buffer.slice(0,8)]])
 wait(250)
 actor.character.floorY=undefined
 await hostSample()
 assert.equal(buffer.length,8)
 receive(await guestSample(1),1750)
 assert.equal(peer.floorY,undefined)
})

test('Bad walker coordinates, levels and excess fields do not alter vehicle validation',async t=>{
 const {send,frame}=session(t)
 const host=await send({action:'convoy.create',kind:'Cruise'})
 const bad=(foot,pose=frame(0,0,2))=>send({...host,action:'convoy.sync',foot,frame:pose},400)
 const normal=[100,200,0,0,1,1,0,0]
 for(const level of [-1000001,1000001,null,2.4,'100'])await bad([...normal,level])
 await bad([...normal,1,2])
 for(const z of [-2147483648,2147483648,0.1,null])await bad([0,z,...normal.slice(2)])
 await send({...host,action:'convoy.sync',foot:normal,frame:frame(8800,-7250,2)})
 await bad(normal,frame(21474836.48,0,2))
 await bad(normal,frame(0,-21474836.48,2))
})

test('Co-op terminal rejects rooftop and underground walkers but accepts street-level crews',async t=>{
 const {send,sync,wait}=session(t)
 const h=await send({action:'convoy.create',kind:'Heist'})
 const g=await send({action:'convoy.join',code:h.code})
 async function hold(level){
   let result
   for(let i=0;i<14;i++){
     wait(310)
     const foot=level===undefined?null:[600,3100,0,0,0,0,0,0,level]
     await sync(h,3,31,foot)
     result=await sync(g,-3,31)
   }
   return result.job
 }
 assert.equal((await hold()).stage,1)
 assert.equal((await hold(2300)).stage,1)
 assert.equal((await hold(-920)).stage,1)
 assert.equal((await hold(0)).stage,2)
})

test('Bridge, airborne and parked vehicle altitudes survive both full and delta snapshots',async t=>{
 const {send,frame,wait}=session(t)
 const host=await send({action:'convoy.create',kind:'Cruise'})
 const guest=await send({action:'convoy.join',code:host.code})
 const old=await send({action:'convoy.join',code:host.code})
 const pool=new PeerPool(),decoder=new ConvoyDecoder(),p=pool.list[0]
 let seq=0
 const post=(y,foot)=>send({...host,action:'convoy.sync',frame:frame(8342,80,foot?2:0),
   vehicleY:encodeVehicleY({vehicleY:y}),foot})
 const receive=async now=>{
   const pose=frame(8343,80);pose[0]=++seq
   const msg=await send({...guest,action:'convoy.sync',frame:pose,levels:1,base:decoder.base,codec:1})
   assert.ok(decoder.apply(msg,pool,now))
   pool.walkers(msg.walk)
   return msg
 }
 await post(13.478)
 const legacy=await send({...old,action:'convoy.sync',frame:frame(8341,80)})
 assert.equal(legacy.vehicleY,undefined)
 assert.equal(legacy.near[0].length,10)
 const first=await receive(1000)
 assert.equal(first.near.length,2)
 assert.equal(first.vehicleY[first.near.findIndex(row=>row[0]===0)],1348)
 assert.equal(p.vehicleY,13.48)
 assert.equal(pool.list[2].vehicleY,undefined)
 wait(200);await post(17.08)
 assert.ok((await receive(1200)).delta)
 pool.sample(1260);assert.ok(p.vehicleY>13.48&&p.vehicleY<17.08)
 pool.sample(1390);assert.ok(Math.abs(p.vehicleY-17.08)<.001)
 wait(200);await post(13.48,[834355,8000,0,0,1,0,1,40,4200])
 await receive(1400);pool.sample(1570)
 assert.equal(p.walk,true)
 assert.equal(p.floorY,42);assert.equal(p.vehicleY,13.48)
 wait(200);await post(undefined)
 await receive(1600);pool.sample(1800)
 assert.equal(p.vehicleY,undefined)
 assert.equal(p.walk,false)
 wait(200);await post(-.92)
 await receive(1800);pool.sample(1950)
 assert.equal(p.vehicleY,-.92)
 pool.reset()
 assert.equal(p.vehicleY,undefined)
})
test('Vehicle elevation is optional, finite and bounded independently from the actor',async t=>{
 const {send,frame}=session(t)
 const host=await send({action:'convoy.create',kind:'Cruise'})
 const post={...host,action:'convoy.sync',frame:frame(20,0)}
 for(const vehicleY of [null,1.5,-1000001,1000001,'2',true])await send({...post,vehicleY},400)
 assert.equal(encodeVehicleY({vehicleY:NaN}),undefined)
 assert.equal(encodeVehicleY({vehicleY:Infinity}),undefined)
 await send({...post,vehicleY:0})
})

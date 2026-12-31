import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {DatabaseSync} from 'node:sqlite'
import {roomAPI} from './room-worker.js'
import {crewStrip,coastHeading} from './net-crew.js'

function fixture(t){
 let now=5_000_000,seq=0
 t.mock.method(Date,'now',()=>now)
 const db=new DatabaseSync(':memory:')
 db.exec(readFileSync(new URL('./0000_rooms.sql',import.meta.url),'utf8'))
 t.after(()=>db.close())
 const DB={prepare(q){const st=db.prepare(q);return {bind(...params){
  return {first:()=>st.get(...params),run:()=>st.run(...params)}
 }}},batch(items){for(const s of items)s.run()}}
 async function send(data,status=200){
  const request=new Request('https://example.test/api/race',{method:'POST',body:JSON.stringify(data),headers:{'content-type':'application/json'}})
  const response=await roomAPI(request,{DB}),body=await response.json()
  assert.equal(response.status,status,JSON.stringify(body))
  return body
 }
 const sync=(seat,x,z,foot,paid=false,status=200)=>send({...seat,route:'relay',action:'convoy.sync',frame:[++seq,x*100,z*100,0,0,0xe56146,26,foot?2:0],foot,paid},status)
 return {send,sync,wait:ms=>{now+=ms}}
}
test('Heist choice belongs to the creator and expires with the private room',async t=>{
 const {send,sync,wait}=fixture(t)
 await send({action:'convoy.create',kind:'Heist',route:'invalid'},400)
 await send({action:'convoy.create',kind:'Meet',route:'coast'},400)
 const legacy=await send({action:'convoy.create',kind:'Heist'})
 assert.equal(legacy.route,'relay')
 const oldGuest=await send({action:'convoy.join',code:legacy.code,route:'coast'})
 assert.equal(oldGuest.route,'relay')
 const seat=await send({action:'convoy.create',kind:'Heist',route:'coast'})
 assert.equal(seat.expires-Date.now(),3_600_000)
 const guest=await send({action:'convoy.join',code:seat.code,route:'relay'})
 assert.equal(guest.route,'coast')
 assert.equal(guest.expires,seat.expires)
 const v=await sync(guest,0,31)
 assert.equal(v.job.route,'coast');assert.equal(v.job.stage,0)
 wait(3_600_001);await sync(seat,0,31,null,false,410)
})
test('Crew cannot skip long legs, can regroup after a disconnect and earn one acknowledged coast payout',async t=>{
 const {send,sync,wait}=fixture(t)
 const h=await send({action:'convoy.create',kind:'Heist',route:'coast'})
 const b=await send({action:'convoy.join',code:h.code})
 let u,v,metres=0,x=0,z=31
 async function pair(X,Z,foot=null){
   wait(420)
   u=(await sync(h,X+3,Z,foot)).job
   v=(await sync(b,X-3,Z)).job
 }
 for(let k=0;k<8;k++)await pair(0,31)
 assert.equal(v.stage,1)
 for(let k=0;k<10;k++)await pair(0,31,[460,3100,0,0,1,1,1,0])
 assert.equal(v.stage,2);assert.equal(v.link,1)
 for(let k=0;k<7;k++)await pair(0,31)
 assert.equal(v.stage,3)
 assert.deepEqual([v.goalX,v.goalZ],[2640,0])
 // A jump followed by a pause still lies outside the distance envelope.
 await pair(2640,0);wait(4100);await pair(2640,0)
 assert.equal(v.stage,3);assert.equal(v.ready,0)
 await pair(0,31);wait(3500)
 async function drive(X,Z){
   assert.ok(x===X||z===Z)
   const dx=X-x,dz=Z-z,n=Math.ceil(Math.hypot(dx,dz)/25)
   metres+=Math.hypot(dx,dz)
   for(let k=1;k<=n;k++)await pair(Math.round(x+dx*k/n),Math.round(z+dz*k/n))
   x=X;z=Z
 }
 await drive(0,0);await drive(2640,0)
 assert.equal(v.stage,4)
 assert.deepEqual([v.goalX,v.goalZ],[-2640,-2640])
 // Reconnect within grace and pass the next two gates on the road grid.
 wait(12_000);await pair(2640,0)
 assert.equal(v.stage,4)
 await drive(-2640,0);await drive(-2640,-2640)
 assert.equal(v.stage,5)
 assert.deepEqual([v.goalX,v.goalZ],[-5346,-5148])
 await drive(-5280,-2640);await drive(-5280,-5148);await drive(-5346,-5148)
 assert.equal(metres,15805)
 for(let k=0;k<6;k++)await pair(x,z)
 assert.equal(v.stage,6);assert.equal(v.reward,42500);assert.equal(u.reward,42500)
 assert.ok(v.elapsed>=250000&&v.elapsed<360000)
 wait(250);assert.equal((await sync(h,x,z,null,true)).job.reward,0)
 wait(250);assert.equal((await sync(h,x,z)).job.reward,0)
 assert.equal((await sync(b,x,z)).job.reward,42500)
 await send({action:'convoy.join',code:h.code},409)
})
test('Coast navigation prefers cardinal grid intersections and stops on the pier road',()=>{
 const gate={goalX:2640,goalZ:0,radius:22,stage:3}
 assert.match(coastHeading(0,31,gate),/North/)
 assert.match(coastHeading(0,0,gate),/East/)
 const pier={goalX:-5346,goalZ:-5148,radius:18,stage:5}
 assert.match(coastHeading(-2640,-2640,pier),/West/)
 assert.match(coastHeading(-5238,-2640,pier),/West/)
 assert.match(coastHeading(-5280,-2640,pier),/North/)
 assert.match(coastHeading(-5280,-5148,pier),/West/)
 assert.match(coastHeading(-5346,-5148,pier),/Park/)
})
test('Medals reflect the route distance and preserve Midnight Relay times',()=>{
 const labels=[]
 const c={save(){},restore(){},beginPath(){},roundRect(){},fill(){},fillRect(){},fillText(s){labels.push(s)}}
 const g={x:0,z:0,coop:{count:2,seat:0,stage:6,paid:true,goalX:0,goalZ:0,title:'Done',route:'coast'}}
 for(const [route,elapsed,medal] of [['coast',360000,'GOLD'],['coast',360001,'SILVER'],['coast',540001,'BRONZE'],['relay',45000,'GOLD'],['relay',75001,'BRONZE']]){
  labels.length=0;Object.assign(g.coop,{elapsed,route})
  crewStrip(c,420,750,g,false)
  const shown=labels.join(' ')
  assert.ok(shown.includes(medal));assert.ok(shown.includes(route==='coast'?'42,500':'8,500'))
 }
})

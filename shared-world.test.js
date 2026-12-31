import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {DatabaseSync} from 'node:sqlite'
import {roomAPI} from './room-worker.js'

// Exercise the HTTP parser, SQLite seat transactions and serialized replies
// together. Server time advances independently of the driver's pose sequence.
function session(t){
 let time=12000000,seq=99,calls=0
 t.mock.method(Date,'now',()=>time)
 const db=new DatabaseSync(':memory:')
 db.exec(readFileSync(new URL('./0000_rooms.sql',import.meta.url),'utf8'))
 t.after(()=>db.close())
 const DB={prepare(query){return {bind(...params){
   calls++
   const statement=db.prepare(query)
   return {first:()=>statement.get(...params),run:()=>statement.run(...params)}
 }}},batch(group){for(const s of group)s.run()}}
 async function send(data,status=200){
   const request=new Request('https://city.example/api/race',{method:'POST',body:JSON.stringify(data),headers:{'content-type':'application/json'}})
   const res=await roomAPI(request,{DB}),body=await res.json()
   assert.equal(res.status,status,body.error)
   return body
 }
 async function seats(n,kind='Cruise'){
   const host=await send({action:'convoy.create',kind}),players=[host]
   for(let i=1;i<n;i++)players.push(await send({action:'convoy.join',code:host.code}))
   return players
 }
 function sync(seat,x,world={},opts={},status=200){
   const {foot,flags=foot?2:0,...other}=opts
   const frame=[++seq,Math.round(x*100),0,0,0,0x22ccff,2,flags]
   return send({...seat,action:'convoy.sync',frame,foot,...other,
     world:world===null?undefined:{v:1,clock:1,density:55,events:[],...world}},status)
 }
 return {send,sync,seats,calls:()=>calls,wait:ms=>{time+=ms}}
}
const street=x=>({cars:[100*x,150,0,-87862377,4567,0],people:[100*x,1250,22112,18273659,0,0]})
const walking=x=>({foot:[100*x,0,0,0,1,2,1,0]})
const inside=x=>({...walking(x),flags:10})
const venue=(id,seat)=>({id,player:[seat*20,150,0,42,1,2,0,1],
  cast:Array.from({length:6},(_,i)=>[200+seat*6+i,0,150,0,80,0,0,0,0,0,i]).flat(),
  actions:[[seat+1,2,3]]})
const impact=(id,x=0,subject=3,owner=0)=>[id,subject,100*x,0,1000,0,654,240,50,121,owner]

test('A roster acknowledgement suppresses only the unchanged packet. Age, clock and density follow the host',async t=>{
 const {seats,sync,wait}=session(t),[a,b,c]=await seats(3)
 const settings={clock:4,density:96}
 const first=(await sync(a,0,{...settings,street:street(1)})).world
 assert.equal(first.owner,0);assert.equal(first.self,0);assert.equal(first.time,0)
 assert.equal(first.stamp,Date.now());assert.equal(first.street,null)
 wait(120)
 let r=(await sync(b,9,{street:street(99)})).world
 assert.equal(r.self,1);assert.equal(r.owner,0);assert.equal(r.age,120);assert.equal(r.time,120)
 assert.equal(r.density,96);assert.equal(r.clock,4);assert.deepEqual(r.street,street(1))
 wait(100)
 r=(await sync(b,9,{ack:first.stamp})).world
 assert.equal(r.street,null);assert.equal(r.age,220);assert.equal(r.stamp,first.stamp)
 const second=(await sync(a,0,{...settings,street:street(2)})).world
 wait(150)
 r=(await sync(b,9,{ack:first.stamp})).world
 assert.equal(r.stamp,second.stamp);assert.equal(r.age,150);assert.deepEqual(r.street,street(2))
 // The host still owns the clock while idle. The first moving driver takes the wheel.
 assert.equal((await sync(a,0,{...settings,idle:true,street:street(88)})).world.owner,1)
 wait(100)
 await sync(b,9,{street:street(4)})
 r=(await sync(c,5)).world
 assert.equal(r.owner,1);assert.equal(r.clock,4);assert.equal(r.density,96)
 assert.deepEqual(r.street,street(4))
 wait(100)
 assert.equal((await sync(a,0,{street:street(5)})).world.owner,0)
 assert.deepEqual((await sync(c,5)).world.street,street(5))
})

test('Two districts split and merge by current position, including a driver on foot far from their vehicle',async t=>{
 const {seats,sync,wait}=session(t),[a,b,c,d]=await seats(4)
 await sync(a,0,{street:street(0)})
 assert.equal((await sync(b,200)).world.owner,0)
 assert.equal((await sync(c,500,{street:street(500)})).world.owner,2)
 const east=(await sync(d,530)).world
 assert.equal(east.owner,2);assert.deepEqual(east.street,street(500))
 wait(130)
 const west=(await sync(d,530,{},walking(5))).world
 assert.equal(west.owner,0);assert.deepEqual(west.street,street(0))
 const merged=(await sync(c,135,{street:street(777)})).world
 assert.equal(merged.owner,0);assert.deepEqual(merged.street,street(0))
 wait(130)
 assert.deepEqual((await sync(d,140)).world.street,street(0))
 assert.equal((await sync(b,530,{street:street(530)})).world.owner,1)
 wait(130)
 assert.deepEqual((await sync(d,500)).world.street,street(530))
})

test('An offline source yields before its private seat expires. Explicit departure removes its roster',async t=>{
 const {seats,sync,wait,send}=session(t),[a,b,c]=await seats(3)
 await sync(a,0,{street:street(0)})
 wait(1700)
 assert.equal((await sync(b,12)).world.age,1700)
 wait(300)
 const elected=(await sync(b,12,{street:street(10)})).world
 assert.equal(elected.owner,1);assert.equal(elected.street,null)
 assert.deepEqual((await sync(c,9)).world.street,street(10))
 await send({...b,action:'convoy.leave'})
 wait(150)
 assert.equal((await sync(c,9,{street:street(3)})).world.owner,2)
 await sync(b,12,{}, {},410)
 await sync(a,0,{street:street(7)})
 wait(150)
 assert.deepEqual((await sync(c,9)).world.street,street(7))
 await send({...a,action:'convoy.leave'})
 await sync(c,9,{}, {},410)
})

test('Legacy seats share ordinary poses and heist state without participating in street elections',async t=>{
 const {seats,sync,wait}=session(t),[a,b,c]=await seats(3,'Heist')
 const old=await sync(a,0,null,walking(1))
 assert.equal(old.world,undefined);assert.equal(old.job.stage,0)
 let r=await sync(b,3,{street:street(2)},{codec:1})
 assert.equal(r.world.owner,1);assert.equal(r.walk[0][0],0)
 assert.equal(r.near[0].length,10);assert.equal(r.job.stage,0)
 const base=r.seq
 assert.deepEqual((await sync(c,4)).world.street,street(2))
 wait(125)
 r=await sync(a,0,null)
 assert.equal(r.world,undefined);assert.equal(r.near.length,2)
 r=await sync(b,3,{street:street(3)},{codec:1,base})
 assert.ok(Array.isArray(r.delta));assert.equal(r.world.owner,1)
 wait(125)
 await sync(a,0,{street:street(1)})
 assert.deepEqual((await sync(c,4)).world.street,street(1))
 wait(125)
 await sync(a,0,null)
 assert.deepEqual((await sync(c,4)).world.street,street(3))
})

test('Impact retransmission keeps its first timestamp and payload, respects proximity and expires',async t=>{
 const {seats,sync,wait}=session(t),[a,b,c]=await seats(3)
 const original=impact(1,5),stamp=Date.now()
 await sync(a,0,{street:street(0),events:[original,impact(1,6),impact(2,80),impact(3,4,1,2)]})
 const guest=impact(9,12)
 const first=(await sync(b,12,{events:[guest,impact(10,13,-3),impact(11,100)]})).world
 assert.deepEqual(first.events,[[0,stamp,...original]])
 assert.deepEqual((await sync(c,300)).world.events,[])
 wait(140)
 const replay=(await sync(a,0,{events:[impact(1,14)]})).world
 assert.deepEqual(replay.events,[[1,stamp,...guest]])
 assert.deepEqual((await sync(b,12)).world.events,[[0,stamp,...original]])
 for(let i=0;i<3;i++){
   wait(1050)
   await sync(a,0,{events:[original]})
 }
 assert.deepEqual((await sync(b,12)).world.events,[])
 wait(150)
 await sync(a,0,{events:[impact(100,200,-3),impact(101,320,-3)]})
 assert.deepEqual((await sync(b,12)).world.events,[[0,Date.now(),...impact(100,200,-3)]])
})

test('Only visitors of the same venue receive its cast, poses and gestures. Public shop notices stay local',async t=>{
 const {seats,sync,wait}=session(t),[a,b,c,d]=await seats(4)
 const [stranger]=await seats(1)
 const shop=venue(42001,0),visitor=venue(42001,1),cafe=venue(42002,2)
 await sync(a,0,{indoor:shop},inside(0))
 const second=(await sync(b,1,{indoor:visitor},inside(1))).world
 assert.deepEqual(second.indoor,{id:shop.id,self:1,owner:0,stamp:Date.now(),cast:shop.cast,
   peers:[[0,...shop.player]],actions:[[0,...shop.actions[0]]]})
 assert.deepEqual(second.shops,[]);assert.equal(second.street,null)
 const other=(await sync(c,1,{indoor:cafe},inside(1))).world
 assert.equal(other.indoor.owner,2);assert.equal(other.indoor.cast,null)
 assert.deepEqual(other.indoor.peers,[]);assert.deepEqual(other.indoor.actions,[])
 assert.deepEqual(other.shops,[[0,shop.id,...shop.actions[0]],[1,shop.id,...visitor.actions[0]]])
 const streetView=(await sync(d,5,{street:street(5)})).world
 assert.equal(streetView.owner,3);assert.equal(streetView.indoor,null);assert.equal(streetView.shops.length,3)
 const privateRoom=(await sync(stranger,0,{indoor:shop},inside(0))).world
 assert.deepEqual(privateRoom.indoor.peers,[]);assert.deepEqual(privateRoom.shops,[])
 wait(150)
 assert.deepEqual((await sync(d,220)).world.shops,[])
 const host=(await sync(a,0,{indoor:shop},inside(0))).world
 assert.deepEqual(host.indoor.peers,[[1,...visitor.player]])
 assert.deepEqual(host.indoor.actions,[[1,...visitor.actions[0]]]);assert.equal(host.indoor.cast,null)
 wait(150)
 await sync(a,0,{street:street(0)})
 const takeover=(await sync(b,1,{indoor:visitor},inside(1))).world
 assert.equal(takeover.indoor.owner,1);assert.deepEqual(takeover.indoor.peers,[])
 assert.equal(takeover.indoor.cast,null);assert.equal(takeover.street,null)
})

test('Equal server timestamps do not carry an acknowledgement across street groups',async t=>{
 const {seats,sync,wait}=session(t),[a,b,c]=await seats(3)
 await sync(a,0,{street:street(1)})
 await sync(b,500,{street:street(500)})
 const west=(await sync(c,10)).world
 wait(120)
 const east=(await sync(c,510,{ack:west.stamp,source:west.owner})).world
 assert.equal(east.stamp,west.stamp);assert.equal(east.owner,1)
 assert.deepEqual(east.street,street(500))
 wait(120)
 assert.equal((await sync(c,520,{ack:east.stamp,source:1})).world.street,null)
})

test('Only the elected source receives nearby outdoor walker conversation requests',async t=>{
 const {seats,sync,wait}=session(t),[a,b,c,d,e]=await seats(5)
 await sync(a,0,{street:street(1)})
 await sync(b,600,{talk:[7,14]},walking(11))
 assert.deepEqual((await sync(c,30,{talk:[8,24]})).world.talks,[])
 await sync(d,400,{talk:[9,34]},walking(400))
 await sync(e,10,{talk:[10,44],indoor:venue(12,4)},inside(10))
 wait(120)
 assert.deepEqual((await sync(a,0,{street:street(1)})).world.talks,[[1,7,14,1100,0]])
 await sync(b,0,{talk:[7,15]})
 wait(120)
 assert.deepEqual((await sync(a,0,{street:street(1)})).world.talks,[])
})

test('Malformed world and venue packets are rejected before replacing a valid seat snapshot',async t=>{
 const {seats,sync,wait}=session(t),[a,b]=await seats(2)
 const saved=(await sync(a,0,{street:street(4)})).world
 wait(125)
 const badSlot=impact(1);badSlot[1]=60
 const badForce=impact(1);badForce[6]=159
 const badSpin=impact(1);badSpin[9]=3651
 const shop=venue(55,0)
 for(const packet of [
   {v:2},{clock:-1},{clock:5},{density:101},{density:.9},{talk:[48,1]},{talk:[2,0]},
   {events:[badSlot]},{events:[badForce]},{events:[badSpin]},{events:[impact(0)]},
   {events:[impact(1,0,1,60)]},{events:Array(7).fill(impact(2))},{events:[[]]},
   {street:{cars:[],people:[0]}},{street:{cars:Array(366).fill(0),people:[]}},
   {street:{cars:[],people:Array(294).fill(0)}},{street:{cars:[0,0,0,.2,0,0],people:[]}},
   {street:{cars:[0,0,0,0,0,2147483648],people:[]}},{street:{cars:[],people:[0,-1000001,0,0,0,0]}},
   {indoor:shop}
 ]){
   const invalid=await sync(a,1,packet,{},400)
   assert.match(invalid.error,/shared city/i)
 }
 for(const changes of [
   {id:-1},{id:4297967296},{cast:shop.cast.slice(1)},{cast:Array(66).fill(.27)},
   {player:[1,2]},{player:[0,0,3143,0,0,1,0,1]},{actions:[[0,1,1]]},
   {actions:[[2,7,3]]},{actions:[[2,1,10]]},{actions:Array(6).fill([2,1,1])}
 ])await sync(a,1,{indoor:{...shop,...changes}},inside(1),400)
 await sync(a,1,{indoor:shop,street:street(6)},inside(1),400)
 await sync(a,1,{indoor:shop},{flags:10},400)
 const r=(await sync(b,1)).world
 assert.equal(r.stamp,saved.stamp);assert.deepEqual(r.street,street(4))
})

test('A full convoy receives one 108-actor roster, bounded events and no private seat tokens',async t=>{
 const {seats,sync,wait,send}=session(t),drivers=await seats(60)
 const full={cars:[],people:[]}
 for(let i=0;i<60;i++){
   const row=street(6100+i)
   full.cars.push(...row.cars)
   if(i<48)full.people.push(...row.people)
 }
 await sync(drivers[0],6100,{street:full})
 for(let i=1;i<60;i++){
   const r=await sync(drivers[i],6100+i,{events:[impact(1,6100+i)]})
   assert.equal(r.world.owner,0);assert.deepEqual(r.world.street,full)
 }
 wait(125)
 const last=await sync(drivers[59],6159)
 assert.equal(last.count,60);assert.equal(last.near.length,59)
 assert.equal(last.world.events.length,32);assert.deepEqual(last.world.street,full)
 const body=JSON.stringify(last)
 assert.ok(body.length<16384)
 for(const {token} of drivers)assert.ok(!body.includes(token))
 await send({action:'convoy.join',code:drivers[0].code},409)
})

test('Checking out and walking outside between two polls preserves a receipt without a ghost player',async t=>{
 const {seats,sync,wait}=session(t),[a,b,c]=await seats(3)
 const id=5050,door={...venue(id,1),actions:[]}
 await sync(a,3,{indoor:door},inside(3))
 await sync(b,2,{indoor:door},inside(2))
 wait(150)
 const exit=[id,57,1,3]
 await sync(b,2,{exit},walking(2))
 const same=(await sync(a,3,{indoor:door},inside(3))).world
 assert.deepEqual(same.indoor.actions,[[1,57,1,3]])
 assert.deepEqual(same.indoor.peers,[])
 assert.deepEqual((await sync(c,5)).world.shops,[[1,...exit]])
 wait(150)
 await sync(b,2,{exit:[999,58,1,3]},walking(2))
 assert.deepEqual((await sync(c,5)).world.shops,[])
 wait(150)
 await sync(b,2,{exit:[id,123456,1,22]},walking(2),400)
})

test('Two database calls per ordinary poll and street selection uses the source walker’s location',async t=>{
 const {seats,sync,wait,calls}=session(t),[a,b]=await seats(2)
 const n=calls()
 await sync(a,5100,{street:street(10)},walking(10))
 const c=await sync(b,15)
 assert.deepEqual(c.world.street,street(10))
 assert.equal(calls()-n,4)
 wait(135)
 const far=await sync(b,5100)
 assert.equal(far.world.street,null)
 assert.equal(far.world.owner,1)
 assert.equal(calls()-n,6)
})

const fx=(writes=[],rev=0,cell)=>({scenery:{writes,rev,cell}})
const cone=[0,123,0,145950,-424400,0,0,1500,0,0]
const zone={frame:[11,145950,-424100,0,0,1,0,0]}
test('Room prop writes survive retries, a guest departure, late join and a return from outside the interest grid',async t=>{
 const {seats,sync,wait,send}=session(t),[a,b,c]=await seats(3)
 const fire=await sync(b,0,fx([cone]),zone)
 const s=fire.world.scenery
 assert.equal(s.rows[0][9],1);assert.equal(s.rev,1)
 wait(125)
 const retry=await sync(b,0,fx([cone]),{frame:[12,...zone.frame.slice(1)]})
 assert.deepEqual(retry.world.scenery,s)
 await send({...b,action:'convoy.leave'})
 const joined=(await sync(c,0,fx(),zone)).world.scenery
 assert.deepEqual(joined,s)
 wait(125)
 const far=(await sync(c,0,fx([],1,joined.cell))).world.scenery
 assert.deepEqual(far.rows,[])
 wait(125)
 const back=(await sync(c,0,fx([],1,far.cell),{frame:[500,...zone.frame.slice(1)]})).world.scenery
 assert.deepEqual(back,s)
 const room=await send({...a,action:'convoy.leave'})
 assert.ok(room.ok)
 await sync(c,0,fx(),{},410)
})
test('Concurrent first impacts have one winner per cone and preserve distinct launches',async t=>{
 const {seats,sync,wait}=session(t),[a,b,c]=await seats(3)
 const second=[1,124,0,145811,-424920,0,0,1300,0,0]
 const duplicate=cone.slice();duplicate[1]=577
 await Promise.all([sync(a,0,fx([cone]),zone),sync(b,0,fx([duplicate,second]),zone)])
 const s=(await sync(c,0,fx(),zone)).world.scenery
 assert.equal(s.rows.length,2);assert.equal(new Set(s.rows.map(r=>r[0])).size,2)
 wait(2400)
 const stale=(await sync(c,0,fx([duplicate],s.rev,s.cell),{frame:[45,...zone.frame.slice(1)]})).world.scenery
 assert.equal(stale.rev,s.rev)
})
test('Distant cone requests are ignored. Bad impulses and oversize signals fail before a seat is updated',async t=>{
 const {seats,sync,wait}=session(t),[a]=await seats(1)
 await sync(a,0,fx(Array(13).fill(cone)),{},400)
 await sync(a,0,fx([[19,8,0,0,0,0,0,1200,0,0]]),{},400)
 await sync(a,0,{radio:{id:1,name:'Ash',yaw:0,slide:0,signals:[[1,3,5,'v=0'+'a'.repeat(7800)]]}},{},400)
 const far=(await sync(a,0,fx([cone]))).world.scenery
 assert.equal(far.rev,0)
 wait(130)
 const flower=[19,18,110,150,80,45,0,774,0,0]
 const hit=(await sync(a,0,fx([flower]))).world.scenery
 assert.equal(hit.rows.length,1)
 wait(100)
 const noRepeat=(await sync(a,0,fx([],hit.rev,hit.cell))).world.scenery
 assert.equal(noRepeat.rows,undefined)
})
test('Signals reach only the named seat and its current connection generation',async t=>{
 const {seats,sync,wait}=session(t),[a,b,c]=await seats(3)
 const radio=(id,signals=[])=>({radio:{id,name:'Pier '+id,slide:0,yaw:0,signals}})
 await sync(a,0,radio(53,[[1,18,6,'v=0 descriptor']]))
 const right=(await sync(b,0,radio(18))).world.radio
 assert.equal(right[0][6],'v=0 descriptor')
 const other=await sync(c,1,radio(29))
 assert.ok(!JSON.stringify(other).includes('descriptor'))
 wait(120)
 const reset=await sync(b,1,radio(11))
 assert.ok(!JSON.stringify(reset).includes('descriptor'))
})
const motionRadio=id=>({radio:{id,name:'Driver',slide:0,yaw:0,signals:[],tick:123,lift:0}})
test('Motion fallback requires a live generation, preserves the latest frame on normal polls and filters distance',async t=>{
 const {seats,send,sync,wait}=session(t),[a,b,c]=await seats(3)
 await sync(a,0,motionRadio(41));await sync(b,1,motionRadio(42));await sync(c,200,motionRadio(43))
 const pulse=(s,id,stamp,x,status)=>send({...s,action:'convoy.pulse',session:id,uplink:92,frame:[stamp,x,0,0,1000,255,2,0],y:0,lift:0,side:0,turn:0},status)
 await pulse(b,42,600,100)
 await pulse(c,43,600,20000)
 wait(140)
 await sync(b,1,motionRadio(42))
 await pulse(b,42,599,500)
 await pulse(b,43,700,900)
 await pulse({...b,token:a.token},42,900,550)
 const data=await pulse(a,41,800,0)
 assert.equal(data.near.length,1);assert.equal(data.near[0][1][1][0],600)
 assert.equal(data.near[0][2],232);assert.equal(data.near[0][1].length,10)
 wait(1300)
 assert.deepEqual((await pulse(a,41,900,0)).near,[])
 await pulse(a,41,910,3000000000,400)
})
test('Opposite contact proposals, retries and an observer resolve to a single server impulse pair',async t=>{
 const {seats,sync,wait}=session(t),[a,b,c]=await seats(3)
 const update=(seat,id,writes=[],status)=>sync(seat,0,{...motionRadio(id),...fx(writes)}, {},status)
 await update(a,11);await update(b,12);await update(c,13)
 wait(150)
 const hit=[25,29,150,0,0,0,0,500,0,0,1,11,12,0,-500,0,0,500,0]
 const back=[25,31,160,0,0,0,3142,500,0,0,0,12,11,0,500,0,0,-500,0]
 await Promise.all([update(a,11,[hit]),update(b,12,[back])])
 wait(150)
 const snapshot=(await update(c,13)).world.scenery
 assert.equal(snapshot.rows.length,1)
 assert.equal(snapshot.rows[0].length,20)
 assert.deepEqual((await update(b,12,[back])).world.scenery.rows,snapshot.rows)
 assert.deepEqual((await update(a,11,[hit])).world.scenery.rows,snapshot.rows)
 wait(1250)
 const stale=[...hit];stale[1]=35;stale[2]=1550;stale[12]=99
 assert.deepEqual((await update(a,11,[stale])).world.scenery.rows,snapshot.rows)
 const malformed=[...hit];malformed[15]=100000
 await update(b,12,[malformed],400)
})
test('Fallback collision hints are scoped to the intended recipient and expire',async t=>{
 const {seats,sync,wait,send}=session(t),[a,b,c]=await seats(3)
 await sync(a,0,motionRadio(51));await sync(b,1,motionRadio(52));await sync(c,2,motionRadio(53))
 const pulse=(s,id,stamp,contact,status)=>send({...s,action:'convoy.pulse',session:id,frame:[stamp,0,0,0,0,255,2,0],y:0,lift:0,side:0,turn:0,contact},status)
 const hit=[52,34,-5,0,0,0,1000,300,0,-300,0,0,2,0]
 await pulse(a,51,120,hit)
 assert.deepEqual((await pulse(b,52,120)).near[0][1][10],hit)
 assert.ok((await pulse(c,53,120)).near.every(r=>r[1].length===10))
 wait(600)
 assert.ok((await pulse(b,52,740)).near.every(r=>r[1].length===10))
 await pulse(a,51,800,[52,34,-5],400)
})

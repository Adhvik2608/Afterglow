import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {DatabaseSync} from 'node:sqlite'
import {roomAPI} from './room-worker.js'
import {selectRoute,L} from './track.js'
import {PeerPool,encodePose} from './net-state.js'
import net from './netcode.json' with {type:'json'}
import cars from './vehicles.json' with {type:'json'}

function fixture(t){
  let now=100000000
  t.mock.method(Date,'now',()=>now)
  const db=new DatabaseSync(':memory:')
  t.after(()=>db.close())
  db.exec(readFileSync(new URL('./0000_rooms.sql',import.meta.url),'utf8'))
  const DB={prepare(q){return {bind(...args){
    const stmt=db.prepare(q)
    return {first(){return stmt.get(...args)},run(){return stmt.run(...args)}}
  }}},batch(items){for(const x of items)x.run()}}
  async function send(body,status=200){
    const req=new Request('http://localhost/api/race',{method:'POST',body:JSON.stringify(body),headers:{'Content-Type':'application/json'}})
    const response=await roomAPI(req,{DB})
    const data=await response.json()
    assert.equal(response.status,status,String(data.error))
    return data
  }
  return {send,add(ms){now+=ms},rows(){return db.prepare('SELECT COUNT(*) AS count FROM vesper_rooms').get().count}}
}
test('Racing path restart keeps new offers until the matching acknowledgement arrives',async t=>{
 const {send,add}=fixture(t)
 const host=await send({action:'create',config:{city:false,route:'vesper',stage:1,difficulty:'legend'}})
 const guest=await send({action:'join',code:host.code})
 const h={...host,action:'sync',host:true},g={...guest,action:'sync',host:false}
 await send({...h,sdp:'v=0 a',generation:1})
 assert.equal((await send(g)).generation,1)
 add(100)
 await send({...h,sdp:'v=0 b',generation:2})
 assert.equal((await send({...g,gotSDP:true,ack:1,restart:1})).sdp,'v=0 b')
 add(100)
 assert.equal((await send(h)).restart,1)
 assert.equal((await send({...g,gotSDP:true,ack:2})).sdp,null)
})
function pose(n,x=0,z=0,a=0,speed=20){
  return encodePose([], {x,z,a,speed,paint:0xff1234,vehicle:{id:15},slipAngle:.2}, n)
}
test('Convoy protocol round trip, wrapped heading, extrapolation cap and expiry',()=>{
  const pool=new PeerPool()
  const f=pose(1,4.522,-7.234,3.14)
  assert.equal(f.length,net.convoy.fields.length)
  pool.accept([[1,...f,0]],[2,300,10],2000)
  pool.sample(2000)
  const a=pool.list[1],b=pool.list[2]
  assert.ok(a.show&&Math.abs(a.x-4.52)<.0001&&Math.abs(a.z+7.23)<.0001&&a.rgb===0xff1234&&a.id===15)
  assert.ok(!b.show&&b.marker&&b.x===300)
  pool.accept([[1,...pose(2,4.52,-4,-3.14),0]],[],2125)
  pool.sample(2188)
  assert.ok(Math.abs(a.a)>3.1&&a.z<-4&&a.z>-7.23)
  pool.sample(3050)
  assert.ok(a.z<1.01)
  pool.sample(3400)
  assert.ok(!a.show&&a.marker)
  pool.sample(7300)
  assert.ok(!a.marker&&!b.marker)
  for(let i=0;i<1000;i++){pool.showMeet(cars);pool.sample(5000);assert.equal(pool.list[58].show,true);pool.reset()}
  assert.equal(pool.list.length,60)
  assert.equal(pool.list.filter(p=>p.marker).length,0)
})
test('60 seats, 59 nearby cars, AOI, 1 Hz distant markers, stale seat takeover and cleanup',async t=>{
  const {send,add,rows}=fixture(t)
  const host=await send({action:'convoy.create',kind:'Meet'})
  const join={action:'convoy.join',code:host.code}
  const seats=[host]
  for(let i=1;i<60;i++){
    const member=await send(join)
    assert.equal(member.seat,i)
    seats.push(member)
    await send({...member,action:'convoy.sync',frame:pose(1,i,0)})
  }
  assert.equal(rows(),60)
  await send(join,409)
  const sync={...host,action:'convoy.sync'}
  const all=await send({...sync,frame:pose(1)})
  assert.equal(all.count,60);assert.equal(all.near.length,59)
  assert.ok(!JSON.stringify(all).includes(seats[2].token))
  await send({...sync,frame:pose(2)},429)
  add(125)
  const far=await send({...sync,frame:pose(2,-300)})
  assert.equal(far.near.length,0)
  assert.equal(far.far.length,0)
  add(875)
  const markers=await send({...sync,frame:pose(9,-155)})
  assert.equal(markers.near.length,15)
  assert.equal(markers.far.length,44*3)
  await send({...sync,frame:[1,2]},400)
  add(29000)
  const recovered=await send({...seats[1],action:'convoy.sync',frame:pose(2,1,0)})
  assert.equal(recovered.count,1)
  const back=await send({...sync,frame:pose(10)})
  assert.equal(back.near[0][0],1)
  add(16500)
  const next=await send(join)
  assert.equal(next.seat,2)
  await send({...seats[2],action:'convoy.sync',frame:pose(3)},410)
  await send({...seats[1],action:'convoy.leave'})
  assert.equal(rows(),59)
  await send({...host,action:'convoy.leave'})
  assert.equal(rows(),0)
  await send({...next,action:'convoy.sync',frame:pose(2)},410)
})
test('Convoy drag event records a valid 402 m run and excludes teleports',async t=>{
  const {send,add}=fixture(t)
  const host=await send({action:'convoy.create',kind:'Drag'})
  async function at(seq,z){add(250);return send({...host,action:'convoy.sync',frame:pose(seq,-264,z)})}
  await at(1,346)
  assert.equal((await at(2,-56)).best,0)
  await at(3,346)
  let result
  for(let i=1;i<=41;i++)result=await at(3+i,346-i*10)
  assert.equal(result.score,10050)
  assert.equal(result.leader,0)
})
test('Drift event scores sideways motion and rejects inactive seats',async t=>{
  const {send,add}=fixture(t)
  const host=await send({action:'convoy.create',kind:'Drift'})
  const m={...host,action:'convoy.sync'}
  await send({...m,frame:pose(1)})
  add(200)
  const ss=await send({...m,frame:pose(2,4)})
  assert.equal(ss.score,48)
  add(46000)
  await send({...m,frame:pose(3,7)},410)
})
function frame(seq,s,time,finish=0,host=true){
  const cars=new Array(host?70:10).fill(0)
  cars[0]=Math.round(100*s);cars[9]=finish
  return JSON.stringify([seq,time,0,{v:3,start:-time,cars,ready:1,time}])
}
test('Parallel race poses reject bad frames and cannot forge splits, renew seats or rewind motion',async t=>{
 const {send,add}=fixture(t)
 const host=await send({action:'create',config:{city:false,route:'vesper',stage:1,difficulty:'legend'}})
 const guest=await send({action:'join',code:host.code})
 assert.ok(guest.pulses&&host.pulses)
 const h={...host,action:'race.pulse',host:true},g={...guest,action:'race.pulse',host:false}
 await send({...h,frame:frame(1,0,0,0,false)},400)
 await send({...g,frame:'['},400)
 const fresh=frame(5,190,88,88)
 await send({...h,frame:fresh,token:guest.token})
 assert.equal((await send({...g,frame:frame(1,0,0,0,false)})).frame,null)
 add(140)
 await send({...h,frame:fresh})
 add(90)
 await send({...h,frame:frame(4,0,0)})
 const audit=await send({...g,action:'sync',frame:frame(2,0,0,0,false)})
 assert.equal(audit.frame,fresh)
 assert.equal(audit.peerDistance,0);assert.equal(audit.peerSector,0);assert.equal(audit.peerFinish,0)
 add(1300)
 assert.equal((await send({...g,frame:frame(3,0,0,0,false)})).frame,null)
 add(5200)
 await send({...h,frame:frame(6,0,0)})
 assert.equal((await send({...g,frame:frame(4,0,0,0,false)})).frame,null)
})
test('A high latency driver can pull a faster peer’s audited motion without a matching pulse',async t=>{
 const {send,add}=fixture(t)
 const host=await send({action:'create',config:{city:false,route:'vesper',stage:1,difficulty:'legend'}})
 const guest=await send({action:'join',code:host.code})
 const h={...host,host:true},g={...guest,action:'race.pulse',host:false}
 const audit=frame(1,0,-900)
 await send({...h,action:'sync',transit:32,frame:audit})
 add(89)
 const got=await send({...g,frame:frame(2,0,-600,0,false)})
 assert.equal(got.frame,audit);assert.equal(got.transit,32);assert.equal(got.age,89)
 await send({...h,action:'race.pulse',frame:frame(3,0,-620),transit:150})
 add(95)
 const f=frame(4,0,-380)
 await send({...h,action:'sync',frame:f,transit:51})
 const next=await send({...g,frame:frame(5,0,-400,0,false)})
 assert.equal(next.frame,f);assert.equal(next.transit,51)
 add(1101)
 assert.equal((await send({...g,frame:frame(6,0,700,0,false)})).frame,null)
})
test('Circuit server enforces authenticated pace, nine sequential splits, finish and rate limits on every route',async t=>{
  const {send,add}=fixture(t)
  for(const route of ['vesper','city','monaco','monza','spa','suzuka','silverstone','singapore','interlagos']){
    const city=route==='city'
    selectRoute(city,route)
    const config={route,city,difficulty:'legend',stage:1}
    const host=await send({action:'create',config})
    const guest=await send({action:'join',code:host.code})
    const h={...host,action:'sync',host:true}
    const g={...guest,action:'sync',host:false}
    await send({...g,frame:frame(1,0,-500,0,false)})
    await send({...h,frame:frame(1,0,-500)})
    add(550)
    const jump=await send({...h,frame:frame(2,L*3,50,50)})
    assert.equal(jump.sector,0)
    assert.equal(jump.finish,0)
    assert.equal(jump.correction,0)
    await send({...h,frame:frame(3,0,50)},429)
    add(50)
    await send({...h,frame:'junk'},400)
    const delta=Math.ceil(1000*L/160)
    let result
    for(let i=1;i<=9;i++){
      add(delta)
      const time=100+i*delta
      result=await send({...h,frame:frame(3+i,L*i/3+.026,time,i===9?time:0)})
      assert.equal(result.sector,i,route)
      if(i<9)assert.equal(result.finish,0)
    }
    assert.equal(result.finish,100+9*delta)
    const remote=await send({...g,frame:frame(2,8,100+9*delta,0,false)})
    assert.equal(remote.peerFinish,result.finish)
    await send({...h,action:'leave'})
  }
})
test('Convoy handlers reject malformed invites and isolate seat credentials',async t=>{
  const {send,add,rows}=fixture(t)
  await send({action:'convoy.create',kind:'Unknown'},400)
  await send({action:'convoy.join',code:'invalid'},400)
  const host=await send({action:'convoy.create',kind:'Cruise'})
  const guest=await send({action:'convoy.join',code:host.code})
  await send({...guest,seat:0,action:'convoy.sync',frame:pose(1)},410)
  await send({...guest,seat:0,action:'convoy.leave'})
  assert.equal(rows(),2)
  const sync={...guest,action:'convoy.sync'}
  await send({...sync,frame:pose(1,0,0,0,400)},400)
  await send({...sync,frame:pose(1,10,10)})
  add(200)
  await send({...sync,frame:pose(1,20,20)},429)
  const result=await send({...host,action:'convoy.sync',frame:pose(1)})
  assert.equal(result.near[0][2],1000)
})

import {CircuitCodec} from './live-wire.js'
import {ConvoyDecoder} from './net-state.js'

test('Convoy deltas survive response loss, stale arrivals, new AOI peers and lost keyframes',async t=>{
  const {send,add}=fixture(t)
  const host=await send({action:'convoy.create',kind:'Meet'})
  const guest=await send({action:'convoy.join',code:host.code})
  const guest2=await send({action:'convoy.join',code:host.code})
  const pool=new PeerPool(),codec=new ConvoyDecoder()
  let late
  for(let i=1;i<=24;i++){
    add(125)
    const x=8+i*.4,z=6-i*.7
    await send({...guest,action:'convoy.sync',frame:pose(i,x,z,.05*i,6)})
    await send({...guest2,action:'convoy.sync',frame:pose(i,i<4?350:45,16)})
    const data=await send({...host,action:'convoy.sync',frame:pose(i),codec:1,base:codec.base})
    if(i===3||i===17){late=data;continue}
    if(i===1||i===18)assert.equal(data.base,i,'lost key must produce another independent frame')
    else assert.ok(Array.isArray(data.delta))
    const arrival=i*125+32+(i%3)*24
    assert.ok(codec.apply(data,pool,arrival))
    pool.sample(arrival+140)
    const p=pool.list[guest.seat]
    assert.ok(Math.abs(p.sx+p.dx-x)<.01&&Math.abs(p.sz+p.dz-z)<.01)
    assert.ok(Math.abs(p.sa+p.da-.05*i)<.002)
    if(i>=4)assert.equal(pool.list[guest2.seat].rgb,0xff1234)
    if(late){
      assert.equal(codec.apply(late,pool,arrival+70),false)
      assert.equal(p.seq,i)
      late=null
    }
  }
})
test('Empty-to-full 60-seat burst stays within per-frame integration budget',async t=>{
  const {send,add}=fixture(t),host=await send({action:'convoy.create',kind:'Meet'})
  const codec=new ConvoyDecoder(),pool=new PeerPool(),members=[]
  for(let i=1;i<60;i++){
    const seat=await send({action:'convoy.join',code:host.code})
    members.push(seat)
    await send({...seat,action:'convoy.sync',frame:pose(1,24+i,52+i,.144,0)})
  }
  const first=await send({...host,action:'convoy.sync',codec:1,base:0,frame:pose(1)})
  assert.ok(codec.apply(first,pool,0))
  add(125)
  for(const seat of members)await send({...seat,action:'convoy.sync',frame:pose(2,24+seat.seat,52+seat.seat,.144,0)})
  const next=await send({...host,action:'convoy.sync',codec:1,base:codec.base,frame:pose(2)})
  assert.ok(codec.apply(next,pool,125))
  const full=JSON.stringify(first).length,delta=JSON.stringify(next).length
  t.diagnostic('59 stationary peers, uncompressed JSON response size '+full+' → '+delta+' bytes')
  assert.ok(delta<full*.5)
  for(let i=0;i<20;i++)assert.ok(pool.reconcile(0,0,170,true)<=3)
  assert.equal(pool.rendered.reduce((a,b)=>a+b),59)
  pool.sample(6000)
  for(let i=0;i<9;i++)assert.ok(pool.reconcile(0,0,170,false)<=7)
  assert.equal(pool.rendered.reduce((a,b)=>a+b),0)
})
test('Two 20 Hz circuit peers reconcile across 20% loss, reordered 30–180 ms latency and a 2 s outage',t=>{
  const codecs=[new CircuitCodec(),new CircuitCodec()],last=[0,0],queue=[]
  let seed=48372,deltaCount=0,delivered=0,bytes=0,plain=0,dropped=0
  function rand(){return (seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296}
  for(let tick=1;tick<=325;tick++){
    const now=tick*50
    queue.sort((a,b)=>a.at-b.at)
    while(queue.length&&queue[0].at<=now){
      const packet=queue.shift(),peer=1-packet.source
      if(packet.tick<=last[peer])continue
      const update=codecs[peer].unpack(packet.tick,JSON.parse(packet.data))
      assert.ok(update)
      assert.deepEqual(update.cars,packet.cars)
      last[peer]=packet.tick;delivered++
    }
    for(let i=0;i<2;i++){
      const cars=[]
      for(let j=0;j<(i?1:7);j++){
        cars.push(34_000+j*400+tick*130,126,2600,Math.round(Math.sin(tick)*32)||0,45,0,0,35,26,0)
      }
      const data={v:3,ready:1,time:now,start:-now,cars}
      const frame=codecs[i].pack(tick,data)
      if(frame.k<0)deltaCount++
      const encoded=JSON.stringify(frame)
      bytes+=encoded.length;plain+=JSON.stringify(data).length
      if((tick>=100&&tick<140)||rand()<.20){dropped++;continue}
      queue.push({tick,cars,data:encoded,source:i,at:now+30+rand()*150})
    }
  }
  assert.ok(delivered>240&&deltaCount>100&&last[0]>318&&last[1]>318&&bytes<plain)
  t.diagnostic('Delivered '+delivered+', dropped '+dropped+', deltas '+deltaCount+', payload bytes '+plain+' → '+bytes)
})

test('Rush Duel requires a fixed course, nine splits and retains the first accepted finish score',async t=>{
 const {send,add}=fixture(t)
 selectRoute(false,'vesper')
 const config={city:false,stage:1,route:'vesper',duel:true,difficulty:'racer'}
 await send({action:'create',config:{...config,stage:3}},400)
 const host=await send({action:'create',config})
 const guest=await send({action:'join',code:host.code})
 assert.deepEqual(guest.config,config)
 const h={...host,action:'sync',host:true},g={...guest,action:'sync',host:false}
 const packet=(score,...args)=>{const p=JSON.parse(frame(...args));p[3].score=score;return JSON.stringify(p)}
 await send({...g,frame:packet(0,1,0,-500,0,false)})
 await send({...h,frame:packet(0,1,0,-500)})
 add(550)
 await send({...h,frame:packet(9001,2,0,50)},400)
 for(let i=1;i<=9;i++){
   add(3200)
   const time=i*3200+50
   const r=await send({...h,frame:packet(i*320,2+i,L*i/9+.02,time,i===9?time:0)})
   assert.equal(r.sector,i)
   assert.equal(r.score,i===9?2880:null)
 }
 add(500)
 const final=await send({...h,frame:packet(5900,12,L,28850,28850)})
 assert.equal(final.score,2880)
 const peer=await send({...g,frame:packet(0,2,0,28900,0,false)})
 assert.equal(peer.peerScore,2880);assert.equal(peer.peerFinish,28850)
})

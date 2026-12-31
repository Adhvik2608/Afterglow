import test from 'node:test'
import assert from 'node:assert/strict'
import {encodeFast,decodeFast} from './convoy-link.js'
import {PeerPool} from './net-state.js'
import {convoyContact} from './player-contact.js'
import {conePose} from './cone-flight.js'
import {shareProps} from './prop-sync.js'
const car=()=>({vehicle:{id:0,mass:1385},speed:24,x:2,z:0,a:0,paint:0xee6611,vehicleY:2,slide:0,yawRate:0})
test('Direct poses are self-contained. Late relay, replay and malformed packets cannot rewind a driver',()=>{
 const g=car(),pool=new PeerPool(),track={received:0},p=pool.list[3]
 p.session=12
 const b=encodeFast(g,8)
 assert.equal(b.byteLength,32)
 assert.ok(decodeFast(b,pool,3,track,1000))
 assert.ok(!decodeFast(b,pool,3,track,1001))
 assert.ok(!decodeFast(new ArrayBuffer(4),pool,3,track,1002))
 pool.accept([[3,20,3600,-9400,0,0,20,0,0,0]],[],1040)
 assert.equal(p.x,2)
 Object.assign(g,{walking:true,park:{x:2,z:0,a:0},x:6,z:8,driver:0,drivers:[{hat:true,outfit:4}],character:{floorY:1,height:.8}})
 const foot=encodeFast(g,9)
 assert.equal(foot.byteLength,52)
 assert.ok(decodeFast(foot,pool,3,track,1066))
 assert.deepEqual([p.walk,p.wx,p.wz,p.wy,p.outfit,p.hat,p.floorY],[true,6,8,.8,4,1,1])
 const bad=encodeFast(g,10)
 new DataView(bad).setUint16(48,1111)
 assert.ok(!decodeFast(bad,pool,3,track,1100))
 assert.equal(track.received,9)
})
test('Jitter and late packets during a 24 m/s straight produce continuous forward motion',t=>{
 const g=car(),pool=new PeerPool(),track={received:0},p=pool.list[2]
 p.session=1
 const packets=[]
 for(let i=1;i<=300;i++){
   if(i%11===0)continue
   const ms=i*1000/30;g.z=-ms*.024
   packets.push([ms+11+(i*23)%27+(i%17===0?75:0),encodeFast(g,i)])
 }
 packets.sort((a,b)=>a[0]-b[0])
 let prior=0,reverse=0,freeze=0,peak=0
 for(let i=1;i<=600;i++){
   const now=i*1000/60
   while(packets[0]?.[0]<=now){
     const [at,b]=packets.shift();decodeFast(b,pool,2,track,at)
   }
   pool.sample(now)
   if(i>20){
     if(p.z>prior+.01)reverse++
     if(Math.abs(p.z-prior)<.001)freeze++
     peak=Math.max(peak,Math.abs(p.z+now*.024))
   }
   prior=p.z
 }
 t.diagnostic(JSON.stringify({reverse,freeze,peak}))
 assert.equal(reverse,0);assert.ok(peak<2.2&&freeze<4)
})
test('Peer collisions transfer impulse once, protect other elevations and leave the decoded pose untouched',()=>{
 const pool=new PeerPool(),p=pool.list[1],g=car()
 Object.assign(g,{v:24,meet:{peers:pool},shared:{self:0,onHit(){}},time:0})
 Object.assign(p,{session:12,show:true,x:2,z:-3.8,vehicleY:8,seen:999})
 convoyContact(g,1000);assert.equal(g.speed,24)
 p.vehicleY=2;convoyContact(g,1001)
 assert.ok(g.speed<14&&g.damage>0&&p.proxy.kickZ<0)
 const v=g.speed
 convoyContact(g,1002)
 assert.equal(g.speed,v);assert.equal(p.z,-3.8);assert.equal(p.v,0)
})
test('Cones use room age. A wet cone slides further and settles identically after a frame skip',()=>{
 const row=[2,1,0,0,0,0,0,1500,0,1,0]
 const dry=conePose({},row,2)
 row[10]=1000
 const wet=conePose({},row,2)
 assert.ok(wet.z<dry.z&&wet.y===0&&wet.turn===1.57)
 assert.deepEqual(wet,conePose({},row,60))
})
test('An older acknowledgement cannot remove a contact recorded while the network is busy',()=>{
 const g={shared:{time:1},time:1},pool=new PeerPool(),s=shareProps(g,0,pool)
 s.receive({ack:true,rev:0,rows:[]})
 s.launch(0,1,2,0,12,1,0);const a=s.pack()
 s.launch(1,1,3,0,9,-1,0)
 s.receive({ack:false,rev:0,rows:[]});assert.equal(a.writes.length,1)
 s.receive({ack:true,rev:1,rows:[]})
 const b=s.pack()
 assert.equal(b.writes.length,1);assert.equal(b.writes[0][0],1)
})

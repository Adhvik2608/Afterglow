import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {createIndoorSync} from './indoor-sync.js'
import {roomLife} from './room-life.js'
import {roomPeers,peerPlan} from './room-peers.js'

const cafe={id:5050,x:10.25,z:66,kind:1,type:'cafe'}
function client(seat){
 const life=roomLife()
 life.enter(cafe)
 const stage={x:seat*.49,z:3.46,angle:0,speed:0,visit:1,crew:life.crew}
 const g={room:cafe,indoorStage:stage,driver:0,drivers:[{outfit:3,style:1,haircut:2,build:1,hat:false}],
   career:{cash:500,shifts:2,parcels:3},boost:.3}
 const sync=createIndoorSync(g,seat)
 function tick(t,now){
   life.update(t,t,stage.x,stage.z,0,()=>true,sync.peers)
   sync.update(1/60,now)
 }
 tick(1,10)
 return {g,stage,sync,tick}
}
function packet(sender,self,stamp=100){
 const {id,player,actions,cast}=sender.sync.pack(),seat=sender.sync.seat
 return {id,self,stamp,owner:Math.min(seat,self),peers:[[seat,...player]],cast,
   actions:actions.map(a=>[seat,...a])}
}

test('Same venue relays the owner cast, player gestures and checkouts without copying private progress',()=>{
 const a=client(0),b=client(1)
 const profile=structuredClone(b.g.career)
 a.stage.x=1.77;a.stage.z=-1.1
 b.stage.x=-2.42;b.stage.z=.5
 b.sync.action(1)
 const receipt=packet(b,0)
 a.sync.receive(receipt,100)
 a.tick(3,850)
 assert.equal(a.sync.activePeers,1)
 assert.equal(a.sync.lastAction,'Driver 2 checked out')
 assert.ok(a.stage.crew[0].handoff>.9&&a.sync.peers[0].wave>.6)
 a.sync.receive(receipt,1000)
 a.tick(4,1800)
 assert.equal(a.sync.peers[0].wave,0)
 const msg=packet(a,1)
 assert.equal(msg.cast.length,66)
 assert.ok(msg.cast.every(Number.isSafeInteger))
 b.sync.receive(msg,2000);b.tick(8,2010)
 assert.equal(b.sync.owner,0);assert.equal(b.sync.activePeers,1)
 assert.equal(b.sync.pack().cast.length,0)
 for(let i=0;i<6;i++){
   const p=a.stage.crew[i],q=b.stage.crew[i]
   assert.equal(p.inside,q.inside)
   if(p.inside){
     assert.equal(p.actorId,q.actorId)
     assert.ok(Math.hypot(p.x-q.x,p.z-q.z)<.01)
   }
 }
 assert.deepEqual(b.g.career,profile);assert.equal(b.g.boost,.3)
 assert.deepEqual(Object.keys(b.sync.pack()).sort(),['actions','cast','id','player'])
 b.sync.receive({...msg,owner:1,cast:null,peers:[]},2130)
 assert.equal(b.sync.activePeers,0)
 assert.equal(b.sync.pack().cast.length,66)
 b.g.room=null
 assert.equal(b.sync.pack(),null);assert.equal(b.sync.lastAction,'')
})

test('ID checks, packet order, stale peers, venue changes and leaving keep sessions isolated',()=>{
 const a=client(0),b=client(1),msg=packet(a,1)
 for(const bad of [{id:122},{self:2},{owner:96},{peers:[[0,NaN]]}])b.sync.receive({...msg,...bad},100)
 assert.equal(b.sync.activePeers,0)
 b.sync.receive({...msg,peers:[...msg.peers,...msg.peers]},120)
 assert.equal(b.sync.activePeers,1)
 a.stage.x=2
 const next=packet(a,1,150)
 b.sync.receive(next,200);b.tick(1.1,210)
 assert.ok(b.sync.peers[0].x>0&&b.sync.peers[0].x<2)
 b.tick(4.3,3300);assert.equal(b.sync.activePeers,0)
 for(let i=0;i<8;i++)b.sync.action(2,i%6)
 assert.equal(b.sync.pack().actions.length,5)
 b.g.room={...cafe,id:5051}
 assert.equal(b.sync.pack().actions.length,0)
 b.sync.dispose();assert.equal(b.sync.pack(),null)
})

test('WebGL rigs stay bounded and Canvas markers cover every other seat, including 60-player venues',()=>{
 const b=client(0),msg=packet(client(1),0)
 msg.peers=Array.from({length:59},(_,i)=>[i+1,100+i,200,-100,100,3,2,1,2])
 b.sync.receive(msg,100);b.tick(1.1,120)
 const scene=new T.Scene(),cam=new T.PerspectiveCamera(),draw=roomPeers(scene)
 assert.equal(b.sync.activePeers,59)
 draw.draw(b.sync.peers,cam,{level:2},1,0,0)
 const n=scene.children.length
 assert.equal(n,6)
 assert.equal(scene.children.filter(p=>p.visible&&!p.isInstancedMesh).length,4)
 draw.draw(b.sync.peers,cam,{level:0},2,0,0)
 assert.equal(scene.children.length,n)
 assert.equal(scene.children.filter(p=>p.visible&&!p.isInstancedMesh).length,1)
 const labels=[]
 const c={save(){},translate(){},rotate(){},beginPath(){},arc(){},stroke(){},fillRect(){},
   fillText(text){labels.push(text)},restore(){}}
 for(const p of b.sync.peers)peerPlan(c,p,()=>{},0)
 assert.equal(labels.length,59);assert.equal(labels.at(-1),'60')
 b.sync.clear();draw.draw(b.sync.peers,cam,{level:2},3,0,0)
 assert.ok(scene.children.every(p=>!p.visible))
})

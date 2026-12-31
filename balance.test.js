import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {initSandbox,action,relocate} from './sandbox.js'
import {locomotion,gesture} from './character-state.js'
import {driverRig} from './character-rig.js'
import {vehicleStumble,balanceLimits} from './balance.js'
const plain=()=>0
function fixture(floor=plain){
 const g={x:0,z:0,a:0,time:0}
 initSandbox(g)
 g.mode='Cruise';g.walking=true;g.vehicleY=0;g.character.yaw=0;g.character.floorY=floor(0,0)
 g.park.x=40
 g.surfaces={probe(x,z){return {floor:floor(x,z),wall:-Infinity,above:Infinity,water:false}}}
 return g
}
function tick(g,amount=0,sprint=false,hz=60){
 g.time+=1/hz
 locomotion(g,1/hz,amount,0,0,sprint)
}
function bail(g,speed=22){
 g.walking=false;g.v=g.speed=speed
 action(g,'KeyF',100);assert.ok(!g.walking)
 action(g,'KeyF',300)
 return g.character.ragdoll
}
test('Sprint catches a high kerb once. Walking and normal pavement joints stay stable',()=>{
 for(const [lip,sprint,expect] of [[.18,true,true],[.18,false,false],[.08,true,false],[.32,true,true]]){
   const g=fixture((x,z)=>z< -3?lip:0),p=g.character
   let peak=0
   for(let n=0;n<100;n++){
     tick(g,1,sprint);peak=Math.max(peak,p.balance)
     assert.ok(!p.ragdoll.active)
   }
   assert.equal(peak>0,expect);assert.equal(p.balance,0);assert.equal(g.speed,sprint?9:4.5)
 }
})
test('Contact-side balance and stumble cooldown protect low-speed traversal',()=>{
 const g=fixture(),p=g.character
 vehicleStumble(g,{x:1,z:0,v:2.3})
 for(let n=0;n<6;n++)tick(g,1)
 assert.ok(p.balance>.26&&p.balanceSide===-1&&g.v>0&&!p.stumble)
 vehicleStumble(g,{x:-1,z:0,v:11});assert.ok(!p.stumble)
 for(let n=0;n<48;n++)tick(g)
 vehicleStumble(g,{x:-1,z:0,v:6})
 assert.ok(p.stumble>0&&p.balanceSide===1)
 for(let n=0;n<53;n++)tick(g)
 assert.equal(p.mode,'Idle')
})
test('A long steep downhill run can lose footing once without repeated loss of control',()=>{
 const g=fixture((x,z)=>Math.min(0,z+3)),r=g.character.ragdoll
 let count=0
 for(let n=0;n<220;n++){
   const was=r.active;tick(g,1,true)
   if(!was&&r.active){count++;assert.equal(r.cause,'slope')}
 }
 assert.equal(count,1);assert.equal(g.speed,9)
})
test('Hard falls settle onto the actual inclined support, then rise to slope-matched feet',()=>{
 const terrain=(x,z)=>2.7+.22*x-.19*z
 for(const driver of [0,1]){
   const g=fixture(terrain),p=g.character,r=p.ragdoll
   g.driver=driver;p.floorY+=10
   const scene=new T.Scene(),rig=driverRig(scene,g),cam=new T.PerspectiveCamera(42,1,.1,100)
   cam.position.set(0,3.6,4);cam.updateMatrixWorld()
   const seen=new Set()
   for(let j=0;j<150;j++){
     tick(g);seen.add(p.mode)
     if(!r.active)continue
     gesture(g,'jump');assert.equal(p.anticipate,0)
     assert.equal(r.cause,'landing')
     assert.equal(rig(cam,false,false),2)
     assert.ok(rig.matrices.every(Number.isFinite))
     if(!r.time)continue
     for(const n of r.points)assert.ok(n.y>=terrain(n.x,n.z)+n.radius-.002)
     if(r.stage==='rise'){
       assert.ok(Math.abs(r.gradeX-.22)<.0001)
       assert.ok(Math.abs(r.gradeF-.19)<.0001)
     }
   }
   assert.deepEqual([...seen],['Fall','Tumble','Recover','Idle'])
   assert.equal(p.floorY,terrain(g.x,g.z));assert.equal(r.weight,0)
 }
})
test('Bailout needs manual double press at speed and preserves ordinary F and heist rules',()=>{
 const g=fixture();g.walking=false;g.speed=g.v=20
 action(g,'KeyF');action(g,'KeyF');assert.ok(!g.walking)
 action(g,'KeyF',10);action(g,'KeyF',20+balanceLimits.tapMs);assert.ok(!g.walking)
 g.airborne=true;bail(g);assert.ok(!g.walking)
 g.airborne=false;g.mode='Heist';g.phase=1;bail(g);assert.ok(!g.walking)
 g.mode='Cruise';bail(g,5);assert.ok(!g.walking)
 g.speed=g.v=0;action(g,'KeyF')
 assert.ok(g.walking&&g.character.entry&&!g.character.ragdoll.active)
})
test('A fast release sweeps against a barrier and does not carry through a relocation',()=>{
 const g=fixture(),wall=-4
 g.surfaces.probe=(x,z,y,dx=0,dz=0)=>({floor:0,above:Infinity,water:false,wallNX:0,wallNZ:1,
   wallT:dz<0?(wall-z)/dz:Infinity,wall:z>wall&&z+dz<=wall?4:-Infinity})
 const r=bail(g,54)
 for(let i=0;i<80;i++){tick(g);assert.ok(g.z>wall)}
 assert.equal(r.stage,'idle')
 assert.ok(g.walking&&g.z< -2)
 relocate(g,0,0,0,true)
 bail(g,42);tick(g);assert.ok(r.active)
 relocate(g,0,0,0,true)
 assert.ok(!r.active&&!g.walking&&!r.weight)
})
test('Sliding distance converges from 30 to 120 Hz and wet surfaces retain more momentum',()=>{
 const results=[]
 for(const hz of [30,60,120]){
   for(const wetness of [0,1]){
     const g=fixture();g.wetness=wetness
     const r=bail(g)
     assert.ok(g.walking&&r.active&&r.cause==='bail')
     const points=r.points
     for(let i=0;i<hz*1.6;i++)tick(g,0,false,hz)
     assert.equal(r.points,points);assert.ok(!r.active)
     assert.equal(g.character.mode,'Idle')
     results.push(-g.z)
   }
 }
 assert.ok(results[1]>results[0])
 assert.ok(Math.abs(results[5]-results[1])<.22)
 assert.ok(Math.abs(results[4]-results[0])<.22)
})

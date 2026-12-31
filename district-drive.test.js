import test from 'node:test'
import assert from 'node:assert/strict'
import {createDrive,pitch,extent,span,offset} from './roam-drive.js'
import {missionMode,relocate,action} from './sandbox.js'
import {walkable} from './character-state.js'
import {districtX,districtZ,gardenLot,gardenWater} from './districts.js'
import {trafficKernel} from './traffic-worker.js'
const dt=1/60,noop=()=>{}
function fresh(){
 const sim=createDrive('pro',{assist:'partial'})
 missionMode(sim.g,'Cruise')
 sim.g.density=100
 return sim
}
test('Teleports across all 25 districts and four corners reseed local pools without replacing cars',()=>{
 const {g,step}=fresh(),keys=new Set()
 assert.equal(pitch,132);assert.equal(extent,6600);assert.equal(span,396)
 const cars=g.traffic.slice(),walkers=g.crowd.slice()
 for(let i=0;i<29;i++){
  const x=i>=25?(i%2?6920:-6800):districtX(i)+41,z=i>=25?(i<=26?7300:-6910):districtZ(i)-61
  assert.equal(relocate(g,x,z,i*2),true)
  assert.ok(Math.max(Math.abs(g.x),Math.abs(g.z))<6600)
  assert.ok(Math.min(Math.abs(offset(g.x)),Math.abs(offset(g.z)))<9)
  step(dt,keys,noop)
  let near=0
  for(let j=0;j<60;j++){
   const c=g.traffic[j],d=Math.hypot(c.x-g.x,c.z-g.z)
   assert.equal(cars[j],c)
   assert.ok(d>23&&d<295)
   if(d<172)near++
   assert.ok(Math.max(Math.abs(c.x),Math.abs(c.z),Math.abs(c.nx),Math.abs(c.nz))<=6600)
  }
  assert.ok(near>18)
  for(let j=0;j<48;j++){
   const p=g.crowd[j]
   assert.equal(p,walkers[j])
   assert.ok(Math.hypot(p.x-g.x,p.z-g.z)<200)
   assert.ok(Math.max(Math.abs(p.x),Math.abs(p.z))<=6600)
  }
 }
 assert.equal(relocate(g,NaN,100),false)
 g.coop={active:true};assert.equal(relocate(g,0,0),false)
 g.coop.active=false;g.place=2;assert.equal(relocate(g,0,0),false)
 g.place=0;g.activity.active=true;assert.equal(relocate(g,0,0),false)
 g.activity.active=false;g.mode='Heist';g.phase=2;assert.equal(relocate(g,0,0),false)
 g.activity.dispose()
})
test('Crossing former world bounds remains seamless. Cars reach the shore on all four sides.',()=>{
 const {g,step}=fresh(),keys=new Set(['KeyW'])
 g.density=0
 for(let i=0;i<4;i++){
  const a=i*Math.PI/2,s=Math.sin(a),c=Math.cos(a)
  assert.ok(relocate(g,s*335,-c*335,a))
  for(let n=0;n<420;n++)step(dt,keys,noop)
  assert.ok(Math.hypot(g.x,g.z)>480)
  assert.ok(relocate(g,s*6570,-c*6570,a))
  for(let n=0;n<360;n++)step(dt,keys,noop)
  assert.ok(Math.hypot(g.x,g.z)>6630&&Number.isFinite(g.vehicleY))
 }
 relocate(g,396,66,Math.PI*.5)
 for(let n=0;n<220;n++)step(dt,keys,noop)
 assert.ok(g.x>406.8)
 g.activity.dispose()
})
test('Door approaches remain open and a runner can climb façades and swim across the park pond',()=>{
 assert.ok(gardenLot(3,0)&&walkable(450,65))
 assert.ok(gardenWater(477,65)&&!walkable(477,65))
 assert.ok(!walkable(64,64));assert.ok(walkable(10.75,66))
 const {g,step}=fresh(),keys=new Set(['KeyW','ShiftLeft'])
 g.density=0
 for(const x of [0,396]){
   relocate(g,x,66,Math.PI/2)
   action(g,'KeyF')
   let visitedDoor=false,climbed=false,swam=false
   for(let i=0;i<900;i++){
     step(dt,keys,noop)
     visitedDoor||=g.x>10.6&&g.x<11.4&&g.character.floorY<.5
     climbed||=g.character.mode==='Climb'&&g.character.floorY>1
     swam||=g.character.mode==='Swim'&&gardenWater(g.x,g.z)
   }
   assert.equal(g.walking,true)
   if(x===0)assert.ok(visitedDoor&&climbed&&g.x>21)
   else assert.ok(swam&&g.x>496&&g.character.mode!=='Swim')
 }
 g.activity.dispose()
})
test('Wrapped spatial index resolves threats across both seams in distant regions',()=>{
 const kernel=trafficKernel()
 for(const x of [-6400,-1280,0,1280,6400])for(const z of [-6400,0,6400]){
   const data=new Float32Array(1024)
   data.set([1,2,1,1,x,z,0,0]);data.set([x-.5,z-.5,1,0,1,17,0,x+100,z],8)
   data.set([x+4,z+.5,1,0,1,7,0,x+100,z],20)
   data.set([x+5,z+.5,1,x+7,z+.5,1],728)
   kernel(data)
   assert.equal(data[18],0);assert.ok(data[17]&4);assert.equal(data[947],2)
 }
})
test('Remote alerts spawn local police. Co-op disarms pursuits and blocks manual travel',()=>{
 const {g,step}=fresh(),keys=new Set()
 relocate(g,5280,-5240,0)
 g.heat=true;g.patrol.offence=5;g.qualityLevel=2
 step(dt,keys,noop)
 assert.equal(g.place,5)
 assert.ok(g.cops.every(c=>c.alive&&Math.hypot(c.x-g.x,c.z-g.z)<340))
 assert.ok(g.closest<80)
 g.coop={active:true}
 step(dt,keys,noop)
 assert.equal(g.place,0)
 assert.equal(relocate(g,10,0),false)
 assert.ok(g.cops.every(c=>!c.alive))
 g.activity.dispose()
})

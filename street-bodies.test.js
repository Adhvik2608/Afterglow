import assert from 'node:assert/strict'
import test from 'node:test'
import {createDrive} from './roam-drive.js'
import {events} from './city-director.js'
import {missionMode} from './sandbox.js'
import {driveRival,eventCars} from './street-rival.js'
import {bodyContacts,prepareCrowd,capsule} from './street-bodies.js'
import {advance,initRace,selectRoute} from './track.js'
const {abs,hypot,sin,cos}=Math
const noop=()=>{}
function setup(t){
 const drive=createDrive('pro',{assist:'off'}),{g}=drive
 t.after(()=>g.activity.dispose())
 missionMode(g,'Cruise');g.density=0;g.count=g.walkers=0
 g.x=3.6;g.z=87;g.vehicleY=g.a=g.speed=g.v=0
 g.sweepX=g.x;g.sweepZ=g.z
 return drive
}
test('Physical rivals on all six courses complete the route, braking through turns without jumps',t=>{
 const {g}=setup(t),a=g.activity
 for(const [i,e] of events.entries()){
   if(e.kind!=='Street race')continue
   a.select(i,true)
   const c=a.rival
   assert.ok(c.visible&&!c.v&&!c.finished)
   for(let n=0;n<60*e.gold*2&&!c.finished;n++){
     driveRival(a,1/60,.65)
     assert.ok(hypot(c.x-c.oldX,c.z-c.oldZ)<.77,e.name)
     assert.ok(hypot(c.x-c.ref.x,c.z-c.ref.z)<9,e.name+' course departure')
   }
   assert.ok(c.finished,e.name)
 }
})
test('Event contacts keep bumpers ordered across rates, city changes and full throttle',t=>{
 const {g,step}=setup(t),a=g.activity,keys=new Set(['KeyW'])
 for(const hz of [30,60,120])for(const id of [2,12,3,8]){
   a.select(id,true);g.v=2;a.step(.02);a.step(.05)
   const opponent=a.rival.visible,c=opponent?a.rival:eventCars(a)[0]
   const f=sin(c.a),h=cos(c.a),x=c.x,z=c.z
   g.a=c.a;g.x=c.x-f*8;g.z=c.z+h*8;g.v=g.speed=42;g.impact=null
   let nearest=100
   for(let j=0;j<hz*.82;j++){
     step(1/hz,keys,noop)
     nearest=Math.min(nearest,hypot(c.x-g.x,c.z-g.z))
     assert.ok((c.x-g.x)*f-(c.z-g.z)*h>3.8,a.event.name+' side swap')
   }
   assert.ok(nearest>4.65&&nearest<5.4,a.event.name)
   assert.ok(g.impact?.deltaV>12&&g.damage>0)
   if(opponent)assert.ok(c.v>12&&c.distance>0)
   else {assert.equal(c.x,x);assert.equal(c.z,z)}
 }
})
test('Corner strikes transfer spin and the rival does not snap back or advance on a timer',t=>{
 const {g,step}=setup(t),a=g.activity
 a.select(2,true);const c=a.rival
 g.x=c.x-6;g.z=c.z+1.45;g.a=c.a;g.speed=g.v=30
 for(let i=0;i<18;i++){
   step(1/60,new Set(),noop)
   assert.ok(hypot(c.x-c.oldX,c.z-c.oldZ)<.8)
 }
 assert.ok(g.impact&&abs(c.yawRate)>.05&&abs(g.yawRate)>.05)
 a.elapsed=a.event.gold*1.38;a.step(.01)
 assert.ok(a.active)
})
test('A sprint stops on a stationary door, preserves tangent movement and can back away',t=>{
 const {g}=setup(t)
 g.walking=true;g.park.x=-16;g.park.z=87
 Object.assign(g.character,{floorY:0,entry:0,vx:4,vz:1})
 Object.assign(g.traffic[0],{alive:true,x:4.7,z:87,v:0,a:0})
 g.count=1;g.sweepX=3.2;g.x=3.6
 bodyContacts(g,1/60)
 assert.ok(g.x<3.37);assert.equal(g.character.vx,0);assert.equal(g.character.vz,1)
 g.sweepX=g.x;g.x-=.15;g.character.vx=-1
 bodyContacts(g,1/60);assert.equal(g.character.vx,-1)
})
test('Capsules catch a complete fast crossing, with clean near misses and no response across decks',t=>{
 const {g}=setup(t),c={mass:1500,x:4,z:0,oldX:-4,oldZ:0,a:Math.PI/2}
 assert.ok(capsule(c,0,0,0,0).nx>.9)
 assert.ok(!capsule(c,0,1.6,0,1.6))
 const p=g.crowd[0];g.walkers=1;Object.assign(p,{x:g.x,z:g.z,floor:6})
 bodyContacts(g,1/60);assert.ok(!p.contactBody)
})
test('A pedestrian takes a lateral step with a single impulse and returns to their path after the car passes',t=>{
 for(const hz of [30,60,120]){
   const {g}=setup(t),p=g.crowd[0],events=[]
   g.notify=k=>events.push(k)
   g.walkers=1;g.speed=g.v=24
   const x=g.x+.38,z=g.z-4
   Object.assign(p,{x,z,floor:0,angle:0,phone:1})
   let largest=0,minSpeed=24
   for(let n=0;n<hz*4;n++){
     prepareCrowd(g);g.time+=1/hz;g.sweepZ=g.z;g.z-=g.speed/hz
     bodyContacts(g,1/hz)
     largest=Math.max(largest,p.x-x);minSpeed=Math.min(minSpeed,g.speed)
     if(n<hz*.4)assert.ok(!capsule({...g,oldZ:g.z},p.x,p.z,p.x,p.z,.305))
   }
   assert.ok(largest>.88&&minSpeed<24&&minSpeed>21)
   assert.equal(events.filter(k=>k==='bodyContact').length,1)
   assert.ok(hypot(p.x-x,p.z-z)<.05)
 }
})
test('On-foot shoulder contact preserves personal space and a fast passing car triggers a tumble',t=>{
 const {g}=setup(t);g.walking=true;g.park.x=-18;g.park.z=87;g.walkers=1
 const p=g.crowd[0]
 Object.assign(p,{x:g.x+.45,z:g.z,floor:0,angle:0})
 Object.assign(g.character,{floorY:0,vx:3,vz:0})
 bodyContacts(g,1/60)
 assert.ok(hypot(g.x-p.x,g.z-p.z)>.64)
 assert.equal(g.character.vx,0)
 g.walkers=0;g.count=1;g.sweepX=g.x
 Object.assign(g.traffic[0],{alive:true,x:g.x,z:g.z+2.4,oldX:g.x,oldZ:g.z+3,a:0,v:15})
 bodyContacts(g,1/60)
 assert.ok(g.character.ragdoll.active)
})
test('Circuit racers remain separated at the front of the pack under braking',()=>{
 selectRoute(true)
 const g=initRace(false,1,'pro',true),keys=new Set(['KeyW'])
 g.time=.2;g.s=g.grid[0].s=130;g.x=g.grid[0].x=1
 g.v=g.grid[0].v=56
 const c=g.grid[1];c.s=136;c.v=8;c.x=1
 for(let i=0;i<14;i++){
   advance(g,1/60,keys,keys,noop)
   assert.ok(c.s-g.s>=5.249||abs(g.x-c.x)>2.11)
 }
 assert.ok(g.v<40&&c.v>25)
})

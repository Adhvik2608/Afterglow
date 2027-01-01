import test from 'node:test'
import assert from 'node:assert/strict'
import {PlaneGeometry} from 'three'
import {wallImpact,vehicleImpact,sweptImpact,moveContact} from './impacts.js'
import {Surfaces} from './surfaces.js'
import {travel} from './vehicle-contact.js'
import {initPatrol} from './city-pursuit.js'
const {cos,sin,abs,PI,hypot}=Math
function car(speed=20,mass=1500){
 const events=[]
 const g={x:0,z:0,a:0,slide:0,speed,v:abs(speed),yawRate:0,vehicle:{mass},damage:0,
   heat:true,mode:'Cruise',time:1,hit:0,events,notify:name=>events.push(name)}
 initPatrol(g)
 return g
}
function traffic(x=0,z=-3.74,v=0,police=false){
 return {x,z,v,a:0,slide:0,yawRate:0,police}
}
function near(x,y,eps=1e-7){assert.ok(abs(x-y)<eps,x+' expected '+y)}
function motion(g,c){
 let px=0,pz=0,energy=0
 for(const b of [g,c]){
   const m=b.vehicle?.mass||b.mass||(b.police?1840:1510),s=sin(b.a),k=cos(b.a)
   const v=b.speed??b.v
   px+=m*(s*v+k*b.slide);pz+=m*(-k*v+s*b.slide)
   energy+=.5*m*(v*v+b.slide*b.slide+(1.94**2+.87**2)/3*b.yawRate**2)
 }
 return {px,pz,energy}
}
test('Wall sweeps return the nearest face, including rotated core meshes and street doors',()=>{
 const face=new PlaneGeometry(6,4)
 const ground=new Surfaces()
 for(const angle of [0,.53,PI/2,-.4]){
   const field=new Surfaces(),s=sin(angle),c=cos(angle)
   field.addCore(face,3.6,84,angle)
   field.addCore(face,3.6+.08*s,84+.08*c,angle)
   const hit=field.probe(3.6+.2*s,84+.2*c,0,-.4*s,-.4*c,.43,1.34)
   near(hit.wallT,.3);near(hit.wallNX,s);near(hit.wallNZ,c)
   field.probe(3.6,87,0)
   assert.equal(hit.wallT,Infinity);near(hit.wallNX,0);near(hit.wallNZ,0)
 }
 const p=ground.probe(11.4,66,0,.3,.1,.43)
 near(p.wallT,.5);near(p.wallNX,-1);near(p.wallNZ,0)
 face.dispose()
})
test('Centred impact averages three bumper tracks and lets a reversed car pull away',()=>{
 const g=car(30)
 g.x=3.6;g.z=85;g.surfaces=new Surfaces();g.vehicleY=0
 const face=new PlaneGeometry(8,4)
 g.surfaces.addCore(face,3.6,84)
 assert.equal(travel(g,.05,3.6,86.5),true)
 assert.ok(g.z>85.94&&g.z<85.95)
 wallImpact(g,g.bumperHit)
 near(g.slide,0);near(g.yawRate,0);near(g.impact.side,0)
 assert.ok(g.speed<0&&g.speed>-5&&g.damage>.08)
 assert.deepEqual(g.events,['crash']);assert.equal(g.patrol.reason,'IMPACT')
 assert.equal(g.impact.kind,'wall');near(g.impact.time,1)
 const z=g.z
 g.z+=.04
 assert.equal(travel(g,.02,g.x,z),false)
 face.dispose()
})
test('Glancing side scrapes keep tangent velocity without accelerating, and separate cleanly',()=>{
 const side={x:.87,z:0,nx:-1,nz:0}
 const g=car(42);g.slide=2.1
 const direct=car(42)
 wallImpact(g,side)
 wallImpact(direct,{x:0,z:-1.94,nx:0,nz:1})
 assert.ok(g.speed>40&&g.speed<=42&&g.slide<=0)
 assert.ok(g.damage<direct.damage*.02&&g.spark>0)
 assert.deepEqual(g.events,[])
 const after=[g.speed,g.slide,g.yawRate,g.damage]
 for(let i=0;i<60;i++)assert.equal(wallImpact(g,side),0)
 assert.deepEqual([g.speed,g.slide,g.yawRate,g.damage],after)
 const reverse=car(-12)
 wallImpact(reverse,{x:0,z:1.94,nx:0,nz:-1})
 assert.ok(reverse.speed>0&&reverse.impact.forward<0)
})
test('Mirror corner strikes produce equal and opposite yaw and cannot duplicate crash events',()=>{
 const left=car(32),right=car(32)
 for(const g of [left,right]){
   const side=g===left?-.85:.85
   wallImpact(g,{x:side,z:-1.94,nx:0,nz:1})
   assert.ok(Math.sign(g.yawRate)===Math.sign(side))
   assert.ok(abs(g.yawRate)<=3.65)
   assert.ok(hypot(g.speed,g.slide)<32)
   assert.equal(g.sparkSide,Math.sign(side))
 }
 near(left.yawRate,-right.yawRate);near(left.damage,right.damage)
 const g=car(22),hit={x:0,z:-1.94,nx:0,nz:1}
 wallImpact(g,hit)
 const damage=g.damage
 g.speed=22
 wallImpact(g,hit)
 assert.equal(g.damage,damage);assert.deepEqual(g.events,['crash'])
})
test('Traffic and patrol impacts conserve momentum, respond to mass and transfer damage by delta V',()=>{
 function ram(mass,police){
   const g=car(25,mass),c=traffic(0,-3.7,4,police)
   const before=motion(g,c)
   vehicleImpact(g,c)
   const after=motion(g,c)
   near(before.px,after.px);near(before.pz,after.pz)
   assert.ok(after.energy<before.energy&&g.speed<c.v)
   assert.ok(g.z-c.z>=3.88)
   assert.equal(g.impact.kind,police?'police':'traffic')
   near(g.impact.closing,21);near(g.yawRate,0)
   return g.damage
 }
 assert.ok(ram(860,false)>ram(2300,false))
 assert.ok(ram(1450,true)>ram(1450,false))
 const stopped=car(0),cop=traffic(0,3.8,24,true)
 vehicleImpact(stopped,cop)
 assert.ok(stopped.speed>8&&stopped.damage>0&&stopped.impact.forward<0)
})
test('Separating, parked and non-contact vehicles never receive a phantom impulse',()=>{
 const g=car(4),c=traffic(0,-3.7,18)
 assert.equal(vehicleImpact(g,c),0)
 near(c.v,18);near(g.speed,4);assert.equal(g.damage,0)
 const still=car(0),other=traffic(0,0)
 vehicleImpact(still,other)
 assert.ok(hypot(still.x-other.x,still.z-other.z)>=1.74)
 assert.equal(still.damage,0);near(still.v,0)
 for(const flag of ['peer','remote']){
   const ghost=traffic()
   ghost[flag]=true
   assert.equal(vehicleImpact(g,ghost),0)
   near(ghost.z,-3.74)
 }
 const bike=car()
 bike.vehicle.shape='bike'
 assert.equal(vehicleImpact(bike,traffic(1.51,0)),0)
 const pedestrian=car();pedestrian.walking=true
 assert.equal(vehicleImpact(pedestrian,traffic()),0)
})
test('Oblique contacts dissipate energy at every tested heading and let AI recover from lateral skid',()=>{
 let seed=301,contacts=0
 const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)>>>8)/16777216
 for(let i=0;i<2400;i++){
   const g=car(-9+rnd()*94,840+rnd()*1640),c=traffic(rnd()*6-3,rnd()*6-3,38*rnd(),i%2===0)
   g.a=rnd()*2*PI;c.a=rnd()*2*PI;g.slide=25*rnd()-12;g.yawRate=rnd()*5-2.5
   const start=motion(g,c)
   if(!vehicleImpact(g,c))continue
   contacts++
   const end=motion(g,c)
   near(start.px,end.px);near(start.pz,end.pz)
   assert.ok(end.energy<=start.energy+1e-6)
   const speed=hypot(c.v,c.slide)
   for(let j=0;j<250;j++)moveContact(c,1/60)
   assert.ok(hypot(c.v,c.slide)<=speed+.00001&&abs(c.slide)<.006&&abs(c.yawRate)<.001)
 }
 assert.ok(contacts>600)
})

test('Drive loop applies wall, traffic and patrol responses at different tick rates',async()=>{
 const {createDrive}=await import('./roam-drive.js')
 const {missionMode}=await import('./sandbox.js')
 const keys=new Set(),face=new PlaneGeometry(22,3)
 for(const hz of [30,60,120])for(const mode of ['wall','glance','traffic','police']){
   const {g,step}=createDrive('pro',{assist:'off'})
   const events=[],tick=()=>step(1/hz,keys,tag=>events.push(tag))
   try{
     missionMode(g,'Cruise')
     g.density=mode==='traffic'?2:0;g.clock='Day';g.rain=0;g.heat=false
     tick()
     g.speed=g.v=mode==='police'?0:32
     if(mode==='wall')g.surfaces.addCore(face,g.x,g.z-4.1)
     else if(mode==='glance'){
       g.surfaces.addCore(face,g.x+1.6,g.z-4,PI/2)
       g.a=.234
     }else if(mode==='traffic'){
       Object.assign(g.traffic[0],{x:g.x,z:g.z-6.1,a:0,v:7,dir:0,nx:0,nz:0,pass:0,alive:true,slide:0,yawRate:0})
     }else{
       g.heat=true;g.place=1
       Object.assign(g.cops[0],{x:g.x,z:g.z+5,a:0,v:23,dir:0,nx:0,nz:0,alive:true,slide:0,yawRate:0})
     }
     for(let j=0;j<hz*.4&&!g.impact;j++)tick()
     assert.equal(g.impact?.kind,mode==='glance'?'wall':mode,mode+' '+hz+'Hz')
     assert.equal(events.filter(e=>e==='crash').length,1)
     if(mode==='wall')assert.ok(g.speed<0&&g.damage>.12&&abs(g.yawRate)<.01)
     if(mode==='glance')assert.ok(g.speed>24&&g.speed<32&&g.damage<.05&&g.yawRate<0)
     if(mode==='traffic')assert.ok(g.speed>10&&g.speed<24&&g.traffic[0].v>12)
     if(mode==='police')assert.ok(g.speed>6&&g.impact.forward<0)
     const bodyDamage=g.damage
     g.traffic[0].slide=4;g.traffic[0].yawRate=1
     missionMode(g,'Cruise')
     assert.ok(!g.impact&&!g.speed&&!g.slide&&!g.yawRate&&!g.hit&&!g.spark&&!g.shake)
     assert.ok(!g.traffic[0].slide&&!g.traffic[0].yawRate)
     near(g.damage,bodyDamage)
   }finally{g.activity.dispose()}
 }
 face.dispose()
})

test('Continuous impact never swaps sides, conserves momentum and dissipates energy across frame rates',()=>{
 for(const hz of [15,30,60,120,240]){
   const g=car(120),c=traffic(0,0,0)
   g.z=4
   const before=motion(g,c)
   let impacts=0
   for(let t=0;t<.08;t+=1/hz){
     const a=g.z,b=c.z
     g.z-=g.speed/hz;c.z-=c.v/hz
     if(sweptImpact(g,c,1/hz,0,a,0,b))impacts++
     assert.ok(g.z-c.z>3.87)
   }
   const after=motion(g,c)
   assert.equal(impacts,1);near(before.pz,after.pz,.01)
   assert.ok(after.energy<before.energy&&c.v>g.speed)
 }
})
test('Swept near miss and nonphysical teleport do not transfer an impulse',()=>{
 for(const [lane,start] of [[1.75,4],[0,450]]){
  const g=car(120),c=traffic(lane,0,0)
  g.z=-4
  assert.equal(sweptImpact(g,c,1/15,0,start,lane,0),0);near(c.v,0);near(g.speed,120)
 }
})

test('Crossing traffic cannot tunnel through a motorcycle or car on wet and dry roads',()=>{
 for(const bike of [true,false])for(const wetness of [0,1]){
   const g=car(120,bike?265:1500),c=traffic(4,0,120)
   if(bike)g.vehicle.shape='bike'
   c.a=PI/2;g.z=-4;g.wetness=wetness
   const before=motion(g,c)
   assert.ok(sweptImpact(g,c,1/15,0,4,-4,0)>0)
   const after=motion(g,c)
   near(before.px,after.px,.01);near(before.pz,after.pz,.01)
   assert.ok(Number.isFinite(g.yawRate)&&after.energy<before.energy)
 }
})
test('Successive front and rear contacts in a three-car pile dissipate energy',()=>{
 for(const wetness of [0,1]){
   const g=car(32),front=traffic(.18,-3.77,0),rear=traffic(-.1,3.74,41)
   g.wetness=wetness
   const total=()=>motion(g,front).energy+motion(g,rear).energy-motion(g,traffic()).energy
   let prev=total()
   for(let i=0;i<10;i++)for(const c of [front,rear]){
     vehicleImpact(g,c);const e=total()
     assert.ok(e<=prev+.01);prev=e
   }
   assert.ok(front.v>0&&rear.v<41&&Number.isFinite(g.yawRate))
 }
})

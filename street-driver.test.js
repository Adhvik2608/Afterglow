import test from 'node:test'
import assert from 'node:assert/strict'
import {prepareDriver,driveStreet,trafficSpeed} from './street-driver.js'
import {vehicleImpact} from './impacts.js'
import {lightPhase,streetLight} from './street-signals.js'
import {createDrive} from './roam-drive.js'
import {missionMode} from './sandbox.js'

function block(time=0,weather=0){
 const sounds=[]
 const g={x:77,z:60,a:0,speed:0,slide:0,v:0,count:0,cops:[],walkers:0,traffic:[],rain:weather,time,
  sounds,notify:name=>sounds.push(name)}
 return g
}
function driver(g,z=55,id=g.count){
 const c={id,nx:0,nz:0,dir:0,a:0,x:3.6,z,pass:0,hold:0,turnIntent:0,alive:true,lag:0}
 prepareDriver(c,g)
 g.traffic[g.count++]=c
 return c
}
function tick(g,c,hz=60){
 g.time+=1/hz
 driveStreet(c,g,1/hz,(g.x-c.x)**2+(g.z-c.z)**2,(_,o)=>{
    o.dir=(o.dir+o.turnIntent+4)%4;o.turnIntent=0
    o.nx=132*[0,1,0,-1][o.dir];o.nz=132*[-1,0,1,0][o.dir]
 })
}
test('Junctions are staggered, never green in both directions and clear between phases',()=>{
 const phases=new Set()
 for(let t=0;t<32;t+=.05){
   const ns=streetLight(t,true,0,0),ew=streetLight(t,false,0,0)
   assert.ok(!ns||!ew);phases.add(ns)
 }
 assert.equal(phases.size,3);assert.equal(streetLight(15.5,true),0)
 assert.equal(streetLight(15.5,false),0)
 assert.notEqual(lightPhase(0,true),lightPhase(0,true,0,132))
 assert.equal(lightPhase(10,true,-132,132),lightPhase(10,true,-135,120))
})
test('Cars brake before the crosswalk, wait through red, then allow a reaction interval on green',()=>{
 for(const hz of [30,60,120])for(const rain of [0,1]){
   const g=block(20,rain),c=driver(g,63)
   for(let i=0;i<hz*12;i++){
     const prev=c.v
     tick(g,c,hz)
     assert.ok(c.z>15.45&&c.v>=0&&prev-c.v<10/hz)
   }
   assert.ok(c.z<17.1&&c.brake&&c.v<.02)
   for(let i=0;i<hz*.15;i++)tick(g,c,hz)
   assert.ok(c.v<.05)
   for(let i=0;i<hz*2;i++)tick(g,c,hz)
   assert.ok(c.v>1&&c.z<15)
 }
})
test('Turn radius and steering rate are bounded, and bikes lean on a bend',()=>{
 for(const dir of [-1,1])for(const id of [0,5]){
   const g=block(),c=driver(g,35,id)
   c.turnIntent=dir;c.v=10
   let blink=false,peak=0,lean=0
   for(let k=0;k<530;k++){
     const prev=c.a
     tick(g,c)
     assert.ok(Math.abs(c.a-prev)<.026)
     if(c.z>16&&c.indicator===dir)blink=true
     peak=Math.max(peak,Math.abs(c.steering))
     lean=Math.max(lean,Math.abs(c.tilt))
   }
   assert.ok(blink&&peak>.12&&c.x*dir>18&&Math.abs(c.z-3.6*dir)<.55)
   assert.ok(lean>(id?.22:.009))
 }
})
test('Traffic anticipates crossing runners and sideways slides, ignores overhead movement, and limits horn spam',()=>{
 const g=block(),c=driver(g)
 Object.assign(g,{x:-5,z:39,walking:true,character:{vx:8,vz:0},park:{x:85,z:90}})
 c.v=15
 assert.ok(trafficSpeed(c,g,.016,16,320)<10&&c.yielding)
 trafficSpeed(c,g,.016,16,320)
 assert.deepEqual(g.sounds,['horn'])
 g.aboveStreet=true
 assert.equal(trafficSpeed(c,g,.016,16,320),16)
 Object.assign(g,{walking:false,aboveStreet:false,slide:8})
 assert.ok(trafficSpeed(c,g,.016,16,320)<10)
})
test('A driver brakes for a stationary person and passes a parked car only after signalling',()=>{
 for(const walking of [true,false]){
   const g=block(),c=driver(g,104)
   Object.assign(g,{walking,x:3.6,z:68,character:{vx:0,vz:0},park:{x:-18,z:68}})
   let gap=Infinity,signalled=false
   for(let i=0;i<600;i++){
     tick(g,c)
     gap=Math.min(gap,Math.hypot(c.x-g.x,c.z-g.z))
     if(c.indicator===1&&c.pass===0)signalled=true
   }
   if(walking)assert.ok(c.z>72&&c.v<.15)
   else assert.ok(signalled&&c.z<65&&gap>2.7)
 }
})
test('Third-party impacts shock both drivers, slow witnesses and never damage or charge the player',()=>{
 const g=block(),a=driver(g,60),b=driver(g,56.2),near=driver(g,73),far=driver(g,121)
 Object.assign(g,{damage:.12,career:{stats:{spent:30}},x:10,z:67})
 a.v=21;b.v=1;near.x=7.2
 assert.ok(vehicleImpact(a,b,g)>2)
 assert.ok(g.incident.deltaV>2&&a.hazards>0&&b.hazards>0)
 assert.ok(a.v<21&&b.v>1)
 assert.equal(g.damage,.12);assert.equal(g.career.stats.spent,30)
 assert.equal(g.impact,undefined)
 assert.ok(trafficSpeed(near,g,.05,16,100)<9&&near.caution>0)
 trafficSpeed(far,g,.05,16,4000);assert.equal(far.caution,0)
 g.count=0
 for(let i=0;i<60*8;i++)tick(g,b)
 assert.ok(b.stunned===0&&b.hazards===0&&b.v>1)
})
test('A real player collision sends an incident to witnesses, then a relocation clears all local reactions',()=>{
 const {g,step}=createDrive('racer',{assist:'off'})
 try{
   missionMode(g,'Cruise')
   g.density=56;g.clock='Day';g.rain=0
   const keys=new Set()
   const c=g.traffic[0]
   Object.assign(c,{x:g.x,z:g.z-6,a:0,v:4,dir:0,nx:0,nz:0})
   g.speed=g.v=24
   let seen=false
   for(let i=0;i<80;i++){
     step(1/60,keys,()=>{})
     if(g.crowd.some(w=>w.startle>.07))seen=true
   }
   assert.ok(g.incident?.kind==='traffic'&&c.hazards>0&&seen)
   missionMode(g,'Cruise')
   assert.equal(g.incident,null);assert.equal(c.hazards,0)
   assert.ok(g.crowd.every(w=>!w.startle))
 }finally{g.activity.dispose()}
})

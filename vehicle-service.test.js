import test from 'node:test'
import assert from 'node:assert/strict'
import {Scene} from 'three'
import {serviceZones,nearbyBays,serviceStep,deliverCar} from './vehicle-service.js'
import {newSlot,attachWallet} from './save.js'
import {roster,equip,dynamics} from './sandbox-physics.js'
import {service} from './shop.js'
import {wallImpact} from './impacts.js'
import {travel} from './vehicle-contact.js'
import {createDrive} from './roam-drive.js'
import {missionMode,action,relocate} from './sandbox.js'
import {buildInfrastructure} from './infrastructure.js'
import {buildCity} from './roam-city.js'
import {contactFX} from './street-contact-fx.js'
import {riverStops} from './river-plan.js'
function rig(){
 const g={gearbox:'Auto',tcs:true,absOn:true,stm:true,x:0,z:57,a:0,rain:0,s:0,career:newSlot()}
 equip(g,0)
 return g
}
function drive(t){
 const d=createDrive('pro',{assist:'off'})
 t.after(()=>d.g.activity.dispose())
 d.g.density=0;d.g.clock='Day';d.g.rain=0
 d.g.career=newSlot();equip(d.g,0);missionMode(d.g,'Cruise')
 return d
}
test('Every drive-in marker is discoverable and opens Mods once, after a stop, away from traffic',()=>{
 const g=rig(),bays=serviceZones()
 let visits=0
 g.openGarage=tab=>{assert.equal(tab,3);visits++}
 assert.ok(bays.length>400)
 for(const a of bays){
   let nearby=0
   nearbyBays(a.x,a.z,5,p=>{assert.equal(p,a);nearby++})
   assert.equal(nearby,1)
   g.x=a.x-3.95;g.z=a.z
   serviceStep(g,.55)
   assert.equal(visits,0)
   g.x=a.x;g.speed=5
   serviceStep(g,.55)
   assert.equal(visits,0)
   g.speed=0
   for(let i=0;i<24;i++)serviceStep(g,1/60)
   assert.equal(visits,0)
   for(let i=0;i<90;i++)serviceStep(g,1/60)
   assert.equal(visits,1);visits=0
 }
})
test('All 422 workshop drive lanes clear the city geometry and unsafe deliveries keep the parked vehicle',t=>{
 const {g,step}=drive(t)
 buildCity(null,g.surfaces);buildInfrastructure(null,g.surfaces)
 for(const {id,x,z} of serviceZones()){
   relocate(g,x,z)
   for(const offset of [-1.12,0,1.12]){
     const q=g.surfaces.probe(x+offset,z+5,g.vehicleY,0,-10,.43,1.37)
     assert.ok(q.wall<=g.vehicleY+.43&&q.above>=g.vehicleY+1.6,'Obstructed workshop '+id)
   }
 }
 relocate(g,3.6,57)
 action(g,'KeyF')
 const keys=new Set()
 for(let i=0;i<60;i++)step(1/60,keys,()=>{})
 for(let i=0;i<12;i++)Object.assign(g.traffic[i],{x:7.36,z:g.z+i*4-24,alive:true})
 const parked={...g.park}
 assert.match(deliverCar(g,24),/clear stretch/)
 assert.deepEqual(g.park,parked);assert.equal(g.vehicle.id,0)
})
test('A physical arrival at Pitlane opens the service menu, and driving away rearms the bay',t=>{
 const {g,step}=drive(t)
 buildCity(null,g.surfaces)
 const a=serviceZones().find(p=>p.id===5049)
 relocate(g,a.x,a.z+6)
 let visits=0
 g.openGarage=()=>visits++
 const keys=new Set(['KeyW'])
 for(let j=0;j<150&&g.z>a.z+3.5;j++)step(1/60,keys,()=>{})
 keys.clear();keys.add('Space')
 for(let j=0;j<180;j++)step(1/60,keys,()=>{})
 assert.equal(visits,1);assert.equal(g.driveIn,a)
 relocate(g,3.6,80);step(.016,keys,()=>{})
 assert.equal(g.driveIn,null)
})
test('Phone delivery preserves walker position and reboarding in city and on elevated river lanes',t=>{
 const {g,step}=drive(t),keys=new Set()
 buildCity(null,g.surfaces)
 const wait=()=>{for(let i=0;i<50;i++)step(1/60,keys,()=>{})}
 for(const p of [{x:3.6,z:56,a:0},riverStops[0]]){
   relocate(g,p.x,p.z,p.a,true,true)
   g.speed=g.v=12
   assert.match(deliverCar(g,6),/Stop/)
   g.speed=g.v=0
   action(g,'KeyF');wait()
   const {x,z}=g
   assert.match(deliverCar(g,25),/delivered/)
   assert.ok(g.walking&&g.x===x&&g.z===z&&g.vehicle.id===25)
   assert.ok(Math.hypot(g.park.x-x,g.park.z-z)<18)
   g.x=g.park.x;g.z=g.park.z
   action(g,'KeyF');wait();assert.equal(g.walking,false)
   assert.match(deliverCar(g,-1),/Choose/)
   g.place=2;assert.match(deliverCar(g,8),/tail/)
   assert.equal(g.vehicle.id,25);g.place=0
 }
})
test('Asphalt, dirt, grass and sand have distinct wet and dry responses and leave road film',()=>{
 function drive(groundType,wetness){
   const g=rig();Object.assign(g,{speed:23,groundType,wetness,rain:1-wetness})
   dynamics(g,1/60,0,0,false,false,0)
   return g
 }
 const dry=drive('',0),wet=drive('',1),sand=drive('Sand',0),soil=drive('Dirt',0),grass=drive('Grass',0)
 assert.equal(dry.surface,'Asphalt');assert.equal(wet.surface,'Wet')
 assert.ok(dry.grip>wet.grip&&wet.grip>soil.grip&&soil.grip>sand.grip&&sand.grip>grass.grip)
 assert.ok(drive('Grass',1).grip<grass.grip*.7)
 assert.ok(drive('Dirt',1).dirt>soil.dirt&&soil.dirt>dry.dirt)
 assert.ok(soil.roughness>sand.roughness&&sand.roughness>grass.roughness)
})
test('Line lock heats and spins the rears across the roster, produces smoke and releases for launch',()=>{
 const g=rig()
 for(const car of roster){
   equip(g,car.id)
   for(let i=0;i<60;i++)dynamics(g,1/60,1,0,true,false,0)
   assert.ok(g.speed===0&&g.tire>60&&g.wear>0&&g.burnout>.85)
   assert.ok(g.wheelSpin[0]===0&&Math.abs(g.wheelSpin[2])>.01)
   for(let i=0;i<60;i++)dynamics(g,1/60,1,0,false,false,0)
   assert.ok(g.burnout===0&&g.speed>1,car.name)
 }
 const scene=new Scene(),fx=contactFX(scene,g)
 equip(g,0)
 for(let i=0;i<60;i++){
   g.time=i/60;dynamics(g,1/60,1,0,true,false,0);fx({level:2,instances:0})
 }
 const a=scene.children[0].instanceMatrix.array
 assert.ok(a.some((value,k)=>k%16===11&&value===1))
})
test('Air trim changes attitude in both directions without altering trajectory',()=>{
 function arc(p,r){
   const g=rig()
   Object.assign(g,{airborne:true,speed:17,vehicleY:12,verticalV:2,roadPitch:0,roadBank:0,airPitch:p,airRoll:r})
   for(let i=0;i<35;i++){
      const z=g.z;g.z-=g.speed/60;travel(g,1/60,g.x,z)
   }
   return g
 }
 const a=arc(-1,1),b=arc(1,-1),c=arc(0,0)
 assert.ok(a.roadPitch<-.09&&b.roadPitch>.09&&a.roadBank>.16&&b.roadBank<-.16)
 for(const g of [a,b])for(const key of ['vehicleY','verticalV','speed','z'])assert.equal(g[key],c[key])
})
test('Steering, boost toggle, wet finish, dirt and side-specific scratches survive a save and repair',()=>{
 let cash=10000
 attachWallet(()=>cash,n=>cash+=n)
 const g=rig()
 g.speed=24;g.slide=1.4;g.dirt=.81
 wallImpact(g,{x:.87,z:57,nx:-1,nz:0})
 assert.ok(g.scuffs[1]>0&&g.scuffs[0]===0)
 Object.assign(g.mods,{boostEnabled:false,steerRate:125,finish:3})
 equip(g,2);g.career=newSlot(JSON.parse(JSON.stringify(g.career)));equip(g,0)
 assert.equal(g.mods.boostEnabled,false);assert.equal(g.mods.finish,3)
 assert.ok(g.scuffs[1]>.1&&g.dirt>.8)
 const other=rig()
 for(const v of [g,other]){
   v.speed=20;v.gear=2;v.turn=.3
   dynamics(v,1/120,1,0,false,true,0)
 }
 assert.ok(g.wheelAngle>other.wheelAngle&&g.driveForce[2]<other.driveForce[2])
 service(g,false)
 assert.equal(g.dirt,0);assert.deepEqual(g.scuffs,[0,0,0,0])
})

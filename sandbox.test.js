import test from 'node:test'
import assert from 'node:assert/strict'
import {createDrive} from './roam-drive.js'
import {roster,equip,shift,dynamics} from './sandbox-physics.js'
import {action,weather,missionMode,teleport,places} from './sandbox.js'
import {shell} from './roam-cars.js'
const noop=()=>{}
test('All 31 garage bodies generate indexed triangles and have bounded acceleration, aero, suspension and thermal state',()=>{
 const {g}=createDrive('racer',{assist:'partial'})
 assert.equal(roster.length,31)
 const spring=g.spring
 for(const car of roster){
   equip(g,car.id)
   const mesh=shell(0,car.shape,car.id)
   assert.ok(mesh.index.count>0)
   assert.ok(mesh.attributes.position.array.every(Number.isFinite))
   mesh.dispose()
   for(let i=0;i<2200;i++){
    const brake=i%560>=455
    g.turn=Math.sin(i*.034)
    dynamics(g,1/60,+!brake,+brake,false,false,i%101===0?10:3)
    assert.ok(g.speed<=94&&g.speed>=-12)
    assert.ok(g.ride>=.023&&g.ride<.32)
    assert.ok(g.disc>=24&&g.disc<=1200)
    assert.ok(g.tire>=24&&g.tire<=165)
    assert.ok(Number.isFinite(g.spin+g.roll+g.pitch+g.slipAngle))
    if(i===394)assert.ok(g.speed>5,car.name)
   }
   assert.equal(g.spring,spring)
 }
})
test('Clutch, gear lockout, rain, hydroplaning and brake power',()=>{
 const {g}=createDrive('racer',{assist:'partial'})
 g.gearbox='Clutch';shift(g,1);assert.equal(g.gear,1)
 g.clutch=true;shift(g,1);assert.equal(g.gear,2)
 g.clutch=false;g.speed=50;g.rain=1
 dynamics(g,1/60,0,1,false,false,3)
 const low=g.grip
 assert.equal(g.surface,'Aquaplane');assert.ok(g.disc>25)
 g.clock='Day'
 for(let i=0;i<480;i++)weather(g,1/60)
 g.speed=50;dynamics(g,1/60,0,0,false,false,3)
 assert.ok(g.grip>low);assert.equal(g.surface,'Asphalt')
})
test('Traffic density soak, mode transitions and driver swaps reuse all slots',()=>{
 const {g,step}=createDrive('pro',{assist:'partial'})
 const pool=g.traffic.slice(),input=new Set()
 missionMode(g,'Cruise')
 for(let j=0;j<140;j++){
   g.density=j%2===0?100:0;teleport(g,j%places.length)
   for(let i=0;i<70;i++)step(1/60,input,noop)
   assert.equal(g.count,j%2===0?60:0)
   assert.equal(g.traffic.length,60)
   for(let i=0;i<60;i++){
     const c=g.traffic[i]
     assert.equal(c,pool[i]);assert.equal(c.alive,!!g.count)
     assert.ok(Number.isFinite(c.x+c.z+c.a+c.v))
   }
 }
 action(g,'KeyF');assert.ok(g.walking)
 action(g,'KeyV');assert.equal(g.driver,1)
 action(g,'KeyF');assert.ok(!g.walking)
 missionMode(g,'Drag');input.add('KeyW')
 for(let i=0;i<1300;i++)step(1/60,input,noop)
 assert.ok(g.score>0&&g.score<20)
 missionMode(g,'Heist');assert.equal(g.phase,0)
})

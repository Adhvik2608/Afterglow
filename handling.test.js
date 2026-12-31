import test from 'node:test'
import assert from 'node:assert/strict'
import {equip,dynamics} from './sandbox-physics.js'
import {resetChassis} from './tire-forces.js'

function car(tune='Street',id=0){
 const g={gearbox:'Auto',tcs:true,absOn:true,stm:true,rain:0,s:0,tune,x:0,z:54,a:0}
 equip(g,id)
 g.speed=g.v=18;g.tire=g.vehicle.tire.target
 return g
}
const sum=arr=>arr.reduce((a,b)=>a+b,0)
const near=(a,b,tol=.0001)=>assert.ok(Math.abs(a-b)<tol,a+' vs '+b)

test('Lateral shear develops over distance, unloads in the air and reuses wheel state on reset',()=>{
 const g=car(),retained=g.carcassSlip
 g.turn=.4
 dynamics(g,1/120,0,0,false,false,0)
 const response=g.ay
 assert.ok(response>0&&Math.abs(retained[0])<Math.abs(g.wheelSlip[0]))
 for(let j=0;j<5;j++)dynamics(g,1/120,0,0,false,false,0)
 assert.ok(g.ay>response*1.4)
 g.airborne=true
 dynamics(g,1/120,1,0,false,false,0)
 for(const k of ['driveForce','treadSpeed','carcassSlip','lateralForce'])assert.ok(g[k].every(n=>n===0))
 g.airborne=false;resetChassis(g)
 assert.equal(g.carcassSlip,retained)
})
test('Limited-slip axles conserve requested force and restrict bias for a lightly loaded wheel',()=>{
 function launch(fraction,tune,id=0){
   const g=car(tune,id)
   g.wheelLoads[2]*=1+fraction;g.wheelLoads[3]*=1-fraction
   dynamics(g,1/120,1,0,false,false,0)
   return g.driveForce
 }
 const even=launch(0),split=launch(.92),drift=launch(.92,'Drift')
 near(even[2],even[3]);near(sum(even),sum(split),.01);near(sum(even),sum(drift),.01)
 assert.ok(split[2]>split[3]&&split[2]<3*split[3])
 assert.ok(drift[2]>split[2]&&drift[2]<5*drift[3])
 const awd=car('Street',26)
 awd.wheelLoads[0]*=.3;awd.wheelLoads[1]*=.3
 dynamics(awd,1/120,1,0,false,false,0)
 const front=(awd.driveForce[0]+awd.driveForce[1])/sum(awd.driveForce)
 assert.ok(front>0&&front<awd.frontDrive)
})
test('A mixed kerb or gravel surface pulls toward the grippy wheels under braking',()=>{
 function brake(x,z=54){
   const g=car()
   g.x=x;g.z=z
   dynamics(g,1/120,0,1,false,false,Math.abs(x))
   return g
 }
 const left=brake(-9.3),right=brake(9.3),gravel=brake(1442.7,-4290)
 near(brake(7).yawRate,0)
 near(left.yawRate,-right.yawRate)
 for(const g of [right,gravel]){
   assert.ok(g.patchGrip[1]<g.patchGrip[0]&&g.yawRate<0)
   assert.ok(Math.abs(g.longForce[1])<Math.abs(g.longForce[0]))
 }
})
test('Throttle controls a sustained drift without the handbrake, followed by a clean countersteered exit',()=>{
 function arc(tune,pedal,hz){
   const g=car(tune)
   let slip=0,spin=0
   for(let i=0;i<3*hz;i++){
     const t=i/hz
     g.turn=t<1.1?.52:t<1.42?-.24:0
     dynamics(g,1/hz,t<1.1?pedal:.18,0,false,false,3)
     slip=Math.max(slip,Math.abs(g.slipAngle))
     spin=Math.max(spin,g.spin)
   }
   assert.ok(Math.abs(g.yawRate)<.02&&Math.abs(g.slipAngle)<.01&&g.speed>15)
   return {slip,spin}
 }
 for(const hz of [30,60,120]){
   const street=arc('Street',1,hz),mid=arc('Drift',.55,hz),high=arc('Drift',1,hz)
   assert.ok(high.spin>mid.spin&&high.slip>mid.slip+.055)
   assert.ok(mid.slip>street.slip&&high.slip<.65)
 }
})

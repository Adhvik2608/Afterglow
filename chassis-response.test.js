import test from 'node:test'
import assert from 'node:assert/strict'
import roster from './vehicles.json' with {type:'json'}
import {resetSuspension,suspension} from './suspension.js'
import {tyreSamples,travel} from './vehicle-contact.js'
import {routeHeight} from './infrastructure.js'
import {createDrive} from './roam-drive.js'
import {missionMode,relocate} from './sandbox.js'

function rig(id=0){
 const g={vehicle:roster[id],frontShare:.55,speed:0,slide:0,ax:0,ay:0,s:0,x:0,z:0,a:0,vehicleY:0,time:0}
 resetSuspension(g)
 return g
}
function close(a,b,tolerance){assert.ok(Math.abs(a-b)<tolerance,a+' vs '+b)}
test('The tire flexes before the chassis rises and a depressed wheel loses load before rebound',()=>{
 const g=rig()
 g.tyres=new Float32Array(4)
 suspension(g,1/60)
 const initial=g.wheelLoads[0],hub=g.hub
 g.tyres[0]=.045
 suspension(g,1/60)
 assert.ok(g.hub[0]>0&&g.hub[0]<g.tyres[0])
 assert.ok(g.wheelLoads[0]>initial&&Math.abs(g.spring[0])<g.hub[0])
 assert.ok(g.roadShock>0)
 g.tyres[0]=-.08
 suspension(g,1/60)
 assert.ok(g.wheelLoads[0]<initial)
 resetSuspension(g)
 assert.equal(g.hub,hub)
 assert.ok(g.hub.every(n=>n===0)&&g.hubRate.every(n=>n===0))
})
test('Motorcycle hubs follow the same narrow tire line at each axle',()=>{
 const g=rig(25)
 g.surfaces={probe:(x,z)=>({floor:x>0?.23:0})}
 tyreSamples(g)
 assert.equal(g.roadBank,0)
 for(let i=0;i<50;i++){g.s+=.3;suspension(g,1/60,0,.02)}
 close(g.wheelLoads[0],g.wheelLoads[1],.01)
 close(g.wheelLoads[2],g.wheelLoads[3],.01)
})
test('Launch edge height and flight time match a ballistic trajectory across frame rates',()=>{
 for(const hz of [30,60,120]){
   const g=rig(),dt=1/hz
   g.x=1415;g.z=-4352.4;g.a=Math.PI/2;g.speed=39
   g.vehicleY=routeHeight(g.x,g.z,2)
   let peak=0
   for(let i=0;i<3*hz&&!g.landingSpeed;i++){
     g.time+=dt;tyreSamples(g);suspension(g,dt)
     const x=g.x
     g.x+=dt*g.speed;travel(g,dt,x,g.z)
     if(g.airborne){
       peak=Math.max(peak,g.vehicleY-g.groundY)
       assert.ok(g.wheelLoads.every(n=>n===0))
     }
   }
   const vz=39*.13,impact=Math.hypot(vz,Math.sqrt(19.62*2.635))
   close(peak,2.635+vz*vz/19.62,.004)
   close(g.airTime,(vz+impact)/9.81,.002)
   close(g.landingSpeed,impact,.01)
   assert.ok(g.landingPulse>.65&&g.landedAt===g.time)
 }
})
test('Uneven landing strikes the low corner first and transfers momentum along the new slope',()=>{
 const g=rig()
 g.surfaces={probe:(x,z)=>({floor:.06*x-.14*z})}
 g.airborne=true;g.airTime=1;g.verticalV=-6;g.vehicleY=.11;g.groundY=0
 g.speed=22;g.roadPitch=-.02;g.roadBank=0
 g.z=-22/60
 travel(g,1/60,0,0)
 assert.equal(g.airborne,false)
 assert.equal(g.landingMask,2)
 assert.ok(g.landingSpeed>8.9&&g.landingSpeed<9.3)
 assert.ok(g.speed<22&&g.slide<0&&g.wheelLoads[1]>0&&g.wheelLoads[2]===0)
 for(let i=0;i<180;i++)suspension(g,1/60)
 assert.ok(g.wheelLoads.every(n=>n>0)&&g.landingPulse<.001)
})
test('A dune crest releases the chassis without a scripted ramp, then lands on the downslope',t=>{
 const {g,step}=createDrive('pro',{assist:'partial'})
 t.after(()=>g.activity.dispose())
 missionMode(g,'Cruise')
 g.density=g.rain=0;g.clock='Day'
 assert.ok(relocate(g,1386,128,0))
 g.speed=g.v=17
 const keys=new Set(['KeyW'])
 let peak=0
 for(let i=0;i<360&&!g.landingSpeed;i++){
   step(1/60,keys,()=>{})
   if(g.airborne)peak=Math.max(peak,g.vehicleY-g.groundY)
 }
 assert.ok(peak>.15&&g.landingSpeed>1&&!g.airborne)
})

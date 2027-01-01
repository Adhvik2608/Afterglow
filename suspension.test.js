import test from 'node:test'
import assert from 'node:assert/strict'
import {BoxGeometry} from 'three'
import roster from './vehicles.json' with {type:'json'}
import {resetSuspension,suspension} from './suspension.js'
import {tyreSamples,travel} from './vehicle-contact.js'
import {buildInfrastructure,routeHeight} from './infrastructure.js'
import {Surfaces} from './surfaces.js'

const dt=1/60
const sum=g=>g.wheelLoads.reduce((n,f)=>n+f,0)
const near=(a,b,tolerance=.02)=>assert.ok(Math.abs(a-b)<tolerance,a+' vs '+b)
function car(vehicle=roster[0]){
 const g={vehicle,frontShare:.55,speed:0,slide:0,ax:0,ay:0,s:0,x:0,z:0,a:0,vehicleY:0,shake:0}
 resetSuspension(g)
 return g
}
function settle(g,down=0){for(let i=0;i<240;i++)suspension(g,dt,down,0)}

test('Static axle weights, downforce, braking and cornering conserve vertical force',()=>{
 const g=car(),m=g.vehicle.mass,weight=m*9.81,loads=g.wheelLoads
 near(sum(g),weight)
 near(loads[0]+loads[1],g.frontShare*weight)
 settle(g,1000)
 near(sum(g),weight+1000)
 assert.ok(g.ride<g.vehicle.ride)
 g.ax=-7;g.ay=5
 settle(g,1000)
 near(sum(g),weight+1000)
 near(loads[0]+loads[1],g.frontShare*(weight+1000)+m*7*g.vehicle.com/g.vehicle.wheelbase)
 near(loads[0]+loads[2],(weight+1000)/2+m*5*g.vehicle.com/g.vehicle.track)
 assert.ok(g.pitch>0&&g.roll>0)
 g.ax=7;g.ay=-5
 settle(g)
 assert.ok(g.pitch<0&&g.roll<0)
 assert.ok(loads[0]<loads[1]&&loads[1]<loads[3])
})

test('A planar grade follows the centre of mass and a diagonal bump excites independent dampers',()=>{
 const g=car()
 g.surfaces={probe(x,z){return {floor:-.14*z+.07*x}}}
 tyreSamples(g)
 near(g.roadPitch,.14,1e-6);near(g.roadBank,.07,1e-6)
 assert.ok(g.tyres.every(v=>Math.abs(v)<1e-6))
 settle(g)
 near(sum(g),g.vehicle.mass*9.81/Math.hypot(1,.14,.07))
 const before=g.wheelLoads.slice()
 g.surfaces={probe(x,z){return {floor:-.14*z+.07*x+(x<0&&z<0?.08:0)}}}
 tyreSamples(g);suspension(g,dt)
 assert.ok(g.wheelLoads[0]>before[0]&&g.wheelTravel[0]>g.wheelTravel[1])
 assert.ok(g.wheelLoads[3]>before[3])
})

test('The launch lip releases the front axle first, then the chassis flies, lands and settles',()=>{
 const g=car()
 g.surfaces=new Surfaces()
 buildInfrastructure(null,g.surfaces)
 g.a=Math.PI/2;g.x=1415;g.z=-4352.4;g.speed=39
 g.vehicleY=routeHeight(g.x,g.z,0)
 let frontOff=false,peak=0,extended=false,compressed=false,rebounded=false,peakForce=0
 for(let i=0;i<235;i++){
   tyreSamples(g)
   suspension(g,dt)
   if(g.unsupported===3){
     frontOff=true
     near(g.roadPitch,.13,.001)
     assert.equal(g.wheelLoads[0]+g.wheelLoads[1],0)
     assert.ok(g.wheelLoads[2]>0)
   }
   const x=g.x
   g.x+=dt*g.speed
   assert.equal(travel(g,dt,x,g.z),false)
   if(g.airborne){
     peak=Math.max(peak,g.vehicleY-g.groundY)
     assert.equal(sum(g),0)
     extended||=g.wheelTravel.every(v=>v<-.06)
   }else if(g.landingSpeed){
     compressed||=g.wheelTravel.every(v=>v>.04)
     rebounded||=compressed&&g.wheelTravel.every(v=>v<-.002)
     peakForce=Math.max(sum(g),peakForce)
   }
 }
 assert.ok(frontOff&&extended&&compressed&&rebounded)
 near(peak,2.635+(g.speed*.13)**2/19.62,.07)
 near(g.landingSpeed,Math.sqrt((g.speed*.13)**2+19.62*2.635),.1)
 assert.ok(peakForce>2*g.vehicle.mass*9.81)
 near(g.ride,g.vehicle.ride,.001)
 near(sum(g),g.vehicle.mass*9.81,8)
})

test('The full roster tolerates hard kerbs, rough surfaces and reset without reallocating wheels',()=>{
 for(const vehicle of roster){
   const g=car(vehicle),loads=g.wheelLoads,travel=g.wheelTravel
   g.tune='Track';g.mods={suspension:145};g.tyres=new Float32Array(4)
   for(let i=0;i<440;i++){
      g.ax=13*Math.sin(.07*i);g.ay=16*Math.cos(.103*i)
      g.s=i*.83;g.tyres[i%4]=.09*Math.sin(i*.19)
      suspension(g,1/30,vehicle.downforce[2],.027)
      assert.ok(loads.every(f=>Number.isFinite(f)&&f>=0))
      assert.ok(travel.every(s=>s>=-.111&&s<=vehicle.ride-.0239))
      assert.ok(g.ride>=.023&&g.ride<.32)
   }
   resetSuspension(g)
   assert.equal(g.wheelLoads,loads);assert.equal(g.wheelTravel,travel)
   assert.ok(travel.every(v=>v===0)&&g.velocity.every(v=>v===0))
   near(sum(g),vehicle.mass*9.81)
 }
})

test('Head-on bumper sweeps average contacts and an oblique scrape keeps tangential travel',()=>{
 const g=car()
 g.surfaces=new Surfaces()
 g.surfaces.addCore(new BoxGeometry(12,4,.1).translate(0,1,-3.05))
 g.z=-2
 assert.equal(travel(g,dt,0,0),true)
 const impact=g.bumperHit
 near(impact.x,0);near(impact.z,-3);near(impact.nz,1)
 near(g.z,-3+2.32*(.85+2.71*.048))
 g.x=1;g.z=-2
 assert.equal(travel(g,dt,0,0),true)
 assert.equal(g.bumperHit,impact)
 near(g.z,-3+2.32*(.85+2.71*.048));near(g.x,1)
})

test('A hard single-wheel kerb cannot leave a permanent diagonal load or steering bias',()=>{
 const g=car()
 g.tyres=new Float32Array([.13,0,0,0])
 g.ay=12;g.ax=-9
 for(let i=0;i<24;i++)suspension(g,dt)
 g.tyres.fill(0);g.ay=g.ax=0
 settle(g)
 near(g.wheelLoads[0],g.wheelLoads[1])
 near(g.wheelLoads[2],g.wheelLoads[3])
 near(g.ride,g.vehicle.ride,.0001)
})

test('Palm trunks cannot pass between bumper tracks and cars can steer past their true width',()=>{
 const g=car()
 g.surfaces=new Surfaces();g.a=Math.PI
 const x=3*132+34,z=132+16
 for(const offset of [0,-.4,.4]){
   g.x=x+offset;g.z=z-.4
   assert.equal(travel(g,dt,g.x,z-3.4),true)
   near(g.bumperHit.z,z-.135,.002)
   near(g.bumperHit.x,x,.002)
   near(g.z,z-2.32*(.85+2.71*.048)-.135,.002)
   const last=g.z
   g.z-=.3
   assert.equal(travel(g,dt,g.x,last),false)
 }
 g.x=x-1.2;g.z=z-.4
 assert.equal(travel(g,dt,g.x,z-3.4),false)
})

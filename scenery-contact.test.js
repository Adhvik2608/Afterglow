import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Scene,PlaneGeometry} from 'three'
import {Surfaces} from './surfaces.js'
import {sweepProps,brushStep,wheelStep} from './scenery-contact.js'
import {wallImpact} from './impacts.js'
import {riverPlanting,shrubs} from './river-planting.js'
import {riverStops} from './river-plan.js'
import {contactFX} from './street-contact-fx.js'
import {buildInfrastructure} from './infrastructure.js'
import {workzone} from './workzone-contact.js'
import {createDrive} from './roam-drive.js'
import {travel} from './vehicle-contact.js'
import {missionMode,relocate} from './sandbox.js'
import {cutways} from './cutways.js'
const close=(a,b,e=.0001)=>assert.ok(Math.abs(a-b)<e,a+' vs '+b)
function car(mass=1450){
 return {x:0,z:0,a:0,speed:24,slide:0,yawRate:0,v:24,vehicleY:0,vehicle:{mass,track:1.57,wheelbase:2.6},inertia:mass*1.4,damage:0,velocity:new Float32Array(4),time:0,hit:0,events:[]}
}
function energy(g){return (g.vehicle.mass*(g.speed*g.speed+g.slide*g.slide)+g.inertia*g.yawRate*g.yawRate)*.5}
const shrub={x:0,y:0,z:0,h:1.4,r:1.25,type:'brush'}
test('Ploughing through a hedge slows the car without trapping or damaging it. Edge hits pull to the correct side',()=>{
 const run=(x,m,hz)=>{
   const g=car(m)
   for(let i=0;i<hz*.5;i++){
     const e=energy(g)
     brushStep(g,[{...shrub,x}],0,6-24*(i+.5)/hz,0,0,1,1.94,.87,1/hz)
     assert.ok(energy(g)<=e+.001)
   }
   assert.ok(!g.hit&&!g.damage&&g.speed>0)
   return g
 }
 const full=run(0,1450,60),partial=run(1.33,1450,60)
 assert.ok(full.speed<partial.speed&&partial.speed<24&&partial.yawRate>0)
 assert.ok(full.speed<run(0,2400,60).speed)
 close(full.speed,run(0,1450,120).speed,.08)
 close(full.speed,run(0,1450,30).speed,.15)
 close(run(-1.33,1450,60).yawRate,-partial.yawRate)
 assert.equal(run(3,1450,60).foliage,undefined)
})
test('Rounded bumper catches tiny posts between tracks at 36 headings, backward and sideways',()=>{
 for(let i=0;i<36;i++)for(const [f,r] of [[4,.38],[-4,.38],[.7,4],[-.4,-4]]){
   const a=i*Math.PI/18,s=Math.sin(a),c=Math.cos(a),p={x:s*f+c*r,z:s*r-c*f,y:0,h:2,r:.076,type:'metal'},out={}
   const df=Math.abs(f)>3?Math.sign(f)*6:0,dr=Math.abs(r)>3?Math.sign(r)*6:0
   const strike=(y,v)=>sweepProps(out,[p],0,0,y,v*(s*df+c*dr),v*(s*dr-c*df),s,c,1.94,.87)
   assert.ok(strike(0,1));close(out.t,(4-.076-(df?1.94:.87))/6)
   assert.ok(!strike(0,-1)&&!strike(3,1))
 }
})
test('Side sweep catches a short wall while drifting and lets the car pull free',()=>{
 const g=car();g.surfaces=new Surfaces();g.surfaces.addCore(new PlaneGeometry(.6,3),1.6,0,Math.PI/2)
 g.x=1.1;g.speed=0;g.slide=24
 assert.ok(travel(g,.05,0,0))
 close(g.x,1.6-(1.57*.5+.172),.003);wallImpact(g,g.bumperHit);assert.ok(g.slide<0)
 const x=g.x;g.x-=.2;assert.equal(travel(g,.02,x,0),false)
})
test('Wood, metal and concrete use distinct restitution and transmit a corner kick',()=>{
 const speed=[]
 for(const material of ['metal','stone','wood']){
   const g=car()
   wallImpact(g,{x:0,z:-1.94,nx:0,nz:1,material})
   speed.push(-g.speed);assert.equal(g.impact.material,material)
   assert.ok(g.velocity[0]>g.velocity[3])
   if(material==='wood')assert.ok(!g.spark)
 }
 assert.ok(speed[0]>speed[1]&&speed[1]>speed[2])
})
test('A curb kicks the loaded wheel. Small seams do not act like curbs',()=>{
 const g=car();g.hubRate=new Float32Array(4)
 wheelStep(g,2,.025,1/60);assert.equal(g.speed,24)
 wheelStep(g,0,.15,1/60)
 assert.ok(g.hubRate[0]>0&&g.speed<24&&g.yawRate<0)
 assert.deepEqual([...g.hubRate.slice(1)],[0,0,0])
})
test('Gantry Works cones move without tearing the static collision mesh, then reset away from the car',()=>{
 const scene=new Scene(),g=car()
 g.surfaces=new Surfaces();buildInfrastructure(scene,g.surfaces)
 const pool=g.surfaces.cones,p=pool.items[0]
 assert.equal(pool.items.length,19)
 g.x=p.x;g.z=p.z+1.95
 workzone(g,1/60);const speed=g.speed
 assert.ok(speed>23&&speed<24&&p.moving)
 assert.ok(p.v<0&&p.y>0)
 for(let i=0;i<85;i++)workzone(g,1/60)
 assert.equal(g.speed,speed)
 g.x+=100;workzone(g,1/60)
 assert.ok(!p.moving)
 assert.deepEqual(pool.vertex.array.slice(0,pool.base.length),pool.base)
})
test('Actual Aurora Reach shrubs bend and slow while a direct palm strike stops and damages the car',t=>{
 const {g,step}=createDrive('pro',{assist:'partial'})
 t.after(()=>g.activity.dispose())
 missionMode(g,'Cruise');g.density=g.rain=0;g.clock='Day'
 const p=riverStops[0],b=riverPlanting(p.x,p.z,264)[0]
 const a=b.a+Math.PI/2
 for(const n of [3,0]){
   const x=b.x+Math.sin(b.a)*n,z=b.z-Math.cos(b.a)*n
   relocate(g,x-Math.sin(a)*7,z+Math.cos(a)*7,a,false,true)
   g.speed=g.v=15
   for(let i=0;i<52&&!g.hit;i++)step(1/60,new Set(),()=>{})
   assert.ok(g.foliage&&g.speed<14)
   if(n)assert.ok(!g.hit&&!g.damage&&g.speed>7)
   else assert.ok(g.hit&&g.impact.material==='wood'&&g.speed<0&&g.damage>0)
 }
})
test('All seven stops have matching foliage footprints. Park bypasses omit hidden brush',()=>{
 const s=new Surfaces()
 for(const stop of riverStops){
   const p=riverPlanting(stop.x,stop.z,264)[0];assert.ok(p)
   shrubs(p,6,(x,z)=>assert.ok(s.roadside(x,z).brush.some(p=>Math.hypot(p.x-x,p.z-z)<.01)))
 }
 for(const lane of cutways())for(const a of lane.points){
   for(const b of s.roadside(a.x,a.z).brush)assert.ok(Math.hypot(a.x-b.x,a.z-b.z)>b.r+.88)
 }
})
test('Leaf fragments recycle the existing instanced particle ring',()=>{
 const g=car(),scene=new Scene(),q={level:2},fx=contactFX(scene,g)
 const array=scene.children[0].instanceMatrix.array
 for(let i=0;i<180;i++){
   g.time+=1/60;brushStep(g,[shrub],0,0,0,0,1,1.94,.87,1/60);fx(q)
 }
 assert.ok(array.some((v,i)=>i%16===11&&v===4))
 assert.equal(scene.children.length,1);assert.equal(scene.children[0].instanceMatrix.array,array)
})


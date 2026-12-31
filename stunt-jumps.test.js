import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Scene} from 'three'
import {Surfaces} from './surfaces.js'
import {buildInfrastructure,jumpZone,routeHeight} from './infrastructure.js'
import {tyreSamples,travel} from './vehicle-contact.js'
import {resetSuspension,suspension,touchdown} from './suspension.js'
import {contactFX} from './street-contact-fx.js'
import roster from './vehicles.json' with {type:'json'}
const surfaces=new Surfaces()
buildInfrastructure(null,surfaces)
const starts=[1410,1674,1938],z=-4352.4
function car(x,speed=38,id=0){
 const g={x,z,a:Math.PI/2,vehicle:roster[id],time:1,vehicleY:0,groundY:0,ax:0,ay:0,slide:0,
   speed,v:speed,frontShare:.55,shake:0,spark:0,surfaces}
 resetSuspension(g)
 return g
}
function frame(g,dt){
 g.time+=dt
 tyreSamples(g);suspension(g,dt)
 const from=g.x
 g.x+=g.speed*dt
 assert.equal(travel(g,dt,from,g.z),false)
}
test('Aprons match street height and tangent, without a lip or a kink at the planar grade',()=>{
 for(const x of starts){
   const r=jumpZone(x,z),y=t=>routeHeight(t,z,6)
   assert.equal(jumpZone(x,z+3.01),null)
   assert.equal(jumpZone(r.foot-.001,z),null)
   assert.ok(y(r.foot)<1e-8)
   assert.ok((y(r.foot+.01)-y(r.foot))/.01<.001)
   assert.ok(Math.abs((y(r.knee+.01)-y(r.knee-.01))/.02-r.slope)<.001)
   assert.ok(Math.abs(y(r.end)-r.height)<1e-8)
   assert.equal(jumpZone(r.end+.001,z),null)
 }
})
test('All three physical launch volumes release cleanly at high speed and clear the cinematic on touchdown',()=>{
 for(const start of starts)for(const hz of [30,60,120])for(const id of [0,20,25,30]){
   const g=car(start-5,65,id)
   for(let i=0;i<hz&&!g.airborne;i++)frame(g,1/hz)
   assert.ok(g.airborne&&g.cinematicJump)
   assert.equal(g.jumpIndex,starts.indexOf(start)+1)
   assert.ok(g.verticalV>7&&g.airTime<=1/hz)
   for(let i=0;i<5*hz&&g.airborne;i++)frame(g,1/hz)
   assert.ok(!g.airborne&&!g.cinematicJump&&g.landingSpeed>7)
   assert.equal(g.jumpIndex,0)
 }
 const slow=car(1406,11)
 for(let i=0;i<180&&!slow.airborne;i++)frame(slow,1/60)
 assert.ok(slow.airborne&&!slow.cinematicJump)
 const bypass=car(1406,48);bypass.z+=4.5
 for(let i=0;i<45;i++){frame(bypass,1/60);assert.ok(!bypass.airborne&&!bypass.cinematicJump)}
})
test('Rebound respects spring energy, mass and the side that stayed loaded at takeoff',()=>{
 function release(mass,stroke){
   const g=car(1429.9,39)
   g.vehicle={...g.vehicle,mass}
   g.vehicleY=routeHeight(g.x,z,4)
   g.wheelTravel[2]=stroke
   g.x+=39/60
   assert.equal(travel(g,1/60,1429.9,z),false)
   return g
 }
 const free=release(1385,0),loaded=release(1385,.078),heavy=release(2385,.078)
 assert.ok(loaded.verticalV>heavy.verticalV&&heavy.verticalV>free.verticalV)
 const dv=loaded.verticalV-free.verticalV
 assert.ok(1385*dv*dv<=loaded.vehicle.spring*.078**2)
 assert.ok(loaded.airRollRate<heavy.airRollRate&&heavy.airRollRate<0)
 assert.ok(loaded.airPitchRate<free.airPitchRate)
 resetSuspension(loaded)
 assert.equal(loaded.cinematicJump,false)
})
test('Released air controls settle gently with no change to the trajectory',()=>{
 function arc(control){
   const g=car(1934,61)
   for(let i=0;i<90&&!g.airborne;i++)frame(g,1/60)
   assert.ok(g.airborne)
   g.airPitch=control;g.airRoll=-control
   for(let i=0;i<51;i++)frame(g,1/60)
   const pitch=g.roadPitch,roll=g.roadBank
   g.airPitch=g.airRoll=0
   for(let i=0;i<66;i++)frame(g,1/60)
   return {g,pitch,roll}
 }
 const a=arc(1),b=arc(-1),none=arc(0)
 assert.ok(a.pitch-none.pitch>.18&&none.pitch-b.pitch>.18&&a.roll<-.22&&b.roll>.22)
 for(const {g} of [a,b]){
   assert.ok(g.airborne&&Math.abs(g.roadPitch)<.07&&Math.abs(g.roadBank)<.09)
   for(const key of ['x','z','speed','vehicleY','verticalV'])assert.equal(g[key],none.g[key])
 }
})
test('Hard landings exhaust real travel once, ignite the shared spark ring and restore tire contact',()=>{
 const scene=new Scene(),g=car(1480),update=contactFX(scene,g),q={level:2,instances:0}
 update(q)
 touchdown(g,10)
 const initial=g.contactGrip[0]
 assert.ok(initial<.91&&g.shake>.5)
 for(let i=0;i<6;i++){g.time+=1/60;suspension(g,1/60);update(q)}
 assert.ok(g.spark>0&&g.bottomMask&&g.bottomSpeed>1.1&&g.contactGrip[0]>initial)
 const a=scene.children[0].instanceMatrix
 assert.ok(a.array.some((v,i)=>i%16===11&&v===2))
 const version=a.version
 update(q);assert.equal(version,a.version)
 for(let i=0;i<120;i++){g.time+=1/60;suspension(g,1/60)}
 assert.ok(g.contactGrip.every(v=>v===1))
 for(const loose of [true,false]){
   const other=car(1480)
   other.wetness=1;other.loose=loose
   touchdown(other,loose?10:1.1)
   if(loose)assert.ok(other.contactGrip[0]<initial)
   for(let i=0;i<25;i++){other.time+=1/60;suspension(other,1/60)}
   assert.equal(other.spark,0)
 }
})

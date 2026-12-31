import test from 'node:test'
import assert from 'node:assert/strict'
import {createDrive} from './roam-drive.js'
import {buildCity} from './roam-city.js'
import {routeStops,buildInfrastructure} from './infrastructure.js'
import {missionMode,relocate,action} from './sandbox.js'
import {roadHeight} from './elevation.js'
import {footCamera} from './foot-camera.js'
import {PerspectiveCamera} from 'three'

function prepare(t,index){
 const {g,step}=createDrive('pro',{assist:'partial'})
 buildCity(null,g.surfaces);buildInfrastructure(null,g.surfaces)
 g.density=0;missionMode(g,'Cruise')
 const [,x,z,a]=routeStops[index]
 assert.ok(relocate(g,x,z,a))
 const gas=new Set(['KeyW']),rest=new Set(),noop=()=>{}
 t.after(()=>g.activity.dispose())
 return {g,go:()=>step(1/60,gas,noop),wait:()=>step(1/60,rest,noop)}
}
test('Expressway, vehicle exit, boarding and ground-level tunnel have independent support',t=>{
 const {g,go,wait}=prepare(t,0)
 for(let i=0;i<1200&&g.x<1700;i++)go()
 assert.ok(g.x>=1700);assert.equal(g.vehicleY,8)
 g.speed=g.v=0
 action(g,'KeyF')
 for(let i=0;i<35;i++)wait()
 assert.ok(g.walking&&Math.abs(g.character.floorY-8)<.06)
 action(g,'KeyF')
 for(let i=0;i<35;i++)wait()
 assert.ok(!g.walking&&g.vehicleY===8)
 for(let i=0;i<900&&g.x<2090;i++)go()
 assert.ok(g.x>=2090&&Math.abs(g.vehicleY)<.05)
 const [,x,z,a]=routeStops[1]
 relocate(g,x,z,a)
 for(let i=0;i<880&&g.z>-4200;i++){
   go()
   assert.ok(Math.abs(g.vehicleY)<.05&&!g.airborne)
 }
 assert.ok(g.z<=-4200)
})
test('A stock car clears all three jumps and settles on the ground between launches',t=>{
 const {g,go}=prepare(t,4)
 let airborne=false,peaks=[],landings=0
 for(let i=0;i<1500&&g.x<2120;i++){
   go()
   if(g.airborne){
     if(!airborne)peaks.push(0)
     peaks[peaks.length-1]=Math.max(peaks.at(-1),g.vehicleY-g.groundY)
   }else if(airborne)landings++
   airborne=g.airborne
   assert.ok(g.vehicleY>=g.groundY-.001&&g.hit===0)
 }
 assert.equal(landings,3)
 assert.ok(g.x>=2120&&peaks[0]>3&&peaks[1]>peaks[0]&&peaks[2]>peaks[1])
})
test('A detour remains open alongside the works, and four wheels respond to the graded street beyond',t=>{
 const {g,go}=prepare(t,3)
 let peak=0,travel=0,gravel=false
 for(let i=0;i<1200&&g.z>-4810;i++){
   go()
   gravel||=g.surface==="Gravel"
   peak=Math.max(peak,Math.abs(g.vehicleY))
   travel=Math.max(travel,...Array.from(g.tyres,Math.abs))
   if(g.z< -4520)assert.ok(Math.abs(g.vehicleY-roadHeight(g.x,g.z))<.01)
 }
 assert.ok(gravel&&g.z<=-4810&&peak>.4&&travel>.001)
})
test('Outdoor camera modes converge and the collision probe retracts the arm at a facade',t=>{
 const {g}=prepare(t,0),camera=new PerspectiveCamera()
 const p=g.character
 p.yaw=0;p.pitch=.12;p.crouch=p.height=0
 const update=(x,z)=>footCamera(camera,g,x,z,0,1/60,1.7)
 for(const [id,arm] of [5.5,Math.hypot(2.54,.55),8.6,0].entries()){
    p.pov=id
    for(let i=0;i<100;i++)update(0,0)
    assert.ok(Math.abs(p.arm-arm)<.002)
    assert.ok(Number.isFinite(camera.position.y+camera.fov))
 }
 p.pov=0;p.yaw=-Math.PI/2
 for(let i=0;i<120;i++)update(10,66)
 assert.ok(p.arm<3)
})

test('Offshore convoy rendezvous preserves the host island and lets the driver leave and board',async t=>{
 const {travelToRally}=await import('./net-rally.js')
 const {g,wait}=prepare(t,0)
 const rally={x:8806,z:-90,a:0,active:true,seen:100}
 assert.ok(travelToRally(g,rally,3,300))
 assert.ok(Math.hypot(g.x-rally.x,g.z-rally.z)<10&&g.vehicleY>0)
 action(g,'KeyF')
 for(let i=0;i<40;i++)wait()
 assert.ok(g.walking&&Number.isFinite(g.character.floorY))
 action(g,'KeyF')
 assert.ok(!g.walking)
})

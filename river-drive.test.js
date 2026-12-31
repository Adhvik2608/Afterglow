import test from 'node:test'
import assert from 'node:assert/strict'
import {createDrive} from './roam-drive.js'
import {relocate,missionMode} from './sandbox.js'
import {riverStops,riverSample,riverRoads,nearRiverRoad} from './river-plan.js'
import {heightAt} from './terrain.js'
import {crime} from './city-pursuit.js'
import {vehicleImpact,moveContact} from './impacts.js'
import {PeerPool} from './net-state.js'
import {shareCity} from './shared-city.js'
import {packStreet} from './street-snapshot.js'

const empty=new Set(),gas=new Set(['KeyW'])
function drive(t){
 const {g,step}=createDrive('pro',{assist:'partial'})
 t.after(()=>{g.shared?.dispose();g.activity.dispose()})
 missionMode(g,'Cruise')
 g.rain=0;g.clock='Day'
 function at(p){assert.ok(relocate(g,p.x,p.z,p.a,true,true))}
 function tick(n=1,keys=empty){
   for(let i=0;i<n;i++)step(1/60,keys,()=>{})
 }
 return {g,at,tick}
}
test('The driving loop populates all river stops, moves local traffic and uses asphalt traction',t=>{
 const {g,at,tick}=drive(t)
 for(const p of riverStops){
   at(p)
   assert.ok(g.count>0&&g.walkers>0)
   const c=g.traffic[0],p0=g.crowd[0]
   const {x,z}=c,phase=p0.phase
   tick(60,gas)
   assert.equal(g.surface,'Asphalt',p.name)
   assert.ok(g.speed>5&&Math.abs(g.vehicleY-heightAt(g.x,g.z))<.15,p.name)
   assert.ok(g.traffic.slice(0,g.count).every(v=>v.x>6600&&v.alive))
   assert.ok(Number.isFinite(p0.floor)&&p0.phase>phase)
   assert.ok(Math.hypot(c.x-x,c.z-z)>1)
 }
})
test('Each patch uses the local road edge on curves and a submerged car gets water drag beneath the viaduct',t=>{
 const {g,at,tick}=drive(t),road=riverRoads()[11]
 g.density=0
 at(riverSample(road,307,road.width/2+.3));tick()
 assert.ok(g.patchGrip[0]>g.patchGrip[1]&&g.patchGrip[2]>g.patchGrip[3])
 at(riverSample(road,307,road.width/2+5));tick()
 assert.equal(g.surface,'Shore')
 const p=riverStops[0],deck=nearRiverRoad(p.x,p.z)
 at(riverSample(road,deck.s+226))
 assert.ok(g.vehicleY>6)
 g.vehicleY=g.groundY=-.9;tick()
 assert.equal(g.groundType,'Shore')
 assert.equal(g.surface,'Water')
})
test('Grid, river and open coast hand off without stale actors, wrong heights or grid snaps',t=>{
 const {g,at,tick}=drive(t)
 g.density=32;at({x:6609,z:riverRoads()[11].points[0].z+3.3,a:Math.PI/2})
 g.speed=g.v=12;tick(44,gas)
 assert.ok(g.x>6612&&g.surface==='Asphalt')
 assert.ok(g.traffic.slice(0,g.count).every(c=>c.x>6600))
 at({x:-7400,z:200,a:0});tick()
 assert.equal(g.count+g.walkers,0)
 assert.ok(g.crowd.every(p=>!p.active&&p.floor===undefined))
 at(riverStops[3]);tick()
 assert.ok(g.crowd[0].active&&Number.isFinite(g.crowd[0].floor))
 assert.ok(relocate(g,3.6,87));tick()
 assert.ok(g.count>0&&g.walkers>0&&g.crowd.every(p=>p.floor===undefined))
 assert.ok(g.traffic.slice(0,g.count).every(c=>Math.abs(c.x)<300))
})
test('Guest playback owns route slots, while local impacts and authority recovery work on river roads',t=>{
 const host=drive(t),{g,at,tick}=drive(t)
 host.g.density=42;host.at(riverStops[0]);host.tick(6);at(riverStops[0])
 const s=g.shared=shareCity(g,1,new PeerPool()),now=performance.now()
 const message={v:1,self:1,owner:0,stamp:2000,time:15030,age:10,clock:3,density:42,events:[],shops:[],street:packStreet(host.g)}
 s.receive(message,now,40);s.step(.016)
 const c=g.traffic[0],p=g.crowd[0]
 const positions=[c.x,c.z,p.x,p.z]
 tick(10)
 assert.ok(s.following&&g.count===host.g.count&&g.walkers===host.g.walkers)
 assert.deepEqual([c.x,c.z,p.x,p.z],positions)
 g.a=c.a;g.x=c.x-3.6*Math.sin(c.a);g.z=c.z+3.6*Math.cos(c.a)
 g.vehicleY=g.groundY=heightAt(g.x,g.z);g.speed=g.v=39;tick()
 assert.equal(s.lastCrash?.id,0)
 assert.ok(g.impact?.deltaV>5&&c.x>7000&&g.x>7000)
 s.receive({...message,owner:1,street:null},now+200,40)
 tick()
 const x=c.x,z=c.z
 tick(12)
 assert.ok(!s.following&&Math.hypot(x-c.x,z-c.z)>.1)
 assert.ok(s.pack().street.cars.length>0&&Number.isFinite(g.crowd[0].floor))
})
test('River patrols spawn along the local road and chase without returning to the grid',t=>{
 const {g,at,tick}=drive(t)
 g.density=0;at(riverStops[0])
 g.heat=true;g.patrol.cool=0;crime(g,'TEST',1.3)
 tick(60)
 const c=g.cops[0]
 assert.ok(g.place>0&&c.alive&&g.closest<50)
 assert.ok(c.x>7000&&c.v>4&&nearRiverRoad(c.x,c.z).edge<0)
})
test('Civilian shunts and secondary lateral skids preserve world coordinates',()=>{
 const a={x:8154,z:2.9,a:0,v:22},b={x:8154,z:0,a:0,v:0}
 const world={x:8100,z:100,time:1}
 assert.ok(vehicleImpact(a,b,world)>5)
 assert.equal(world.incident.kind,'traffic')
 assert.ok(a.x===8154&&b.x===8154)
 b.slide=-2;moveContact(b,.1)
 assert.ok(b.x>8153&&b.x<8154)
})

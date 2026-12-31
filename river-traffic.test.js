import test from 'node:test'
import assert from 'node:assert/strict'
import {createDrive} from './roam-drive.js'
import {riverStops,nearRiverRoad,riverFloor,riverJunctions,riverSample,riverRoads} from './river-plan.js'
import {streetPlayback,packStreet} from './street-snapshot.js'
import {resetRiverTraffic,updateRiverTraffic} from './river-traffic.js'

function driver(t){
 const {g}=createDrive('pro',{assist:'partial'})
 t.after(()=>g.activity.dispose())
 g.qualityLevel=2;g.rain=0;g.density=100;g.mode='Cruise'
 return g
}
function locate(g,p){
 resetRiverTraffic(g)
 g.x=p.x;g.z=p.z;g.a=p.a;g.vehicleY=p.y
}
function tick(g,n=1){
 for(let i=0;i<n;i++){
   g.frame++;g.time+=1/60
   updateRiverTraffic(g,1/60)
 }
}
test('Every river stop has two-way traffic and walking residents on the sampled routes',t=>{
 const g=driver(t),cars=g.traffic.slice(),people=g.crowd.slice()
 for(const stop of riverStops){
   locate(g,stop);tick(g,45)
   assert.equal(g.count,60);assert.equal(g.walkers,48)
   let forward=0,back=0,near=0
   for(const [i,c] of g.traffic.entries()){
     assert.equal(c,cars[i])
     assert.ok(Number.isFinite(c.x+c.z+c.a+c.v+c.steering+c.odometer))
     assert.ok(nearRiverRoad(c.x,c.z).edge<=0)
     assert.ok(Math.max(Math.abs(c.x),Math.abs(c.z))<9995)
     if(Math.hypot(c.x-g.x,c.z-g.z)>172||c.v<1)continue
     if(Math.cos(g.a-c.a)>.48)forward++
     if(Math.cos(g.a-c.a)<-.48)back++
   }
   for(const [i,p] of g.crowd.entries()){
     assert.equal(p,people[i])
     assert.ok(Number.isFinite(p.x+p.z+p.angle+p.floor+p.speed))
     assert.ok(nearRiverRoad(p.x,p.z).edge<2.2)
     if(Math.hypot(p.x-g.x,p.z-g.z)<90&&p.speed>.3)near++
   }
   assert.ok(forward&&back&&near,stop.name+' '+[forward,back,near])
 }
 resetRiverTraffic(g)
 assert.ok(g.crowd.every(p=>p.floor===undefined))
})
test('Drivers queue for red, pedestrians wait at the curb, both proceed on release',t=>{
 const g=driver(t)
 locate(g,riverStops[0])
 const cars=new Set(),peds=new Set()
 let released=false,cross=false
 for(let n=0;n<60*34;n++){
   tick(g)
   if(n%10)continue
   for(const c of g.traffic){
     if(c.redWait&&c.v<.7)cars.add(c)
     if(cars.has(c)&&!c.redWait&&c.v>2.5)released=true
     for(let j=0;j<c.id;j++){
       const b=g.traffic[j]
       assert.ok(Math.hypot(c.x-b.x,c.z-b.z)>3.95,'overlapping traffic '+[n,c.id,j])
     }
   }
   for(const p of g.crowd){
     if(p.wait&&p.speed<.1)peds.add(p)
     if(peds.has(p)&&p.cross&&p.speed>1)cross=true
   }
 }
 assert.ok(released&&cross)
})
test('Population follows shared density, CPU budgets and multiplayer street snapshots',t=>{
 const g=driver(t),guest=driver(t)
 locate(g,riverStops[0]);locate(guest,riverStops[0])
 g.density=0;g.shared={time:10,density:100}
 g.cpuPressure=3;tick(g,5)
 assert.deepEqual([g.count,g.walkers],[18,10])
 const stream=streetPlayback(guest)
 assert.ok(stream.receive(packStreet(g),1000,1000))
 stream.step(1/60)
 assert.equal(guest.count,18);assert.equal(guest.walkers,10)
 for(let i=0;i<g.walkers;i++){
   const a=guest.crowd[i],b=g.crowd[i]
   assert.ok(Math.hypot(a.x-b.x,a.z-b.z)<.04)
   assert.ok(Number.isFinite(riverFloor(a.x,a.z,0)))
 }
 g.shared=null;tick(g)
 assert.equal(g.count+g.walkers,0)
 assert.ok(g.crowd.every(p=>!p.active)&&g.traffic.every(c=>!c.alive))
})
test('A stopped bumper leaves room for walkers at the diagonal westbound crossing',t=>{
 const g=driver(t)
 const j=riverJunctions().find(p=>p.road===0&&p.cross===11)
 const p=riverSample(riverRoads()[j.cross],j.t+65,-3.3)
 p.a+=Math.PI
 locate(g,p)
 let crossing=0
 for(let i=0;i<60*30;i++){
   tick(g)
   for(const p of g.crowd){
     if(!p.cross)continue
     crossing++
     for(const c of g.traffic){
       const x=p.x-c.x,z=p.z-c.z
       if(Math.abs(x)>3||Math.abs(z)>3)continue
       const s=Math.sin(c.a),h=Math.cos(c.a)
       assert.ok(Math.abs(x*s-z*h)>=2.2||Math.abs(x*h+z*s)>=1.1)
     }
   }
 }
 assert.ok(crossing>60)
})

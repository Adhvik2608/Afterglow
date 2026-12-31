import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {visitAt,doorActivity,visitSlots} from './visits.js'
import {streetRoster,streetCapacity,streetPose} from './street-visits.js'
import {createDrive} from './roam-drive.js'
import {pedestrians} from './traffic-people.js'
import {cityRegistry} from './city-places.js'

const cafe={id:5050,kind:1,x:10.25,z:66,floor:.16,a:Math.PI/2,depth:1.35}
test('Each visitor crosses one open door, stays inside and returns with the same appearance',()=>{
 for(const angle of [0,Math.PI/2,Math.PI,-Math.PI/2]){
   const door={...cafe,x:66,z:66,a:angle}
   for(let slot=0;slot<visitSlots;slot++){
     const seen=new Set(),actor=visitAt(door,0,slot)
     let prior=false,queue=false
     for(let frame=0;frame<63*30;frame++){
       const clock=frame/30
       const p=streetPose(door,[door],clock,slot)
       const v=visitAt(door,clock,slot)
       seen.add(v.stage)
       assert.equal(v.inside,!p)
       if(!p){prior=false;continue}
       for(const k of ['jacket','hat','actorId','style','skin','hair'])assert.equal(p[k],actor[k])
       if(p.door>.78)assert.equal(doorActivity(door,clock),1)
       if(p.queue)queue=true
       if(prior)assert.ok(Math.hypot(p.x-prior.x,p.z-prior.z)<.11)
       const f=(p.x-door.x)*Math.sin(angle)-(p.z-door.z)*Math.cos(angle)
       assert.ok(f<=door.depth+1e-6)
       if(p.door>.99)assert.ok(Math.abs(f-door.depth)<.035)
       prior=p
     }
     assert.equal(seen.size,6)
     if(slot===1)assert.ok(queue)
   }
 }
})
test('A wall or a shoreline shortens a trip without disabling the entrance',()=>{
 let probes=0
 const world={probe(x,z,y,dx,dz){
   probes++
   return {floor:.16,above:Infinity,wall:z+dz>=70?4:-Infinity,water:z+dz<=61}
 }}
 const g={walkers:0,crowd:[],x:6,z:66,cityPlaces:[cafe],cityTime:0,surfaces:world}
 let n=0
 for(let i=0;i<900;i++){
   g.cityTime=i*.1
   const {crowd,walkers}=streetRoster(g)
   for(let j=0;j<walkers;j++){
     const p=crowd[j]
     assert.ok(p.z<70&&p.z>61)
     if(p.door>.9)n++
   }
 }
 assert.ok(n>=6&&probes<45)
})
test('Visitors walk toward neighbouring windows and yield to the player while leaving AI state unchanged',()=>{
 const side=visitAt(cafe,0,0).side
 const next={...cafe,id:5051,z:cafe.z+14*side}
 const actor={x:10.52,z:66,angle:0,speed:0,foot:.16},save={...actor}
 const g={x:0,z:66,crowd:[actor],walkers:1,cityPlaces:[cafe,next],cityTime:0}
 const pool=streetRoster(g),p=pool.crowd[1]
 assert.ok(Math.abs(p.z-next.z)<2.6)
 assert.ok(Math.abs(pool.crowd[0].z-66)>1)
 assert.deepEqual(actor,save)
 const x=p.x;g.x=p.x;g.z=p.z;g.walking=true
 const after=streetRoster(g)
 assert.ok(after.crowd.includes(p)&&p.x>x+.32)
 g.density=0;assert.equal(streetRoster(g),g)
 g.density=100;g.cityPlaces=[{...cafe,outdoor:true}];assert.equal(streetRoster(g).walkers,1)
})
test('Retail street reuses the crowd budget and produces finite contact transforms on all profiles',()=>{
 const g=createDrive('racer',{assist:'partial'}).g
 const registry=cityRegistry(g),scene=new T.Scene(),draw=pedestrians(scene,g)
 const camera=new T.PerspectiveCamera(65,1,.1,90)
 camera.position.set(6,1.45,66);camera.lookAt(10.25,1.1,66);camera.updateMatrixWorld()
 Object.assign(g,{x:6,z:66,density:100,walkers:48})
 registry.prepare()
 const count=scene.children.length
 let maxVisitors=0
 for(let k=0;k<180;k++){
   const level=k%3
   g.time=g.cityTime=k*.34;g.cpuPressure=k%4;g.qualityLevel=level
   const people=streetRoster(g)
   assert.ok(people.walkers<=streetCapacity)
   maxVisitors=Math.max(maxVisitors,people.walkers-g.walkers)
   draw({level},false,camera)
   assert.equal(scene.children.length,count)
   for(const part of scene.children)if(part.isInstancedMesh){
     assert.ok(part.count<=part.instanceMatrix.count)
     if(k%29===0)assert.ok(part.instanceMatrix.array.every(Number.isFinite))
   }
 }
 assert.ok(maxVisitors>6)
})
test('Boat decks, wheel platforms, cranes and raised stair landings stay clear outdoors while indoor guests keep visiting',()=>{
 const roles=[{type:'marina',y:.06},{type:'pier'},{type:'construction'},{type:'station',y:3.35}]
 for(const role of roles){
   const place={...cafe,...role}
   const g={cityPlaces:[place],walkers:0,crowd:[],x:place.x,z:place.z}
   let inside=false
   for(let i=0;i<80;i++){
     g.cityTime=i
     assert.equal(streetRoster(g).walkers,0)
     assert.equal(doorActivity(place,i),0)
     inside||=visitAt(place,i).inside
   }
   assert.ok(inside)
 }
})
test('A garden visitor follows the open path between the posts and returns without vanishing or blocking the entrance',()=>{
 const place={...cafe,x:11.8,type:'park',original:true,outdoor:true,depth:0}
 const g={cityPlaces:[place],walkers:0,crowd:[],x:place.x,z:place.z,walking:true}
 let gate=0,deep=false,last=null
 for(let i=0;i<960;i++){
   g.cityTime=i/30
   const pool=streetRoster(g)
   assert.equal(pool.walkers,1)
   const p=pool.crowd[0]
   if(last)assert.ok(Math.hypot(p.x-last.x,p.z-last.z)<.13)
   last={x:p.x,z:p.z}
   if(Math.abs(p.x-13.1)<.3){
     assert.ok(Math.abs(p.z-66)<1.2&&p.speed>.6)
     gate++
   }
   deep||=p.x>21
   assert.equal(p.door,0)
 }
 assert.ok(deep&&gate>8)
})

import {roadHeight} from './elevation.js'
import {inRiver,riverFloor} from './river-plan.js'
import {outskirtsHeight} from './outskirts.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import {terrainAt,heightAt,grade,cells} from './terrain.js'
import {createDrive} from './roam-drive.js'
import {missionMode,relocate,action} from './sandbox.js'
import {walkable,gesture} from './character-state.js'
import {blockType,landmarkType} from './exterior-grid.js'
import {addressLot,gardenLot,LIMIT,ROAD} from './districts.js'
import {kit} from './exterior-kit.js'

const dt=1/60,noop=()=>{},gas=new Set(['KeyW']),sprint=new Set(['KeyW','ShiftLeft'])
const ridge=[-1386,-1386],dune=[1386,66]
function drive(t){
 const sim=createDrive('pro',{assist:'partial'})
 missionMode(sim.g,'Cruise')
 sim.g.density=0;sim.g.clock='Day';sim.g.rain=0
 t.after(()=>sim.g.activity.dispose())
 return sim
}
function templates(){
 const found=new Map()
 for(let i=-LIMIT/ROAD;i<LIMIT/ROAD;i++)for(let j=-LIMIT/ROAD;j<LIMIT/ROAD;j++){
   const x=(i+.5)*ROAD,z=(j+.5)*ROAD,s=terrainAt(x,z)
   if(s>=0&&!found.has(s))found.set(s,[x,z])
 }
 return found
}
test('Terrain is confined to unreserved blocks and meets road profiles and streamed coasts',()=>{
 const exterior=(x,z)=>inRiver(x,z)?riverFloor(x,z,outskirtsHeight(x,z)):outskirtsHeight(x,z)
 const n=LIMIT/ROAD
 for(let i=-n-1;i<=n;i++)for(let j=-n-1;j<=n;j++){
   const x=(i+.5)*ROAD,z=(j+.5)*ROAD,style=terrainAt(x,z)
   const name=blockType(i,j)
   assert.equal(style>=0,name==='ridge'||name==='dune')
   if(addressLot(i,j)||landmarkType(i,j)||gardenLot(i,j)||name==='core'||name==='end'){
     assert.equal(style,-1)
     assert.equal(heightAt(x,z),exterior(x,z))
   }
   assert.equal(heightAt(i*ROAD,z),Math.max(Math.abs(z),Math.abs(i*ROAD))>LIMIT?exterior(i*ROAD,z):roadHeight(i*ROAD,z))
   assert.equal(heightAt(x,j*ROAD),Math.max(Math.abs(x),Math.abs(j*ROAD))>LIMIT?exterior(x,j*ROAD):roadHeight(x,j*ROAD))
   if(name==='end')assert.equal(walkable(x,z),inRiver(x,z))
 }
 assert.equal(templates().size,6)
 assert.ok(terrainAt(...ridge)>=0&&terrainAt(...ridge)<3)
 assert.ok(terrainAt(...dune)>=3)
})
test('Contact height matches both rendered triangles in every ridge and dune quad',()=>{
 for(const [style,[x,z]] of templates()){
   const {v,idx}=kit({},style<3?'ridge':'dune',style%3)[0]
   // Nonuniform barycentric weights distinguish the two possible diagonals.
   for(let i=0;i<cells*cells*6;i+=3){
     const a=3*idx[i],b=3*idx[i+1],c=3*idx[i+2]
     const at=d=>.19*v[a+d]+.37*v[b+d]+.44*v[c+d]
     const X=x-ROAD/2+at(0),Z=z-ROAD/2+at(2)
     assert.ok(Math.abs(heightAt(X,Z)-at(1))<.00001)
     assert.ok(walkable(X,Z))
   }
 }
})
test('All six terrain styles can be crossed from all four roads in a stock car',t=>{
 const {g,step}=drive(t)
 for(const [style,[x,z]] of templates())for(let side=0;side<4;side++){
   const a=side*Math.PI/2,dx=Math.sin(a),dz=-Math.cos(a)
   assert.ok(relocate(g,x-dx*62,z-dz*62,a))
   let peak=0,surface=false
   const distance=()=>(g.x-x)*dx+(g.z-z)*dz
   for(let i=0;i<720&&distance()<62;i++){
     step(dt,gas,noop)
     peak=Math.max(peak,heightAt(g.x,g.z))
     surface||=g.surface===(style<3?'Red rock':'Sand')
     assert.equal(g.hit,0)
   }
   assert.ok(distance()>=62&&peak>3&&surface,'style '+style+' side '+side)
   assert.equal(heightAt(g.x,g.z),roadHeight(g.x,g.z))
   assert.equal(g.surface,'Asphalt')
 }
})
test('A driver can park, get out, jump on the hillside, reboard and sprint to the far road',t=>{
 const {g,step}=drive(t)
 const rest=new Set(),brake=new Set(['Space'])
 for(const [x,z] of [ridge,dune]){
   assert.ok(relocate(g,x,z+62))
   for(let i=0;i<480&&g.z>z+30;i++)step(dt,gas,noop)
   for(let i=0;i<300&&g.speed>.01;i++)step(dt,brake,noop)
   assert.equal(g.speed,0)
   assert.ok(heightAt(g.x,g.z)>.2)
   const parkedZ=g.z
   action(g,'KeyF')
   for(let i=0;i<36;i++)step(dt,rest,noop)
   assert.ok(g.walking)
   gesture(g,'jump')
   for(let i=0;i<22;i++)step(dt,rest,noop)
   assert.ok(g.character.height>.7)
   for(let i=0;i<48;i++)step(dt,rest,noop)
   assert.equal(g.character.height,0)
   action(g,'KeyF')
   for(let i=0;i<36;i++)step(dt,rest,noop)
   assert.ok(!g.walking)
   assert.equal(g.z,parkedZ)
   action(g,'KeyF')
   for(let i=0;i<1200&&g.z>z-62;i++)step(dt,sprint,noop)
   assert.ok(g.walking&&g.z<=z-62)
   assert.equal(heightAt(g.x,g.z),roadHeight(g.x,g.z))
 }
})
test('Opposite approaches to the same inclined patch produce opposite grades and different speeds',t=>{
 const speeds=[]
 for(const a of [0,Math.PI]){
   const {g,step}=drive(t)
   g.x=-1377;g.z=-1375;g.a=a;g.speed=12
   const slope=grade(g.x,g.z,Math.sin(a),-Math.cos(a))
   assert.ok(a===0?slope>.2:slope<-.2)
   step(dt,gas,noop)
   speeds.push(g.speed)
 }
 assert.ok(speeds[0]<speeds[1])
})
test('Boost alone launches a stationary car on a ridge without throttle',t=>{
 const {g,step}=drive(t)
 g.x=-1386;g.z=-1386
 const start=g.z,boost=new Set(['ShiftLeft'])
 for(let i=0;i<60;i++)step(dt,boost,noop)
 assert.ok(g.z<start-2&&g.boost<1)
})

import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {addressLot,gardenLot} from './districts.js'
import {landmarkType} from './exterior-grid.js'
import {Surfaces} from './surfaces.js'
import {routeHeight,routeStops,jumpLip,buildInfrastructure} from './infrastructure.js'

const X=1716,Z=-4092

test('Infrastructure occupies unreserved streets and all tour stops start at ground level',()=>{
 for(let i=10;i<16;i++)for(let j=-33;j<=-31;j++){
   assert.ok(!addressLot(i,j)&&!gardenLot(i,j)&&!landmarkType(i,j))
 }
 assert.equal(routeStops.length,5)
 for(const [name,x,z,a,blurb] of routeStops){
   assert.ok(name&&Number.isFinite(a)&&blurb.length>20)
   assert.equal(routeHeight(x,z),null,name)
   assert.ok(Math.min(Math.abs(x-132*Math.round(x/132)),Math.abs(z-132*Math.round(z/132)))<6)
 }
 for(const [x,z] of [[0,31],[264,-264],[2640,0],[-2640,-2640],[-5346,-5148]])assert.equal(routeHeight(x,z),null)
})

test('All four express lanes rise and descend in either direction without snapping between decks',()=>{
 for(const direction of [1,-1])for(const offset of [-6,-2,2,6]){
   let y=0
   for(let t=-365;t<=365;t++){
     const value=routeHeight(X+direction*t,Z+offset,y)
     assert.ok(value!==null&&Math.abs(value-y)<.11)
     if(Math.abs(t)<=280)assert.equal(value,8)
     y=value
   }
   assert.ok(y<.05)
 }
 for(let z=-122;z<=122;z++)for(const x of [-3.6,3.6]){
   assert.equal(routeHeight(X+x,Z+z,0),null)
   if(Math.abs(z)<=48)assert.equal(routeHeight(X+x,Z+z,8),8)
 }
})

test('Both T junctions link the lower road with the main deck',()=>{
 for(const sign of [-1,1]){
   let y=0
   for(let t=114;t>=0;t--){
     const value=routeHeight(X+sign*132,Z+t*sign,y)
     assert.ok(value!=null&&Math.abs(value-y)<.11)
     y=value
   }
   assert.equal(y,8)
   for(let t=0;t<=132;t++)assert.equal(routeHeight(X+t*sign,Z,y),8)
 }
})

test('Jump lips are separated by open intersections and each landing lane returns to the street',()=>{
 for(const [i,x] of [1410,1674,1938].entries()){
   let y=0
   for(let t=0;t<=20;t++){
     const h=routeHeight(x+t,-4352.4,y)
     assert.ok(h!==null&&h>y)
     assert.ok(Math.abs(jumpLip(x+t,-4352.4)-(.13+i*.04))<1e-5)
     y=h
   }
   assert.ok(Math.abs(y-(2.635+.8*i))<1e-5)
   assert.equal(routeHeight(x+20.01,-4352.4,y),null)
   assert.equal(jumpLip(x+20.01,-4352.4),0)
   assert.equal(routeHeight(x+10,-4359,0),null)
   assert.equal(routeHeight(x+42,-4352.4,y),null)
 }
})

test('WebGL road decks, Canvas collision meshes and vehicle grades agree to paint thickness',()=>{
 const scene=new T.Scene(),gpu=new Surfaces(),cpu=new Surfaces()
 buildInfrastructure(scene,gpu);buildInfrastructure(null,cpu)
 assert.equal(scene.children.length,11)
 assert.equal(new Set(scene.children.map(m=>m.material)).size,1)
 assert.deepEqual([...cpu.core.keys()],[...gpu.core.keys()])
 const meshes=s=>[...new Set([...s.core.values()].flat())]
 const a=meshes(gpu),b=meshes(cpu)
 for(let i=0;i<a.length;i++){
   assert.deepEqual(a[i].geo.attributes.position.array,b[i].geo.attributes.position.array)
   assert.deepEqual(a[i].geo.index.array,b[i].geo.index.array)
   assert.ok(a[i].geo.attributes.position.array.every(Number.isFinite))
 }
 scene.updateMatrixWorld()
 const ray=new T.Raycaster()
 function check(x,z,y){
   ray.set(new T.Vector3(x,y+.12,z),new T.Vector3(0,-1,0))
   const hit=ray.intersectObjects(scene.children,false)[0]
   assert.ok(hit&&Math.abs(hit.point.y-y)<.04,'road grade mismatch '+[x,z,y,hit?.point.y])
 }
 for(let t=-363;t<=363;t+=5)check(X+t,Z+3.25,routeHeight(X+t,Z+3.25,8))
 for(const s of [-1,1])for(let t=12;t<=112;t+=4){
   const x=X+132*s+2,z=Z+t*s
   check(x,z,routeHeight(x,z,8))
 }
 for(const x of [1410,1674,1938])for(let t=0;t<=20;t++)check(x+t,-4352.4,routeHeight(x+t,-4352.4,8))
})

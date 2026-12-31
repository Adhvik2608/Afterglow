import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {LIMIT} from './districts.js'
import {outskirtsHeight,buildOutskirts} from './outskirts.js'

const edge=LIMIT+11.5
test('All four city edges and corners connect to the outer shore at road height',()=>{
 for(const sign of [-1,1])for(let i=-64;i<=64;i++){
   const z=edge*i/64
   for(const d of [0,LIMIT,edge]){
     assert.equal(outskirtsHeight(sign*d,z),0)
     assert.equal(outskirtsHeight(z,sign*d),0)
   }
   assert.ok(Math.abs(outskirtsHeight(sign*(edge+.001),z))<.001)
   assert.ok(Math.abs(outskirtsHeight(z,sign*(edge+.001)))<.001)
 }
})
test('The open sea stays above the old water plane and distant island chains stay walkable',()=>{
 let high=-Infinity,low=Infinity
 const limit=Math.tan(50*Math.PI/180)
 for(const sign of [-1,1])for(let i=0;i<600;i++){
   const z=sign*(edge+i*117),x=197*i
   const y=outskirtsHeight(x,z)
   assert.ok(Number.isFinite(y))
   assert.ok(Math.abs(outskirtsHeight(x+1,z)-y)<limit)
   assert.ok(Math.abs(outskirtsHeight(x,z-1)-y)<limit)
   high=Math.max(y,high)
   low=Math.min(y,low)
 }
 assert.ok(high>9&&low> -1.6&&low<-.8)
})
test('Streamed faces exactly match collision on both sides of the diagonal and neighboring seams',()=>{
 const scene=new T.Scene(),move=buildOutskirts(scene)
 scene.fog=new T.FogExp2(0x263867,.006)
 for(const [x,z] of [[edge,0],[-edge,-edge],[7683,8404],[-12450,102.29]]){
   move(x,z)
   const heights=new Map()
   let seams=0
   for(const tile of scene.children){
     if(!tile.visible)continue
     const {index,attributes:{position:p},boundingSphere:bounds}=tile.geometry
     for(let i=0;i<p.count;i++){
       const x=tile.position.x+p.getX(i),z=tile.position.z+p.getZ(i)
       assert.ok(Math.max(Math.abs(x),Math.abs(z))>=edge)
       const k=x+','+z
       if(heights.has(k)){seams++;assert.equal(heights.get(k),p.getY(i))}
       heights.set(k,p.getY(i))
       assert.ok(bounds.containsPoint(new T.Vector3().fromBufferAttribute(p,i)))
     }
     for(let i=0;i<index.count;i+=3){
       const a=index.getX(i),b=index.getX(i+1),c=index.getX(i+2)
       const blend=d=>p.getComponent(a,d)*.24+p.getComponent(b,d)*.44+p.getComponent(c,d)*.32
       const y=outskirtsHeight(tile.position.x+blend(0),tile.position.z+blend(2))
       assert.ok(Math.abs(y-blend(1))<1e-5)
       const ab=new T.Vector3().fromBufferAttribute(p,b).sub(new T.Vector3().fromBufferAttribute(p,a))
       const ac=new T.Vector3().fromBufferAttribute(p,c).sub(new T.Vector3().fromBufferAttribute(p,a))
       assert.ok(ab.cross(ac).normalize().y>Math.cos(50*Math.PI/180))
     }
   }
   assert.ok(seams>0)
 }
})
test('Tile buffers are lazy, bounded, reused and uploaded only for entering strips',()=>{
 const scene=new T.Scene(),move=buildOutskirts(scene)
 move(0,0)
 assert.equal(scene.children.length,0)
 move(8030,0)
 const tiles=scene.children.slice(),versions=tiles.map(t=>t.geometry.attributes.position.version)
 assert.ok(tiles.length>0&&tiles.length<=49)
 assert.equal(new Set(tiles.map(t=>t.geometry.index)).size,1)
 assert.equal(new Set(tiles.map(t=>t.material)).size,1)
 assert.ok(tiles.every(t=>t.frustumCulled))
 move(8030.1,0)
 const modified=()=>tiles.filter((t,i)=>t.geometry.attributes.position.version!==versions[i]).length
 assert.equal(modified(),0)
 move(8134,0)
 assert.equal(modified(),7)
 for(let i=0;i<50;i++)move(13500+i*284,-i*214)
 assert.equal(tiles.length,scene.children.length)
 assert.ok(tiles.every(t=>t.visible&&scene.children.includes(t)))
 move(0,0)
 assert.ok(tiles.every(t=>!t.visible))
})

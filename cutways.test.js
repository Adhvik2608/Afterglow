import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {cutways,cutwayCell,cutwayAt} from './cutways.js'
import {cutwayScene} from './cutway-render.js'
import {gardenWater,addressLot} from './districts.js'
import {blockType} from './exterior-grid.js'
import {Surfaces} from './surfaces.js'
import {fastest} from './navigation.js'
test('Every district gets multiple alternate routes, with both directions and partial routes traced along the actual curves',()=>{
 const count=new Uint16Array(25)
 for(const r of cutways()){
   const pts=r.points
   assert.equal(blockType(r.i,r.j),'park')
   assert.equal(addressLot(r.i,r.j),false)
   assert.equal(cutwayCell(r.i,r.j),r)
   assert.ok(pts.some(p=>Math.abs(Math.sin(2*p.a))>.24))
   const f=fastest(pts[0],pts.at(-1)),b=fastest(pts.at(-1),pts[0])
   assert.ok(Math.abs(f.seconds-b.seconds)<1e-7)
   assert.ok(f.seconds<=r.length/r.speed+1e-7)
   if(Math.abs(f.length-r.length)<1e-7)count[r.district]++
   const a=pts[5],z=pts.at(-6)
   for(const p of [fastest(a,z),fastest(z,a)]){
     assert.ok(Math.abs(p.length-(z.s-a.s))<1e-6)
     assert.ok(p.points.length>4)
   }
   for(const p of pts){
     const c=cutwayAt(p.x,p.z)
     assert.ok(c&&Math.abs(c.y-p.y)<1e-6)
     assert.ok(Math.hypot(p.x-132*r.i-10.25,p.z-132*r.j-66)>15)
   }
 }
 assert.ok(count.every(n=>n>=10))
 assert.equal(cutwayCell(128,19),undefined)
})
test('Both lanes of each layout clear water, overhead cover and park obstacles in both travel directions',()=>{
 const s=new Surfaces(),layouts=new Set()
 for(const road of cutways()){
   if(layouts.has(road.k))continue
   layouts.add(road.k)
   for(let k=1;k<road.points.length;k++){
     const a=road.points[k-1],b=road.points[k],d=b.s-a.s
     assert.ok(d<7)
     const dx=(b.x-a.x)/d,dz=(b.z-a.z)/d
     for(let q=0;q<=d;q+=.4)for(const lane of [-2.65,-1.38,0,1.38,2.65]){
       const u=a.x+dx*q-dz*lane,v=a.z+dz*q+dx*lane
       const c=cutwayAt(u,v)
       if(!c&&Math.min(a.s+q,road.length-a.s-q)<.5)continue
       assert.ok(c)
       assert.equal(gardenWater(u,v),false)
       for(const step of [-.4,.4]){
         const h=s.probe(u,v,c.y,dx*step,dz*step,.43,1.34)
         assert.ok(!h.water&&h.wall<=h.y+.43&&h.above>h.y+1.34)
         assert.ok(h.floor>=c.y&&h.floor<=c.y+.18)
       }
     }
   }
 }
 assert.equal(layouts.size,8)
})
test('Road surface and paint stay in one reusable batch across block changes',()=>{
 const scene=new T.Scene(),tick=cutwayScene(scene),mesh=scene.children[0],geo=mesh.geometry
 for(const r of cutways()){
   assert.ok(tick(r)>0)
   assert.equal(mesh.geometry,geo)
   assert.ok(geo.drawRange.count<=geo.index.count)
   const v=geo.attributes.position.version
   tick(r)
   assert.equal(geo.attributes.position.version,v)
 }
 assert.ok(geo.attributes.position.array.every(Number.isFinite))
 tick.dispose();tick.dispose();assert.equal(scene.children.length,0)
})

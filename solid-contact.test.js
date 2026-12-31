import {test} from 'node:test'
import assert from 'node:assert/strict'
import {collectWalls,castSolids,sweepWalls} from './solid-contact.js'
import {Surfaces} from './surfaces.js'
import {PlaneGeometry} from 'three'
import {travel} from './vehicle-contact.js'
test('The full chassis catches a thin wall between wheel tracks, even in reverse',()=>{
 for(const dir of [-1,1]){
   const surfaces=new Surfaces()
   surfaces.addCore(new PlaneGeometry(.085,3),3.99,87-3*dir)
   const g={x:3.6,z:87-6*dir,vehicleY:0,vehicle:{shape:'coupe'},speed:dir*50,slide:0,a:0,surfaces}
   assert.equal(travel(g,.12,3.6,87),true)
   assert.ok(Math.abs(g.z-(87-1.06*dir))<.003)
 }
})
test('Continuous sweep at 36 headings covers narrow posts, extraction and vertical separation',()=>{
 for(let i=0;i<36;i++){
   const a=i*Math.PI/18,s=Math.sin(a),c=Math.cos(a),w=collectWalls(0,0),hit={}
   w.add(3*s+.34*c,-3*c+.34*s,3*s+.48*c,-3*c+.48*s,0,2)
   const test=(d,y)=>sweepWalls(hit,w.list,0,0,y,s*d,-c*d,s,c,1.94,.87)
   assert.ok(test(9,0));assert.ok(Math.abs(hit.t*9-1.06)<1e-6)
   assert.ok(!test(-9,0)&&!test(9,2.1))
 }
})
test('Camera sweep stops at a wall beyond the next spatial cell and ignores a low seat',()=>{
 const walls=collectWalls(0,0),hit={}
 walls.add(-2,8,2,8,0,3)
 const cache={walls:walls.list,rigid:[{x:0,z:1,y:0,r:.25,h:.7}]}
 assert.ok(castSolids(hit,cache,0,0,1.2,0,10,.8,.2,.16,-.16))
 assert.ok(Math.abs(hit.t-.78)<.0001)
 assert.ok(!castSolids(hit,cache,0,0,4,0,10,0,.2,.16,-.16))
})

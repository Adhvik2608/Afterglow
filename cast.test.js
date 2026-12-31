import test from 'node:test'
import assert from 'node:assert/strict'
import {padVector} from './walk-input.js'
import {decodeCast} from './driver-model.js'
import {meshData} from './drivers-asset.js'
import {traverse} from './traverse.js'
test('Packed cast recreates every outfit and all triangle indices without overflow',()=>{
 const data=decodeCast(meshData)
 const [n,t]=new Uint32Array(data.buffer,0,2)
 assert.ok(n<65536&&n>0&&data.byteLength===8+16*n+t*6)
 const index=new Uint16Array(data.buffer,8+16*n,t*3)
 let modes=new Set()
 for(let i=0;i<n;i++){
   let j=8+16*i
   assert.ok(data[j+9]<13&&data[j+10]<25)
   modes.add(data[j+11])
 }
 for(const i of index)assert.ok(i<n)
 assert.deepEqual([...modes].sort((a,b)=>a-b),[0,1,2,3,4,5,6,10,11,12])
})
test('Virtual pad includes a dead zone, analog range, normalized diagonals and outer sprint',()=>{
 let p={}
 padVector(1,3,50,p)
 assert.ok(!p.run&&!p.x&&!p.y)
 padVector(0,-25,50,p)
 assert.ok(!p.run&&p.y>.4&&p.y<.75)
 padVector(50,-50,50,p)
 assert.ok(p.run&&p.x===p.y&&Math.abs(Math.hypot(p.x,p.y)-1)<1e-8)
})
test('Oblique ground contact slides around parked doors in every orientation without crossing the vehicle',()=>{
 for(const a of [0,Math.PI/2,-2.4,1.17])for(const side of [-1,1]){
  const p={floorY:0,height:0,up:0,fallSpeed:0}
  const c=Math.cos(a),s=Math.sin(a)
  const g={x:side*1.42*c,z:side*1.42*s,vehicleY:0,park:{x:0,z:0,a},vehicle:{shape:'coupe'},
     surfaces:{probe(){return {floor:0,wall:0,above:Infinity}}}}
  for(let j=0;j<19;j++){
   traverse(g,p,1/60,g.x-.055*c*side+.113*s,g.z-.055*s*side-.113*c,true,true)
   assert.ok(Math.abs(g.x*c+g.z*s)>=1.39)
  }
  assert.ok(g.x*s-g.z*c>2)
 }
})

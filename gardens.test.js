import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {gardens} from './gardens.js'
import {gardenLot} from './districts.js'
test('Park kit remains pooled across distant lots, sheds mist on low tier and releases every GPU resource once',()=>{
 const scene=new T.Scene(),cam=new T.PerspectiveCamera(48,1.6,.08,460)
 scene.fog=new T.FogExp2(0x263867,.006)
 const stream=gardens(scene),[solid,mist]=scene.children
 const g={time:0,day:0,rain:1,sunset:0,cpuPressure:0},q={level:2,instances:0}
 const res=[solid,mist,solid.geometry,mist.geometry,solid.material,mist.material,solid.material.uniforms.grain.value]
 const released=new Uint8Array(res.length)
 res.forEach((resource,id)=>resource.addEventListener('dispose',()=>released[id]++))
 for(let x=-50;x<50;x++)for(let z=-50;z<50;z++){
   if(!gardenLot(x,z))continue
   cam.position.set(x*132+9,1.65,z*132+65);cam.lookAt(x*132+80,2,z*132+65);cam.updateMatrixWorld()
   g.time+=.016;q.instances=0
   stream.update(g,cam,q)
   assert.ok(solid.count>=1&&solid.count<=5)
   assert.ok(mist.count>=1&&mist.count<=5)
   assert.equal(q.instances,solid.count+mist.count)
   assert.equal(solid.geometry,res[2]);assert.equal(mist.geometry,res[3])
   assert.ok(solid.geometry.drawRange.count<=solid.geometry.attributes.position.count)
 }
 g.cpuPressure=3;stream.update(g,cam,q)
 assert.ok(!mist.visible&&solid.visible)
 assert.ok(solid.geometry.attributes.position.data.array.every(Number.isFinite))
 stream.dispose();stream.dispose()
 assert.equal(scene.children.length,0)
 assert.ok(released.every(n=>n===1))
})

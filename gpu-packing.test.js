import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {packed,lightPicker,sprayCount,wakes,bursts} from './gpu-packing.js'
import {tiers} from './budgets.js'
import {precipitation} from './particles.js'
test('Dark linear paint, unit normals, wheel IDs and repeated UVs survive 16-bit upload',()=>{
 for(const [key,v] of [['color',[.001,.012,.99]],['normal',[-.35,-1,.6]],['groupID',[-.37,1.54,-1,5]],['uv',[.991,.043]],['uv',[-12,49.7]]]){
  const a=packed(key,v,v.length)
  assert.equal(a.array.BYTES_PER_ELEMENT,2)
  for(let i=0;i<v.length;i++)assert.ok(Math.abs(a['get'+'XYZW'[i]](0)-v[i])<Math.max(.00002,Math.abs(v[i])*.001))
 }
})
test('Light selection rejects occluded hemisphere and fog distance, orders visible nearest before cap',()=>{
 const cam=new T.PerspectiveCamera(65,1,.1,350)
 cam.updateMatrixWorld()
 const list=new Float32Array([0,0,10,0,0,-42,0,0,-11,0,0,-211,0,0,-21])
 const pick=lightPicker(list,3,1),out=new Float32Array(9)
 assert.equal(pick(cam,out,2,100),2);assert.equal(out[2],-11);assert.equal(out[5],-21)
 assert.equal(pick(cam,out,8,100),3);assert.equal(pick(cam,out,0,100),0)
})
test('Synthetic 60-emitter launches and repeated scrape bursts stay within stage budgets',()=>{
 const draw=precipitation(),g={time:1,v:89,s:22,spark:.19,boosting:true}
 let lines=0
 const renderer={render(group){const geom=group.children[0].geometry
   lines=geom.drawRange.count/2
   assert.ok(geom.drawRange.start+geom.drawRange.count<=geom.attributes.position.count)
 }}
 for(let p=1;p<=20;p++)for(let level=0;level<3;level++){
  const t=tiers[p]||{spray:0,rain:0,sparks:0}
  const cap=Math.min(wakes[level],t.spray)
  const q={level,spray:4*(level+1),drops:t.rain,sparks:t.sparks}
  let n=0
  for(let i=0;i<60;i++)n+=sprayCount(q,cap-n,i,1)
  assert.equal(n,cap)
  assert.ok(sprayCount(q,cap,58,.2)<=sprayCount(q,cap,16,1))
  for(let i=0;i<4;i++){
   lines=0;g.p=p;draw(renderer,g,p+i/60,q,false,false)
   assert.ok(lines<=t.rain+(p<=2||t.sparks?44:0)+Math.min(t.sparks,bursts[level]))
  }
 }
 draw.dispose()
})

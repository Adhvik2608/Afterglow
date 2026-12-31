import test from 'node:test'
import assert from 'node:assert/strict'
import {footProps,propFloor} from './foot-props.js'
import {Surfaces} from './surfaces.js'
import {riverTowers} from './river-plan.js'
import {terraceProps} from './terrace.js'
test('Continuous foot sweep resists tunnelling, slides tangentially and permits withdrawal',()=>{
 const list=[{x:0,z:0,y:0,h:1,r:.5}],o={}
 footProps(o,list,0,2,0,0,-6)
 assert.ok(Math.abs(o.z-.805)<.0001)
 footProps(o,list,0,.805,0,.13,-.08)
 assert.ok(o.x>.129&&o.z>=.8049)
 footProps(o,list,0,.4,0,0,.19)
 assert.ok(Math.abs(o.z-.59)<1e-7)
 footProps(o,list,0,2,1.05,0,-6)
 assert.equal(o.z,-4)
})
test('Seat height supports a landing and an adjacent parasol blocks the jump',()=>{
 const list=new Surfaces().roadside(13.52,74.67).rigid,o={}
 assert.equal(propFloor(list,13.52,74.67+.849,.7,.148),.635)
 assert.equal(propFloor(list,13.52,74.67+.849,.25,.148),.148)
 footProps(o,list,13.52,75.52,1.3,0,-1.5)
 assert.ok(o.z>75&&o.z<75.1)
})
test('Aurora terrace benches have paired seats and raised backs in their rotated frame',()=>{
 const props=[]
 for(const b of riverTowers(8050,0,1800).slice(0,40)){
   terraceProps(b.x,b.z,(x,z,y,r,h)=>props.push({x,z,y,r,h}))
   if(props.length)break
 }
 assert.ok(props.length>=28)
 assert.equal(props[0].h,.524)
 assert.equal(props[1].h,1.003)
 assert.ok(Math.abs(Math.hypot(props[0].x-props[1].x,props[0].z-props[1].z)-.235)<1e-7)
})

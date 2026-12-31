import test from 'node:test'
import assert from 'node:assert/strict'
import {PIXEL,CONTACT,MIRROR,OPAQUE,SHAFT,SPRAY,GLOW,RESOLVE,RAIN,PRESENT,dependencies,CpuMonitor,profiles} from './graph.js'
import {Quality} from './quality.js'
import {instrument} from './telemetry.js'
function quality(profile){
 const q=new Quality(null,profile,false)
 q.configure({quality:profile,pacing:'quality',bloom:true,volumetric:true,grade:true})
 return q
}
test('Rapid P20/P1 switches respect profile bounds and all pass dependencies',()=>{
 for(const id in profiles){
  const q=quality(id)
  for(let j=0;j<250;j++)for(const p of [20,1,16,9,2,17,7,6,5,4,3]){
   q.stage(p);q.headroom=true;q.details()
   assert.ok(q.callLimit<=q.limits.draws)
   if(p>=17){assert.equal(q.graph,PIXEL);continue}
   assert.ok((q.graph&(OPAQUE|RESOLVE|PRESENT))===(OPAQUE|RESOLVE|PRESENT))
   assert.equal(!!(q.graph&RAIN),p<=6)
   if(id==='eco')assert.equal(q.graph&(MIRROR|GLOW|SHAFT),0)
   if(p===1&&id==='showcase')assert.equal(q.graph,CONTACT|MIRROR|OPAQUE|SHAFT|SPRAY|GLOW|RESOLVE|RAIN|PRESENT)
   for(let i=0;i<9;i++)if(q.graph&1<<i)assert.equal(q.graph&dependencies[i],dependencies[i])
  }
 }
})
test('120 frame p95 never upscales during a high-variance recovery',()=>{
 const q=quality('eco');q.stage(1)
 for(let i=0;i<320;i++)q.record(49)
 assert.equal(q.count,120)
 assert.equal(q.scale,.35)
 for(let i=0;i<700;i++)q.record(i%3===0?35:24)
 assert.equal(q.scale,.35)
 for(let i=0;i<1800;i++)q.record(33)
 assert.equal(q.scale,.7)
})
test('CPU pressure demotes AI before recovery and fixed-scale preference survives',()=>{
 const cpu=new CpuMonitor(),q=quality('mp')
 q.options.adaptive=false;q.stage(1)
 for(let i=0;i<200;i++){cpu.push(9,10,16.67);q.record(67)}
 assert.equal(cpu.pressure,3)
 assert.equal(q.scale,.8)
 for(let i=0;i<620;i++)cpu.push(1,3,16.67)
 assert.equal(cpu.pressure,0)
})
test('Excess draw calls and instances never reach the GL driver',()=>{
 let actual=0
 const gl={drawElementsInstanced(){actual++},drawArrays(){actual++}}
 const stats=instrument(gl)
 stats.left=4;stats.remaining=10
 gl.drawElementsInstanced(0,0,0,0,10)
 assert.throws(()=>gl.drawElementsInstanced(0,0,0,0,1))
 stats.left=0;assert.throws(()=>gl.drawArrays())
 assert.equal(actual,1)
})

test('Steady 30 Hz callbacks keep lens effects and resolution, faster callbacks release the cap',()=>{
 const q=quality('balanced');q.stage(1)
 q.record(1400)
 for(let i=0;i<300;i++){
   const delta=i%3===1?33.4:33.3
   q.observeFrame(delta)
   q.record(delta)
 }
 assert.equal(q.scale,.9)
 assert.equal(q.shed,0)
 assert.ok(q.mirror>0&&q.bloom)
 q.observeFrame(16.67)
 assert.ok(q.refresh<17)
 // Drawing at half rate on a faster display still counts as missed frames.
 for(let i=0;i<210;i++){
   q.observeFrame(16.67);q.observeFrame(16.67);q.record(33.33)
 }
 assert.ok(q.scale<.9)
})
test('Unstable callbacks and real stalls still trigger load shedding',()=>{
 const q=quality('showcase');q.stage(1)
 for(let i=0;i<190;i++){
   const delta=i%5===1?50:33.3
   q.observeFrame(delta)
   q.record(delta)
 }
 assert.ok(q.refresh<17&&q.scale<1)
})

import assert from 'node:assert/strict'
import {createDrive} from '../roam-drive.js'
import {setClimate} from '../climate.js'
import {performance} from 'node:perf_hooks'
const {g,step}=createDrive('pro',{assist:'off'})
const a=g.activity,keys=new Set()
g.density=0;g.clock='Day';setClimate(g,'Heavy Rain',16)
const which=Number(process.argv[2]??35);a.select(which,true)
let frames=[],strikes=0,reset=false
const hit=k=>{if(k==='crash')strikes++}
for(let n=0;n<60*430&&a.active;n++){
 const p=a.event.line,l=13+g.v*.3
 let i=0,d=1e9
 for(let j=0;j<p.length;j++){
   let q=(g.x-p[j].x)**2+(g.z-p[j].z)**2
   if(q<d){d=q;i=j}
 }
 const aim=p[Math.min(p.length-1,i+Math.round(l/5))]
 const diff=Math.atan2(aim.x-g.x,g.z-aim.z)-g.a,turn=Math.atan2(Math.sin(diff),Math.cos(diff))
 keys.steer=Math.max(-1,Math.min(1,(turn-.09*g.yawRate)*1.87))
 const speed=Number(process.argv[3]||23)
 keys.throttle=Math.min(1,Math.max(0,(speed-g.v)*.3))
 keys.brake=Math.min(1,Math.max(0,(g.v-speed)*.3))
 const t=performance.now();step(1/60,keys,hit);frames.push(performance.now()-t)
 if(n%1200===0||a.missed&&n%120===0)console.log(n,a.gate,g.v.toFixed(1),Math.sqrt(d).toFixed(1),turn.toFixed(2),a.missed)
 if(!reset&&a.gate>=5){a.recover();reset=true}
 if(a.missed&&n>1200)break
}
frames.sort((a,b)=>a-b)
console.log('Summary',a.gate,a.failed,a.elapsed,a.records[which]?.medal,a.records[which]?.replay?.length,strikes,reset,frames.length,[.5,.95,.99,1].map(f=>frames[Math.ceil(f*frames.length)-1]))
assert.ok(reset&&!a.failed&&!a.active&&a.records[which]?.medal)
assert.equal(a.gate,a.event.gates.length-1)
const saved=a.records[which].replay
assert.ok(saved.length>30)
a.cool[which]=0;a.select(which,true);g.v=1;a.step(1/60)
a.elapsed=(saved.length/3-3)*a.event.interval;a.step(1/60)
assert.ok(a.ghost.visible&&Math.hypot(a.ghost.x-saved.at(-9)/10,a.ghost.z-saved.at(-8)/10)<2)
console.log('Late replay OK',a.ghost.x,a.ghost.z)
g.activity.dispose()

import test from 'node:test'
import assert from 'node:assert/strict'
import {startRush,completeRush,rushStep,gates} from './rush.js'
import {Reel} from './rush-reel.js'
import {RaceInput} from './controls.js'
import {thumbAxis} from './thumb.js'
import {initRace,selectRoute,advance,L} from './track.js'
import {setupWeekend} from './race-weekend.js'
import {Quality} from './quality.js'
function sprint(){
 selectRoute(false,'vesper')
 const g=initRace(false,1,'racer',false)
 setupWeekend(g,false)
 g.rush=startRush();return g
}
test('Gate scoring uses crossing position, charges boost once and drops a broken chain',()=>{
 const g=sprint(),r=g.rush,events=[]
 Object.assign(g,{x:0,s:90,v:40,time:3,boost:.1})
 r.prevX=-3.7;r.prevS=86
 rushStep(g,e=>events.push(e))
 assert.equal(r.perfect,1);assert.equal(r.score,340);assert.equal(g.boost,.48)
 rushStep(g,()=>assert.fail())
 g.s=242;g.x=-5;g.time=7
 rushStep(g,e=>events.push(e))
 assert.deepEqual(events,['bullseye','lost']);assert.equal(r.chain,0)
 assert.deepEqual(r.splits,[1500,7000])
})
test('A sprint can finish in one lap, difficulty rewards gate precision, and replay leaves live state intact',()=>{
 const scores=[]
 for(const pilot of [false,true]){
   const g=sprint(),keys=new RaceInput(),reel=new Reel()
   let count=0
   for(let n=0;n<4800&&!g.finished;n++){
     keys.clear();keys.add('KeyW')
     if(pilot){
       keys.touchX=Math.min(1,Math.max(-1,((gates[g.rush.index]?.[1]||0)-g.x-g.vx*.16-g.turn*.45)*.75))
       if(g.v<70)keys.add('ShiftLeft')
     }
     advance(g,1/60,keys,keys,e=>{
       if(e==='finish'){count++;completeRush(g)}
       if(e==='crash')g.rush.crashes++
     })
     reel.record(g)
   }
   assert.ok(g.finished&&g.s>=L&&g.lap===1);assert.equal(count,1)
   assert.equal(g.rush.index,10)
   const score=g.rush.score
   scores.push(score);completeRush(g);assert.equal(score,g.rush.score)
   if(pilot)assert.equal(g.rush.medal,'Platinum')
   const copy=JSON.stringify([g.rush,g.grid])
   reel.start(g)
   let frames=0
   while(reel.step(1/60)){assert.ok(Number.isFinite(reel.actor.s));assert.ok(++frames<400)}
   assert.ok(frames>240);assert.equal(JSON.stringify([g.rush,g.grid]),copy)
 }
 assert.ok(scores[1]>scores[0]*2)
})
test('Analog thumb range, independent touch and keyboard holds and clean release',()=>{
 const k=new RaceInput()
 assert.equal(thumbAxis(.08),0)
 assert.equal(thumbAxis(-1.2),-1);assert.equal(thumbAxis(2),1)
 assert.ok(thumbAxis(.4)>0&&thumbAxis(.4)<.4)
 k.add('KeyW');k.fingers=k.bit('KeyW');k.delete('KeyW');assert.ok(k.has('KeyW'))
 k.touchY=1;k.touchX=-.5;k.clear()
 assert.equal(k.has('KeyW'),false);assert.equal(k.touchX,0);assert.equal(k.touchY,0)
})
test('Mobile auto quality adapts to hardware and keeps manual graphics choices',t=>{
 const gl={getExtension:()=>null}
 const prior=Object.getOwnPropertyDescriptor(globalThis,'navigator')
 Object.defineProperty(globalThis,'navigator',{value:{hardwareConcurrency:8,deviceMemory:8},configurable:true})
 t.after(()=>{if(prior)Object.defineProperty(globalThis,'navigator',prior);else delete globalThis.navigator})
 const q=new Quality(gl,'auto',true)
 q.stage(1)
 assert.equal(q.phone,true);assert.equal(q.profile,'mp');assert.equal(q.target,60);assert.ok(q.scale>=.8)
 q.set('eco');q.stage(1);assert.equal(q.target,30)
 q.set('showcase');assert.equal(q.profile,'showcase')
})

test('Touch renderer sheds pixels before city detail and ignores isolated stalls',()=>{
 const q=new Quality(null,'mp',true)
 q.stage(1)
 const base=q.scale
 for(let n=0;n<64;n++)q.record(n===15?68:16)
 assert.equal(q.scale,base)
 q.reset()
 for(let n=0;n<32;n++)q.record(30)
 assert.ok(q.scale<base&&q.level===1&&!q.shed)
 q.configure({quality:'mp',adaptive:false})
 for(let n=0;n<144;n++)q.record(34)
 assert.equal(q.scale,base)
})

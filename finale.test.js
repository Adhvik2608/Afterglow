import test from 'node:test'
import assert from 'node:assert/strict'
import {raceSuspension,raceRide,wake} from './race-chassis.js'
import {followCircuit} from './race-motion.js'
import {pushMotion,playMotion} from './motion-window.js'
import {packLine,unpackLine,rushTrace} from './rush-line.js'
import {startRush,rushStep} from './rush.js'
import {RaceInput} from './controls.js'
import {advance,selectRoute,initRace} from './track.js'
import {CircuitCodec} from './live-wire.js'

test('Four wheel contacts, kerb impulse, braking dive, roll and damping',()=>{
 const b=raceSuspension()
 for(let n=0;n<90;n++)raceRide(b,1/60,n,0,53,-25,18,7)
 assert.ok(b.loads[0]>b.loads[2]&&b.loads[0]>b.loads[1])
 assert.ok(b.pitch<0&&b.roll>0&&b.loss>0)
 raceRide(b,1/60,99,6.7,53,0,0,7)
 assert.ok(b.road[1]>0&&b.road[3]>0&&!b.road[0]&&!b.road[2]&&b.impact>0)
 for(let n=0;n<180;n++)raceRide(b,1/60,120,0,0,0,0,7)
 assert.ok(b.heights.every(v=>Math.abs(v)<1e-6)&&b.impact<1e-5)
})
test('Draft rewards close alignment and vanishes beside a stationary car',()=>{
 assert.ok(wake(9,0,55)>wake(22,0,55)&&wake(9,0,55)>wake(9,1,55))
 for(const a of [[0,0,45],[20,4,50],[8,0,0],[38,0,40]])assert.equal(wake(...a),0)
})
test('Circuit motion absorbs a delayed 30 metre correction without one-frame jumps',()=>{
 for(const direct of [true,false]){
   const c={s:100,x:2}
   for(let i=0;i<150;i++){
     const before=c.s
     followCircuit(c,130+i,-2,60,0,.03,1/60,direct,false)
     assert.ok(c.s>=before&&c.s-before<1.9)
   }
   assert.ok(Math.abs(c.s-279)<.1&&Math.abs(c.x+2)<.01)
 }
})
test('Remote deceleration limits extrapolation and displayed distance drives wheel animation',()=>{
 const p={x:0,z:0,a:0,vehicleY:0}
 pushMotion(p,100,100,0,0,0,0,6,0,.12,0,true)
 pushMotion(p,200,200,0,-.5,0,0,4,0,.12,0,true)
 for(let ms=201;ms<=500;ms+=10)playMotion(p,ms)
 assert.ok(-p.z<.95&&p.dive>0&&p.wheelPhase<0&&p.swivel>0)
})
test('Touch automatic accelerator yields to the brake and clears on pause',()=>{
 selectRoute(false,'vesper')
 const g=initRace(false,1,'racer',false),k=new RaceInput()
 g.time=.1;k.raceGas=true
 advance(g,1/60,k,k,()=>{})
 assert.equal(g.throttle,1)
 k.add('KeyS');advance(g,1/60,k,k,()=>{})
 assert.equal(g.throttle,0);assert.equal(g.brake,1)
 k.clear();assert.equal(k.raceGas,false)
})
test('Duel grid is equally spaced from the first gate, full and delta frames carry scores',()=>{
 const scores=[]
 for(const x of [-1.85,1.85]){
   const rush=startRush();rush.duel=true;rush.prevX=x
   rushStep({rush,s:89,x,v:48,time:3,boost:0},()=>{})
   scores.push(rush.score)
 }
 assert.equal(scores[0],scores[1]);assert.ok(scores[0]>0)
 const a=new CircuitCodec(),b=new CircuitCodec()
 for(let i=1;i<=5;i++){
   const packet={v:3,time:120*i,ready:1,cars:Array(10).fill(30),score:100*i}
   const decoded=b.unpack(i,structuredClone(a.pack(i,packet)))
   assert.equal(decoded.score,100*i)
   a.unpack(i,structuredClone(b.pack(i,packet)))
 }
})
test('A one-lap challenge round trips and ignores malformed, impossible or unfinished traces',()=>{
 const trace=rushTrace()
 assert.equal(packLine(trace),'')
 for(let i=0;i<=900;i++)trace.record({s:trace.length*i/900,x:Math.sin(i/100)*2,time:i/30,finished:i===900})
 const code=packLine(trace),line=unpackLine(code)
 assert.equal(code.length,612);assert.equal(line.total,30)
 line.sample({time:15,s:trace.length/2,trace})
 assert.ok(Math.abs(line.s-trace.length/2)<.2&&Math.abs(line.x-Math.sin(4.5)*2)<.08)
 for(const bad of [code.slice(1),'A'.repeat(612),'!'.repeat(612),null])assert.equal(unpackLine(bad),null)
})

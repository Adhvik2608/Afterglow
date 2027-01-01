import test from 'node:test'
import assert from 'node:assert/strict'
import {createDrive} from './roam-drive.js'
import {action,missionMode,relocate} from './sandbox.js'
import {gesture} from './character-state.js'
import {PeerPool,encodeFoot,encodePose} from './net-state.js'
import {heightAt} from './terrain.js'

const dt=1/60
const angle=x=>Math.atan2(Math.sin(x),Math.cos(x))
function close(actual,expected,eps=.005){
 assert.ok(Math.abs(expected-actual)<eps,`${actual} should be within ${eps} of ${expected}`)
}
function session(t){
 const {g,step}=createDrive('racer',{assist:'partial'})
 t.after(()=>g.activity.dispose())
 g.density=0
 missionMode(g,'Cruise')
 function tick(frames,...input){
   const keys=new Set(input)
   for(let i=0;i<frames;i++)step(dt,keys,()=>{})
 }
 return {g,tick,step}
}
test('Exiting, reboarding, and a second exit retain the chosen camera angle and respect door travel',t=>{
 const {g,tick}=session(t)
 relocate(g,0,0,Math.PI/4)
 action(g,'KeyF')
 const {x,z}=g
 tick(9,'KeyW')
 assert.equal(g.x,x);assert.equal(g.z,z)
 assert.ok(g.door>.95)
 tick(14)
 assert.equal(g.door,0)
 close(g.character.yaw,Math.PI/4)
 g.character.yaw=-1.9
 tick(8,'KeyW')
 action(g,'KeyF')
 tick(24)
 assert.equal(g.walking,false)
 assert.equal(g.character.entry,0)
 close(g.x,0);close(g.z,0);close(g.a,Math.PI/4)
 close(angle(g.a+g.lookYaw),-1.9)
 action(g,'KeyF');tick(24)
 close(g.park.a,Math.PI/4)
 close(angle(g.character.yaw),-1.9)
 assert.equal(g.speed,0)
})
test('Camera-relative compass and normalized sprint remain consistent in all directions',t=>{
 const {g,tick}=session(t)
 for(const [dir,keys] of [[0,['KeyW']],[Math.PI/2,['KeyD']],[Math.PI,['KeyS']],[-Math.PI/2,['KeyA']],[Math.PI/4,['KeyD','KeyW']],[-3*Math.PI/4,['KeyA','KeyS']]]){
   relocate(g,0,0,0)
   action(g,'KeyF');tick(24)
   // All targets face down the same open street, safely past the parked car.
   g.character.yaw=-dir
   const start=g.z
   tick(55,'ShiftLeft',...keys)
   close(angle(g.a),0)
   assert.ok(g.z<start-6,keys.join('+')+' should sprint over six metres')
   close(g.speed,9,.02)
   assert.equal(g.character.mode,'Sprint')
 }
})
test('Free look preserves rest, shortest-path turns and damped acceleration',t=>{
 const {g,tick}=session(t)
 relocate(g,0,0,Math.PI-.04)
 action(g,'KeyF');tick(24)
 g.character.yaw=-Math.PI+.04
 const {x,z,a}=g
 tick(10)
 assert.equal(g.a,a);assert.equal(g.x,x);assert.equal(g.z,z)
 tick(1,'KeyW')
 assert.ok(g.speed>0&&g.speed<1)
 const turn=angle(g.a-a)
 assert.ok(turn>0&&turn<=Math.PI*3*dt)
 tick(60,'KeyW')
 close(g.speed,4.5)
 close(angle(g.a-g.character.yaw),0)
 assert.ok(g.z>z+3.8)
 tick(1)
 assert.ok(g.speed>0&&g.speed<4.5)
 tick(36)
 assert.equal(g.speed,0)
 assert.equal(g.character.mode,'Idle')
})
test('Jump has one launch, limited air steering, a landing, and a grounded recovery',t=>{
 const {g,tick}=session(t)
 action(g,'KeyF');tick(24)
 const p=g.character
 gesture(g,'jump');tick(10)
 assert.equal(p.mode,'Jump')
 p.yaw=Math.PI/2
 const a=g.a
 tick(1,'KeyW')
 const turn=angle(g.a-a)
 assert.ok(turn>0&&turn<=.35*Math.PI*3*dt+1e-7)
 let top=0,landed=false
 for(let frame=0;frame<55;frame++){
   if(p.height>0)gesture(g,'jump')
   tick(1)
   top=Math.max(top,p.height)
   assert.ok(p.height>=0)
   if(p.mode==='Land')landed=true
 }
 assert.ok(top>1.3&&top<1.5)
 assert.ok(landed)
 assert.equal(p.height,0);assert.equal(p.up,0);assert.equal(p.mode,'Idle')
})
test('Remote peers separate parked car, surface elevation and jump, then clear walker on reentry',t=>{
 const {g,tick}=session(t)
 relocate(g,-1386,-1324,0)
 // Park mid-ridge to check that only lift above the terrain goes over the wire.
 g.z=-1386;g.vehicleY=heightAt(g.x,g.z)
 action(g,'KeyF');tick(24)
 assert.ok(heightAt(g.x,g.z)>5)
 action(g,'KeyV')
 gesture(g,'jump');tick(25)
 const pool=new PeerPool()
 const foot=encodeFoot([],g),pose=encodePose([],g,1)
 pool.accept([[1,...pose,0]],[],100)
 pool.walkers([[1,...foot]])
 pool.sample(250)
 const peer=pool.list[1]
 assert.ok(peer.walk)
 close(peer.x,g.park.x);close(peer.z,g.park.z)
 close(peer.wx,g.x,.006);close(peer.wz,g.z,.006)
 close(peer.wy,g.character.height,.006)
 assert.equal(peer.driver,1)
 tick(45)
 action(g,'KeyF');tick(24)
 assert.equal(encodeFoot([],g),null)
 pool.accept([[1,...encodePose([],g,2),0]],[],1200)
 assert.equal(peer.walk,false)
})
test('Distance and active heist restrictions still guard entry and fast travel',t=>{
 const {g,tick}=session(t)
 action(g,'KeyF');tick(24);tick(60,'KeyW','ShiftLeft')
 action(g,'KeyF')
 assert.ok(g.walking)
 assert.match(g.alert,/CLOSER/)
 g.coop={active:true}
 const {x,z}=g
 assert.equal(relocate(g,-1386,-1324),false)
 assert.equal(g.x,x);assert.equal(g.z,z)
 g.coop=null
 missionMode(g,'Heist')
 g.phase=1
 action(g,'KeyF')
 assert.equal(g.walking,false)
 assert.match(g.alert,/ESCAPE/)
})
test('Simulation rates from 30 to 120 Hz converge on a consistent stride',t=>{
 const {g,step}=session(t),down=new Set(['KeyW']),up=new Set()
 for(const hz of [30,60,90,120]){
   relocate(g,0,0,0);action(g,'KeyF')
   for(let frame=0;frame<hz*2;frame++)step(1/hz,frame<hz/2?up:down,()=>{})
   close(g.speed,4.5)
   close(g.z,-6.34,.055)
   assert.ok(g.character.gait.feet.every(f=>Number.isFinite(f.x+f.y+f.z)))
 }
})
test('A depleted boost tank limits the car but never stops an on-foot sprint',t=>{
 const {g,tick}=session(t)
 g.boost=0
 tick(1,'ShiftRight')
 assert.equal(g.boosting,false)
 action(g,'KeyF')
 const charge=g.boost
 tick(80,'ShiftRight','ArrowUp')
 close(g.speed,9)
 assert.equal(g.boost,charge)
 assert.equal(g.boosting,false)
})

import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {driverRig,Limb} from './character-rig.js'
import {gesture,poseTick,locomotion} from './character-state.js'
import {wedge} from './character-wheel.js'
import {initSandbox,action} from './sandbox.js'
const loop=(g,n,gas=0,sprint=false)=>{
 for(let i=0;i<n;i++){
  g.time+=1/60;g.exit=Math.min(1,Math.max(0,g.exit+(g.walking?1:-1)*3.2/60))
  poseTick(g,1/60)
  if(g.walking)locomotion(g,1/60,gas,0,0,sprint)
 }
}
function fresh(){
 const g={x:3.6,z:58,a:0,time:0};initSandbox(g);action(g,'KeyF');loop(g,24)
 return g
}
test('Radial vectors agree with the rendered sector centers',()=>{
 assert.equal(wedge(0,-1,true),1)
 assert.equal(wedge(-1,.67,true),0)
 assert.equal(wedge(1,.67,true),2)
 for(let i=0;i<8;i++)assert.equal(wedge(Math.sin(i*Math.PI/4),-Math.cos(i*Math.PI/4),false),i)
})
test('Door transitions, jump, crouch, cover and recovery share one state across slots',()=>{
 const g=fresh(),p=g.character
 gesture(g,'cover');loop(g,40)
 assert.ok(p.lean>.9);gesture(g,'cover')
 gesture(g,'crouch');loop(g,20)
 assert.ok(p.crouch>.95)
 gesture(g,'jump');loop(g,20)
 assert.ok(p.height>.6)
 action(g,'KeyV');assert.equal(g.character,p);assert.equal(g.driver,1)
 loop(g,56);assert.equal(p.height,0)
 p.stumble=.55;loop(g,15);assert.equal(p.mode,'Stumble')
 loop(g,36);assert.equal(p.mode,'Idle')
 action(g,'KeyF');loop(g,9);assert.ok(g.door>.95)
 loop(g,18);assert.equal(g.door,0);assert.equal(g.walking,false)
})
test('Approaching low bonnet from side vaults to opposite side and lands',()=>{
 const g=fresh()
 g.z-=1.36;g.a=Math.PI*.5;gesture(g,'jump')
 assert.equal(g.character.mode,'Vault')
 loop(g,22);assert.ok(g.character.height>1)
 loop(g,44);assert.ok(g.x>g.park.x+1.4)
 assert.equal(g.character.height,0)
})
test('Pooled IK stays bounded at reach limit and rig culls behind camera',()=>{
 const arm=new Limb(.3),start=new T.Vector3(),end=new T.Vector3(0,3,0)
 assert.ok(Math.abs(arm.solve(start,end,1,0,0).length()-.3)<.001)
 const scene=new T.Scene(),g=fresh(),camera=new T.PerspectiveCamera(46,1,.1,100)
 const render=driverRig(scene,g)
 camera.position.set(g.x,1.3,g.z+4);camera.updateMatrixWorld()
 for(let i=0;i<440;i++){
  if(i%20===0)action(g,'KeyV')
  if(i%77===0)gesture(g,'jump')
  loop(g,1)
  assert.ok(render(camera,false,false)>0)
  assert.equal(render.matrices.length,13*16)
  assert.ok(render.matrices.every(Number.isFinite))
 }
 camera.rotateY(Math.PI);camera.updateMatrixWorld()
 assert.equal(render(camera,false,false),0)
 assert.equal(scene.children.length,2)
})

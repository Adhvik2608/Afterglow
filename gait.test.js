import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {driverRig} from './character-rig.js'
import {initSandbox,action,equip} from './sandbox.js'
import {poseTick,locomotion} from './character-state.js'
import {Limb,poseWalker} from './gait.js'
import {dressedModel} from './driver-model.js'
const dt=1/60
test('Both rigs maintain world-space ankle contact through walking and sprint strides',()=>{
 for(const sprint of [false,true])for(const id of [0,1]){
   const g={x:0,z:290,a:0,time:0},camera=new T.PerspectiveCamera(43,1,.1,300),scene=new T.Scene()
   initSandbox(g);g.driver=id;action(g,'KeyF')
   const rig=driverRig(scene,g)
   let last=false,world=0,n=0,worst=0
   for(let i=0;i<640;i++){
    g.exit=Math.min(1,g.exit+.08);g.time+=dt;poseTick(g,dt);locomotion(g,dt,1,0,0,sprint)
    camera.position.set(g.x,1.3,g.z+5);camera.updateMatrixWorld()
    assert.ok(rig(camera,false,false))
    const z=rig.matrices[10*16+14]*scene.children[0].scale.y+g.z
    const foot=g.character.gait.feet[0]
    if(foot.plant&&last&&i>100){worst=Math.max(worst,Math.abs(z-world));n++}
    world=z;last=foot.plant
   }
   assert.ok(n>90)
   assert.ok(worst<.00001,'ankle drift '+worst+' m')
 }
})
test('IK handles coincident and collinear poles. Bike banks into turns then recovers',()=>{
 const limb=new Limb(.323),root=new T.Vector3(),end=new T.Vector3()
 for(const y of [-3,-.25,0,.01,1.4]){
   const joint=limb.solve(root,end.set(0,y,0),0,-1,0)
   assert.ok(Math.abs(joint.distanceTo(root)-.323)<.00001)
   assert.ok(Math.abs(joint.distanceTo(end)-.323)<.00001)
 }
 const g={x:0,z:50,a:0,time:0},camera=new T.PerspectiveCamera(46,1,.1,120),scene=new T.Scene()
 initSandbox(g);equip(g,25);g.turn=1;g.v=40;g.throttle=1
 const render=driverRig(scene,g)
 camera.position.set(g.x,1.2,g.z+4);camera.updateMatrixWorld()
 for(let i=0;i<130;i++){
  if(i===40){assert.ok(g.character.bank<-.25);g.turn=0}
  g.time+=dt;poseTick(g,dt)
  assert.ok(render(camera,false,false)>0)
  assert.ok(render.matrices.every(Number.isFinite))
 }
 assert.ok(Math.abs(g.character.bank)<.0001)
})
test('Near local and remote pedestrians animate independent carry gestures with finite transforms',()=>{
 const model=dressedModel(new T.Scene())
 const p={x:0,z:0,speed:1.6,angle:0,slim:1,carry:0,talk:0,wave:0,look:0}
 for(let i=0;i<160;i++)for(const id of [0,47,48,53]){
   p.carry=id%4;p.wave=.5+.5*Math.cos(i*.1);p.talk=i<40?1:0;p.phone=1
   p.umbrella=i>90;p.z=-i*dt*p.speed+id*27
   model.show(p.x,.16,p.z,0,p.slim,false,0x777777,0x654321,0x111111,1)
   poseWalker(model,p,id,i*dt)
   assert.ok(model.matrices.every(Number.isFinite))
 }
})

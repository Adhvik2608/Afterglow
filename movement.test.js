import assert from 'node:assert/strict'
import test from 'node:test'
import * as T from 'three'
import {gaitState,plantFeet} from './gait.js'
import {driverRig} from './character-rig.js'
import {createDrive} from './roam-drive.js'
import {initSandbox,equip} from './sandbox.js'
import {convoyFleet} from './net-meet.js'
import {PeerPool} from './net-state.js'
import {fleet,shell} from './roam-cars.js'
import {heightAt} from './terrain.js'

test('Cadence follows distance across frame rates, while stance shortens into a sprint',()=>{
 for(const hz of [30,60,120]){
  let last=0,lastStance=1
  for(const speed of [1.45,4.5,9]){
   const state=gaitState()
   let cycles=0,contacts=0
   for(let n=0;n<=hz*6;n++){
    const previous=state.phase
    plantFeet(state,1/hz,0,-n*speed/hz,0,speed,1,false,true,false)
    if(n<=hz)continue
    cycles+=state.phase-previous+(state.phase<previous?1:0)
    contacts+=+state.feet[0].plant
   }
   const steps=cycles*120/5,stance=contacts/(hz*5)
   assert.ok(steps>last&&steps>95&&steps<280)
   assert.ok(stance<lastStance&&stance>.19)
   last=steps;lastStance=stance
   for(let i=0;i<hz;i++)plantFeet(state,1/hz,state.lastX,state.lastZ,0,0,1,false,true,false)
   assert.ok(state.blend<.001&&state.run<.001&&state.sprint<.001)
   assert.ok(state.feet.every(f=>Math.abs(f.y-.074)<.001))
  }
 }
})
test('Crossing the heading wrap preserves ankle yaw and fixed stance anchors',()=>{
 const p=gaitState()
 for(let i=0;i<7;i++){
   const a=Math.PI-.05+.015*i
   plantFeet(p,1/60,0,.022*i,Math.atan2(Math.sin(a),Math.cos(a)),1.32,1,false,true,false)
   const f=p.feet[0]
   if(i){
     assert.ok(f.plant&&Math.abs(f.turn)<.09)
     assert.ok(Math.abs(f.anchorZ-(.022*i+Math.sin(a)*f.x+Math.cos(a)*f.z))<1e-6)
   }
 }
})
test('Each foot follows sloped pavement without pulling a rooftop walker down to street level',()=>{
 const g={x:0,z:576,a:0,time:0},scene=new T.Scene(),camera=new T.PerspectiveCamera(55,1,.1,300)
 initSandbox(g);g.walking=true
 const rig=driverRig(scene,g),p=g.character,actor=scene.children[0]
 for(const driver of [0,1]){
   g.driver=driver
   const scale=g.drivers[driver].build?.968:1.033
   for(const floor of [heightAt(g.x,g.z),19]){
     p.floorY=floor;p.mode='Idle'
     plantFeet(p.gait,1/60,g.x,g.z,0,0,scale,false,true,!!g.drivers[driver].build)
     camera.position.set(g.x,floor+1.5,g.z+4);camera.updateMatrixWorld()
     assert.ok(rig(camera,false,false))
     actor.updateMatrixWorld()
     for(let i=0;i<2;i++){
       const sole=new T.Vector3().fromArray(rig.matrices,(10+i)*16+12)
       sole.y-=.074;sole.applyMatrix4(actor.matrixWorld)
       const y=floor===19?floor:heightAt(sole.x,sole.z)
       assert.ok(Math.abs(sole.y-y)<.0001)
     }
   }
 }
})
function riderMesh(mesh){
 return mesh.geometry?.attributes?.finish?.array.includes(16)
}
test('The whole traffic bike batch has seated riders, including at a stop',()=>{
 const scene=new T.Scene(),g=createDrive('racer',{assist:'partial'}).g
 const previous=globalThis.document
 try{
   const ctx={fillRect(){},fillText(){},arc(){},fill(){},beginPath(){},putImageData(){},
     createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),createRadialGradient:()=>({addColorStop(){}})}
   globalThis.document={createElement:()=>({getContext:()=>ctx})}
   for(let i=0;i<60;i++)Object.assign(g.traffic[i],{x:g.x+2,z:g.z+1+i,a:0,v:i-5,alive:true})
   fleet(scene,g)(new T.PerspectiveCamera(),0)
   const bikes=scene.children.filter(riderMesh)
   assert.equal(bikes.length,1)
   const mesh=bikes[0],geo=mesh.geometry
   assert.equal(mesh.count,10)
   geo.computeBoundingBox()
   assert.ok(geo.boundingBox.max.y>1.6&&geo.index.count/3<2500)
   assert.equal(geo.attributes.state.getY(0),0)
   for(let i=1;i<mesh.count;i++)assert.ok(geo.attributes.state.getY(i)>0)
   assert.ok(mesh.instanceMatrix.array.every(Number.isFinite))
   const own=shell(0,'bike',25)
   assert.ok(!riderMesh({geometry:own}),'the animated local driver should not be duplicated')
   own.dispose()
 }finally{if(previous===undefined)delete globalThis.document;else globalThis.document=previous}
})
test('Remote bikes carry a rider on every profile, hide it only on foot, and remount without a second instance',()=>{
 for(const level of [0,1,2]){
  const scene=new T.Scene(),pool=new PeerPool(),remote=convoyFleet(scene,level)
  const g={x:0,z:0,time:0,rain:0,day:1},q={level,instances:0}
  const peer=pool.list[0]
  Object.assign(peer,{id:25,show:true,x:0,z:5,v:15,wx:2,wz:5,wy:0})
  const bikes=scene.children.find(riderMesh)
  assert.ok(bikes)
  for(const walk of [false,true,false]){
    peer.walk=walk
    remote.draw(pool,g,q,false)
    assert.equal(bikes.count,1)
    assert.equal(bikes.geometry.attributes.state.getY(0)<0,walk)
  }
  remote.dispose()
  assert.equal(scene.children.length,0)
 }
})

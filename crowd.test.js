import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {createDrive} from './roam-drive.js'
import {updateCrowd} from './city-traffic.js'
import {pedestrians} from './traffic-people.js'
test('Broadway pedestrians are diverse, respond in pairs, retain fixed capacity and fully hide at zero density',()=>{
 const g=createDrive('racer',{assist:'partial'}).g
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(64,1.5,.1,256)
 camera.position.set(g.x,2,g.z+6);camera.updateMatrixWorld()
 const draw=pedestrians(scene,g),q={level:2}
 const capacity=scene.children.length
 let sawPair=false,sawPhone=false
 g.cpuPressure=0;g.density=100;g.qualityLevel=2
 const styles=new Set()
 for(let i=0;i<750;i++){
  g.frame++;g.time+=1/60;g.rain=i<200?1:0
  updateCrowd(g,1/60)
  if(i%15===0)draw(q,false,camera)
  for(const p of g.crowd){
   if(p.social)sawPair=true
   if(p.phone>.7)sawPhone=true
   styles.add([p.jacket,p.hair,p.skin,p.stature].join(':'))
   assert.ok(Number.isFinite(p.x+p.z+p.angle+p.foot+p.speed))
  }
 }
 assert.equal(g.walkers,48)
 assert.ok(styles.size>=40&&sawPair&&sawPhone)
 assert.equal(scene.children.length,capacity)
 for(const mesh of scene.children)if(mesh.isInstancedMesh){
   assert.ok(mesh.count<=mesh.instanceMatrix.count)
   assert.ok(mesh.instanceMatrix.array.every(Number.isFinite))
 }
 g.cpuPressure=3;updateCrowd(g,1/60);assert.equal(g.walkers,10)
 g.density=0;updateCrowd(g,1/60);assert.equal(g.walkers,0)
 assert.equal(draw(q,false,camera),0)
 assert.ok(scene.children.every(m=>!m.isMesh||!m.visible))
})

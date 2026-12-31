import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {sight,inside,staticView} from './river-visibility.js'

test('Phone and desktop view envelopes retain visible geometry through orbit, roll, zoom and elevation',()=>{
 for(const aspect of [.48,1.44,2.3])for(const yaw of [0,-1,1.9,3.14])for(const pitch of [-1.39,-.2,0,.6]){
   const cam=new T.PerspectiveCamera(66,aspect,.1,900)
   cam.rotation.set(pitch,yaw,.08,'YXZ');cam.position.set(8120,5,281)
   cam.updateMatrixWorld()
   const cone=sight({},cam)
   for(const x of [-1,0,1])for(const y of [-1,0,1]){
     const point=new T.Vector3(x,y,.999).unproject(cam)
     assert.ok(inside(cone,point.x,point.z,0))
   }
 }
})
test('Culling restores transforms and paired colours after camera reversal and streaming',()=>{
 const cam=new T.PerspectiveCamera(50,2,.1,900)
 const mesh=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshBasicMaterial(),3)
 for(let i=0;i<3;i++){
   mesh.setMatrixAt(i,new T.Matrix4().makeTranslation(0,0,100*(i-1)))
   mesh.setColorAt(i,new T.Color(i,.5,0))
 }
 const view=staticView([[mesh,2]])
 view.capture();cam.updateMatrixWorld();view.draw(cam,false)
 assert.equal(mesh.count,2)
 const ver=mesh.instanceMatrix.version
 cam.position.z=3;cam.updateMatrixWorld();view.draw(cam,false)
 assert.equal(mesh.instanceMatrix.version,ver)
 cam.rotation.y=Math.PI;cam.updateMatrixWorld();view.draw(cam,false)
 assert.equal(mesh.count,2);assert.equal(mesh.instanceMatrix.array[30],100);assert.equal(mesh.instanceColor.array[3],2)
 view.draw(cam,true)
 assert.equal(mesh.count,3);assert.equal(mesh.instanceMatrix.array[14],-100)
 mesh.count=1;view.capture();view.draw(cam,false);assert.equal(mesh.count,0)
 view.draw(cam,true);assert.equal(mesh.count,1)
})

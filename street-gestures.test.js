import test from 'node:test'
import assert from 'node:assert/strict'
import {poseWalker,streetMotion} from './gait.js'

function pedestrian(){
 const bones=[],joints=[]
 const model={mesh:{scale:{y:1}},
   local(i,x,y,z,pitch,yaw,roll){bones[i]={x,y,z,pitch,yaw,roll}},
   link(i,root,end,length){
     assert.ok(Math.abs(root.distanceTo(end)-length)<.00001)
     joints[i]=end.clone()
   }}
 const p={x:0,z:0,speed:0,angle:0,slim:0,talk:0,wave:0,look:0}
 let frame=0
 function step(rain=0){
   const t=frame++/60
   streetMotion(p,2,t,rain)
   return poseWalker(model,p,2,t)
 }
 return {p,step,bones,joints}
}
test('Street reactions bend the knees, guard the face and recover over planted feet',()=>{
 const {p,step,bones,joints}=pedestrian()
 for(let i=0;i<30;i++)step()
 const hip=bones[12].y,head=bones[1].y
 p.brace=p.startle=p.panic=1;p.look=-.61
 for(let i=0;i<30;i++)step()
 assert.ok(bones[12].y<hip-.15&&bones[1].y<head-.19)
 assert.ok(joints[4].y>1.1&&joints[5].y>1.23)
 assert.ok(bones[1].yaw<-.43)
 for(const i of [10,11])assert.ok(Math.abs(bones[i].y-.074)<.001)
 p.startle=p.brace=p.panic=0
 for(let i=0;i<72;i++)step()
 assert.ok(Math.abs(hip-bones[12].y)<.01&&joints[5].y<.84)
})
test('Lateral avoidance lifts feet even before the forward route resumes',()=>{
 const {p,step,bones}=pedestrian()
 step()
 let lifted=0
 for(let i=0;i<48;i++){
   p.x+=.024
   step()
   lifted=Math.max(lifted,bones[10].y,bones[11].y)
 }
 assert.ok(lifted>.15)
 assert.ok(bones[0].roll<-.035)
})
test('Rain shielding leaves the carrying hand down and never steals an umbrella grip',()=>{
 const {p,step,joints}=pedestrian()
 p.carry=1
 let high=0
 for(let i=0;i<480;i++){
   step(1)
   high=Math.max(high,joints[5].y)
   assert.ok(joints[4].y<.8)
 }
 assert.ok(high>1.55)
 p.umbrella=true
 for(let i=0;i<240;i++){
   step(1)
   assert.ok(joints[5].y>1.21&&joints[5].y<1.32)
 }
})
test('Outdoor runner retains the stance anchors through repeated motion and arm swings',()=>{
 const {p,step,joints}=pedestrian()
 p.speed=4.1;p.brace=.71
 let last=0,planted=false,contacts=0,high=-1,low=1
 for(let i=0;i<390;i++){
   p.z-=p.speed/60
   const state=step(),f=state.feet[0],z=f.z+p.z
   if(i>60&&f.plant&&planted){
     contacts++
     assert.ok(Math.abs(z-last)<.00001)
   }
   high=Math.max(high,joints[5].z);low=Math.min(low,joints[5].z)
   last=z;planted=f.plant
 }
 assert.ok(contacts>60&&high-low>.51)
})

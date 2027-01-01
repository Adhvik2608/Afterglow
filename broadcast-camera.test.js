import {broadcastCamera,cameraPlan} from './broadcast-camera.js'
import {selectRoute,V,pointTo,yaw,pitch,roll} from './circuit.js'
import {venues} from './tracks.js'
import {Euler,PerspectiveCamera} from 'three'
import test from 'node:test'
import assert from 'node:assert/strict'
const ids=['vesper','city',...venues.map(v=>v.id)]
const car=()=>({s:0,x:-1.85,grid:[{turn:0}],v:60,time:0})
test('F1 Special keeps both live shots framed, including the lap seam, on all nine circuits',()=>{
 const camera=new PerspectiveCamera(45,1,.05,1200),draw=broadcastCamera(),p=V(),center=V(),attitude=new Euler()
 const prev=V(),rot=camera.quaternion.clone()
 for(const id of ids){
   const route=selectRoute(id==='city',id)
   for(const aspect of [.8,16/9]){
     camera.aspect=aspect
     const g=car()
     let prior=-100,station=-100,weight=1,handoffs=0
     for(let i=0;i<route.L+10;i++){
       g.s=i;g.time+=1/60;g.x=8*Math.sin(i*.017);g.grid[0].turn=Math.sin(i*.015)*.6
       const e=draw(camera,g,1/60,aspect)
       camera.updateProjectionMatrix()
       if(i&&e.station!==station){
         assert.equal(e.station,station+1)
         assert.ok(weight===1&&e.blend<.05&&!e.outgoing)
         handoffs++
       }else if(i)assert.ok(e.blend>=weight&&e.blend<=1)
       if(i&&prior!==e.rendered)assert.ok(e.blend<1||weight>.92)
       if(prior===e.rendered){
         assert.ok(prev.distanceTo(camera.position)<.7,id+' mount jump')
         assert.ok(camera.quaternion.angleTo(rot)<.26,id+' vertical flip')
       }
       station=e.station;prior=e.rendered;weight=e.blend
       prev.copy(camera.position);rot.copy(camera.quaternion)
       pointTo(center,i,g.x,.012)
       attitude.set(pitch(i),yaw(i)-g.grid[0].turn*.12,roll(i),'YXZ')
       for(let j=0;j<8;j++){
         p.set(j&1?1.1:-1.1,j&4?1.13:0,j&2?2.76:-2.76).applyEuler(attitude).add(center).project(camera)
         assert.ok(Math.abs(p.x)<.89&&Math.abs(p.y)<.78&&p.z<1&&p.z> -1,id+' lost a wing')
       }
     }
     assert.equal(handoffs,cameraPlan().length)
   }
 }
})
test('The first trackside camera stays put as the car approaches, passes and recedes',()=>{
 selectRoute(false)
 const camera=new PerspectiveCamera(),g=car(),draw=broadcastCamera(),first=cameraPlan()[0]
 const anchor=V(),eye=V(),axis=V(),lens=[]
 for(let i=0;i<=Math.round(first.s)*2;i++){
   g.s=i;draw(camera,g,1/60,16/9)
   if(!i)anchor.copy(camera.position)
   assert.ok(camera.position.distanceTo(anchor)<.01)
   if(i===0||i===Math.round(first.s)||i===Math.round(first.s)*2){
     camera.getWorldDirection(axis)
     lens.push({angle:axis.z,fov:camera.fov})
   }
 }
 assert.ok(lens[0].angle>.8&&Math.abs(lens[1].angle)<.23&&lens[2].angle<-.8)
 assert.ok(lens[1].fov>lens[0].fov*2&&lens[1].fov>lens[2].fov*2)
 const low=camera.position.y
 g.brake=1;g.grid.push({s:g.s+1,x:1,v:60})
 for(let i=0;i<80;i++)draw(camera,g,1/60,16/9)
 assert.ok(camera.position.y>low+1.6&&camera.fov>lens[2].fov)
 draw(null,null);g.stable=true
 draw(camera,g,1/60,16/9);eye.copy(camera.position)
 for(let i=0;i<80;i++)draw(camera,g,1/60,16/9)
 assert.ok(camera.position.distanceTo(eye)<.001)
})
test('One timed dissolve per pass, independent of frame rate. No stale image after a view change or restart',()=>{
 selectRoute(true)
 for(const hz of [24,30,60,120]){
   const draw=broadcastCamera(),g=car(),camera=new PerspectiveCamera()
   g.s=cameraPlan()[0].end-.1
   draw(camera,g,1/hz,16/9)
   const weights=[],both=new Set()
   for(let j=0;j<hz*.45;j++){
     g.s+=g.v/hz
     const edit=draw(camera,g,1/hz,16/9)
     if(edit.blend<1){weights.push(edit.blend);both.add(edit.rendered)}
   }
   assert.equal(both.size,2)
   assert.ok(weights.length/hz>.13&&weights.length/hz<.24)
   assert.ok(weights.every((v,i)=>!i||v>weights[i-1]))
   g.s=0;assert.equal(draw(camera,g,1/hz,16/9).blend,1)
   g.s=cameraPlan()[0].end-.01;draw(camera,g,1/hz,16/9);g.s+=.02
   assert.ok(draw(camera,g,1/hz,16/9).blend<1)
   draw(null,null);assert.equal(draw(camera,g,1/hz,16/9).blend,1)
 }
})
test('High-speed fly-bys near the rail never reverse station order during a brief braking correction',()=>{
 const draw=broadcastCamera(),g=car(),camera=new PerspectiveCamera()
 for(const id of ids){
   selectRoute(id==='city',id)
   const end=cameraPlan()[0].end
   g.s=end-.15;g.v=92
   draw(camera,g,1/60,.56)
   for(let j=0;j<60;j++){
     g.s=end+.33*Math.cos(j*.6)
     const edit=draw(camera,g,1/60,.56)
     assert.equal(edit.station,1)
     if(j>24)assert.equal(edit.blend,1)
   }
 }
})

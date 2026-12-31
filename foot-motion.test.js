import test from 'node:test'
import assert from 'node:assert/strict'
import {makeCharacter,locomotion,gesture,clearPose} from './character-state.js'
import {gradePace} from './foot-motion.js'

function outside(){
 return {a:0,x:0,z:0,speed:0,v:0,rain:0,drivers:[{build:0}],driver:0,walking:true,
    park:{a:0,x:60,z:60},vehicle:{shape:'sedan'},character:{...makeCharacter(),yaw:0}}
}
function run(g,hz,seconds,sprint=false){
 for(let n=0;n<hz*seconds;n++)locomotion(g,1/hz,1,0,0,sprint)
}
test('Integrated stride and stopping distance converge over 30, 60 and 120 Hz',()=>{
 for(const sprint of [false,true]){
   const travel=[],stopping=[]
   for(const hz of [30,60,120]){
     const g=outside()
     run(g,hz,1.5,sprint)
     assert.equal(g.speed,sprint?9:4.5)
     travel.push(-g.z)
     const start=g.z
     locomotion(g,1/hz,0,0,0,false)
     assert.ok(g.speed>0)
     for(let n=1;n<hz;n++)locomotion(g,1/hz,0,0,0,false)
     stopping.push(start-g.z)
     assert.equal(g.speed,0)
     assert.ok(Math.abs(start-g.z-(sprint?1.73:.47))<.03)
   }
   for(const trials of [travel,stopping])assert.ok(Math.max(...trials)-Math.min(...trials)<.002)
 }
})
test('Wet traction lengthens braking, tight turns consume speed and velocity cannot pivot instantly',()=>{
 const g=outside(),wet=outside()
 run(g,60,1,true);run(wet,60,1,true)
 wet.rain=1
 for(let i=0;i<60;i++){
   locomotion(g,1/60,0,0,0,false)
   locomotion(wet,1/60,0,0,0,false)
 }
 assert.ok(g.z-wet.z>.12)
 run(g,60,1,true)
 const p=g.character
 p.yaw=Math.PI/2
 const z=g.z
 locomotion(g,1/60,1,0,0,true)
 assert.ok(g.z<z-.14&&g.v<9)
 assert.ok(g.a>0&&g.a<Math.PI*3/60)
 assert.ok(Math.atan2(p.vx,-p.vz)<g.a)
 run(g,60,1,true)
 assert.ok(p.vx>8.95&&Math.abs(p.vz)<.01)
 clearPose(g)
 assert.equal(p.vx,0);assert.equal(p.vz,0);assert.equal(p.sideLoad,0)
})
test('Release in flight retains momentum and the landing response scales with drop speed',()=>{
 const g=outside(),p=g.character
 run(g,60,1,true);gesture(g,'jump')
 while(!p.height)locomotion(g,1/60,1,0,0,true)
 const start=g.z
 let high=p.height
 for(let n=0;n<60&&!p.land;n++){
   locomotion(g,1/60,0,0,0,false)
   high=Math.max(high,p.height)
 }
 assert.ok(high>1.39&&high<1.42)
 assert.ok(start-g.z>6.4&&p.land>0)
 const drop=outside(),d=drop.character
 d.floorY=9;drop.surfaces={probe:()=>({floor:0,above:Infinity,wall:-Infinity,water:false})}
 for(let n=0;n<60;n++)locomotion(drop,1/60,0,0,0,false)
 assert.ok(Math.abs(d.floorY-(9-9.81/2))<.0001)
 for(let n=0;n<40&&!d.land;n++)locomotion(drop,1/60,0,0,0,false)
 assert.equal(d.floorY,0)
 assert.ok(d.impact>p.impact&&d.landTime>p.landTime)
})
test('Grade response assists shallow descents but slows steep slopes and always permits progress',()=>{
 assert.equal(gradePace(0),1)
 assert.ok(gradePace(-.15)>1&&gradePace(.15)<1)
 assert.ok(gradePace(-.82)<1)
 for(const slope of [-10,-1,-.5,.5,1,10])assert.ok(gradePace(slope)>.3)
})

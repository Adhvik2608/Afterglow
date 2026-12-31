import test from 'node:test'
import assert from 'node:assert/strict'
import {createDrive} from './roam-drive.js'
import {buildCity} from './roam-city.js'
import {missionMode,relocate,action} from './sandbox.js'
import {gesture} from './character-state.js'
import {outskirtsHeight} from './outskirts.js'
import {LIMIT} from './districts.js'
const dt=1/60,noop=()=>{},run=new Set(['KeyW','ShiftLeft']),rest=new Set()
function city(t){
 const {g,step}=createDrive('pro',{assist:'partial'})
 t.after(()=>g.activity.dispose())
 buildCity(null,g.surfaces)
 g.density=0;missionMode(g,'Cruise')
 const p=g.character
 function tick(keys=run){
   step(dt,keys,noop)
   assert.ok(Number.isFinite(g.x+g.z+p.height+p.floorY))
 }
 function start(x,z,a){
   assert.ok(relocate(g,x,z,a,true))
   action(g,'KeyF')
   for(let i=0;i<26;i++)step(dt,rest,noop)
   assert.ok(g.walking&&!p.entry)
 }
 return {g,p,tick,start}
}

test('A driver can climb from a street onto the downtown tower, mantle the roof and fall off the far edge',t=>{
 const {g,p,start,tick}=city(t)
 start(66,398,Math.PI)
 const modes=new Set()
 let high=0,roof=false,fell=false
 for(let i=0;i<1800;i++){
   tick()
   high=Math.max(high,p.floorY)
   modes.add(p.mode)
   if(p.floorY>110&&!p.gripWall&&!p.mantleTime&&p.mode==='Sprint')roof=true
   if(roof&&p.mode==='Fall'&&p.floorY<high-10)fell=true
 }
 assert.ok(modes.has('Climb')&&modes.has('Mantle')&&modes.has('Fall'))
 assert.ok(high>110&&roof&&fell)
 assert.ok(g.z>475&&g.walking)
})
test('A paused climber can hang, drop to a lower level, and recover without a midair jump',t=>{
 const {g,p,start,tick}=city(t)
 start(66,398,Math.PI)
 for(let i=0;i<1200&&!(p.gripWall&&p.floorY>30);i++)tick()
 assert.ok(p.gripWall)
 const held=[g.x,g.z,p.floorY]
 for(let i=0;i<120;i++)tick(rest)
 assert.deepEqual([g.x,g.z,p.floorY],held)
 gesture(g,'jump')
 assert.ok(!p.height&&!p.anticipate)
 gesture(g,'crouch')
 tick(rest)
 assert.equal(p.mode,'Fall')
 assert.ok(!p.gripWall&&p.fallSpeed>0)
 gesture(g,'jump')
 assert.ok(!p.height&&!p.anticipate)
 for(let i=0;i<160;i++)tick(rest)
 assert.ok(p.floorY<held[2]-10&&p.floorY>=0)
 assert.equal(p.floorY,g.surfaces.probe(g.x,g.z,p.floorY).floor)
 assert.equal(p.mode,'Idle')
})
test('A continuous run spans the city core, with a climb, high roof, fall and ground landing',t=>{
 const {g,p,start,tick}=city(t)
 start(66,0,Math.PI)
 let peak=0,fallen=false,landed=false
 for(let i=0;i<2500;i++){
   tick()
   peak=Math.max(peak,p.floorY)
   if(peak>110&&p.mode==='Fall'&&p.floorY<peak-12)fallen=true
   if(fallen&&!p.fallSpeed&&p.floorY<.5)landed=true
 }
 assert.ok(peak>110&&fallen&&landed&&g.z>132)
})
test('The former four city limits are open to walking in both directions',t=>{
 const {g,p,start,tick}=city(t)
 for(let i=0;i<4;i++){
   const a=i*Math.PI/2,x=Math.sin(a),z=-Math.cos(a)
   start(x*(LIMIT-6),z*(LIMIT-6),a)
   for(let j=0;j<180;j++)tick()
   assert.ok(g.x*x+g.z*z>LIMIT+15)
   assert.ok(Math.abs(p.floorY-outskirtsHeight(g.x,g.z))<.002)
   p.yaw=a+Math.PI
   for(let j=0;j<220;j++)tick()
   assert.ok(g.x*x+g.z*z<LIMIT)
 }
})
test('Walking from the city to a distant island crosses water, returns to land and leaves traffic behind',t=>{
 const {g,p,start,tick}=city(t)
 start(6594,0,Math.PI/2)
 g.density=20
 let wet=0,landed=false,sawTraffic=false
 for(let i=0;i<3200;i++){
   tick()
   sawTraffic||=g.count>0
   if(p.mode==='Swim'){
     wet++
     assert.ok(p.floorY<-.87)
   }
   if(wet&&p.mode!=='Swim'&&p.floorY>4)landed=true
 }
 assert.ok(sawTraffic&&wet>300&&landed)
 assert.ok(g.x>LIMIT+300&&g.walking)
 assert.equal(g.count,0)
 assert.ok(g.traffic.every(car=>!car.alive))
})

test('Sprinting into either café chair stops the walker, then reversing clears the backrest',t=>{
 const {g,p,start,tick}=city(t)
 start(5,75,0)
 for(const [x,z] of [[13.52,74.67],[15.28,56.62]])for(const sign of [-1,1]){
   g.x=x;g.z=z+sign*3.35;g.a=p.yaw=sign===1?0:Math.PI
   p.floorY=.148;p.height=p.fallSpeed=p.up=g.speed=g.v=0
   for(let i=0;i<72;i++)tick()
   const range=(g.z-z)*sign
   assert.ok(range>1.39&&range<1.51,'Stopped at '+range+' m')
   assert.ok(g.v<.02&&!p.gripWall)
   tick(new Set(['KeyS']))
   for(let i=0;i<9;i++)tick(new Set(['KeyS']))
   assert.ok((g.z-z)*sign>range+.08)
   assert.ok(Math.abs(g.x-x)<.01)
 }
})

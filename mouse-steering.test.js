import assert from 'node:assert/strict'
import test from 'node:test'
import {RaceInput} from './controls.js'
import {createDrive} from './roam-drive.js'
import {missionMode} from './sandbox.js'
import {advance,initRace,selectRoute} from './track.js'
import {validateOptions} from './settings-schema.js'
import {walkInput} from './walk-input.js'
const dt=1/60,ignore=()=>{}
const opts=()=>validateOptions({assist:'off',mouseSteering:true})
test('Equal travel gives equal steering across event rates, eases back, and scales at speed',()=>{
 const k=new RaceInput(),m=k.mouse,s=opts()
 function sweep(v,n,gain=1){
   m.reset()
   for(let i=0;i<n;i++)m.push(80/n)
   return m.tick(dt,{v},k,{...s,mouseSteerGain:gain})
 }
 const x=sweep(7,1)
 assert.ok(x>.35&&x<.6);assert.equal(x,sweep(7,64));assert.ok(sweep(7,1,1.5)>x)
 assert.ok(sweep(50,20)<x)
 let last=m.axis
 for(let i=0;i<48;i++){
   const now=m.tick(dt,{v:50},k,s)
   assert.ok(now>=0&&now<=last&&last-now<.08);last=now
 }
 assert.equal(last,0)
 m.push(1);assert.equal(m.tick(dt,{v:3},k,s),0)
})
test('Keyboard, touch, pad, pause, mode changes and focus loss discard stored steering',()=>{
 const k=new RaceInput(),m=k.mouse,s=opts(),g={v:20}
 const tick=()=>m.tick(dt,g,k,s)
 for(const key of ['KeyA','KeyD','ArrowLeft','ArrowRight']){
   m.push(110);assert.ok(tick()>0)
   k.add(key);m.push(105);assert.equal(tick(),0);m.push(100);k.delete(key);assert.equal(tick(),0)
 }
 for(const key of ['touchX','steer']){
   k[key]=-.3;m.push(22);assert.equal(tick(),0);k[key]=0;assert.equal(tick(),0)
 }
 for(const key of ['walking','room','garage','photo','handOpen','netMenu','auto','cameraCut','radial']){
   m.push(80);g[key]=true;assert.equal(tick(),0);g[key]=false;assert.equal(tick(),0)
 }
 m.push(130);k.clear();assert.equal(tick(),0)
 m.push(130);s.mouseSteering=false;assert.equal(tick(),0)
 s.mouseSteering=true;assert.equal(tick(),0)
})
test('Both wheel directions change real heading and position at 7, 24 and 52 m/s',()=>{
 for(const v of [7,24,52])for(const sign of [-1,1]){
   const s=opts(),k=new RaceInput(),{g,step}=createDrive('pro',s)
   try{
     missionMode(g,'Cruise');g.density=0;g.clock='Day';g.rain=0;step(dt,k,ignore)
     g.cameraCut=false;g.speed=g.v=v
     const x=g.x,a=g.a,yaw=g.lookYaw
     let prev=0
     for(let j=0;j<59;j++){
       if(j<9)k.mouse.push(sign*95/9)
       k.mouse.tick(dt,g,k,s);step(dt,k,ignore)
       assert.ok(Math.abs(g.turn-prev)<.09);prev=g.turn
     }
     assert.ok(sign*(g.x-x)>.4&&sign*(g.a-a)>.06)
     assert.equal(g.lookYaw,yaw);assert.ok(Math.abs(g.turn)<.003)
     assert.ok(!g.impact)
   }finally{g.activity.dispose()}
 }
})
test('Circuit wheel input moves the car both ways and is immediately overridable',()=>{
 selectRoute(true)
 for(const sign of [1,-1]){
   const g=initRace(false,1,'pro',true),s=opts(),k=new RaceInput()
   g.time=0;k.add('KeyW')
   function step(){k.mouse.tick(dt,g,k,s);advance(g,dt,k,k,ignore)}
   for(let i=0;i<32;i++)step()
   const x=g.x
   k.mouse.windowMove(240,1200);k.mouse.windowMove(240+sign*112,1200)
   for(let i=0;i<12;i++)step()
   assert.ok(sign*g.turn>.1&&sign*(g.x-x)>0)
   k.add(sign>0?'KeyA':'KeyD')
   for(let i=0;i<9;i++)step()
   assert.ok(sign*g.turn<-.35)
 }
})
test('Mouse drives wheels without spinning the camera. Right-drag and walking still look around',()=>{
 const k=new RaceInput(),s=opts(),g={v:16,character:{yaw:0}},events=new EventTarget(),surface=new EventTarget(),veil={hidden:true}
 const cls={toggle(){},remove(){}}
 Object.assign(globalThis,{innerWidth:1200,innerHeight:800,window:events,matchMedia:()=>({matches:false}),
   MutationObserver:class{observe(){}disconnect(){}},document:Object.assign(new EventTarget(),{
     body:{append(){},classList:cls},querySelector(){return null},getElementById(){return veil},
     createElement(){return {contains:()=>false,classList:cls,setAttribute(){},remove(){},firstElementChild:{style:{}},lastElementChild:{}}}
   })})
 const ctl=walkInput(g,{}, {domElement:surface},s,k.mouse)
 const send=(name,x,button=0)=>{const e=new Event(name);Object.defineProperty(e,'target',{value:surface})
   Object.assign(e,{clientX:x,clientY:310,pointerId:1,pointerType:'mouse',button,buttons:0});events.dispatchEvent(e)}
 const tick=()=>k.mouse.tick(dt,g,k,s)
 try{
   for(const look of [true,false]){
     s.hoverLook=look;ctl.update();g.lookYaw=0
     send('mousemove',100);send('mousemove',210)
     assert.ok(tick()>.25);assert.equal(g.lookYaw,0)
     send('pointerdown',210,2);send('pointermove',310,2);send('pointerup',310,2)
     assert.equal(tick(),0);assert.equal(g.lookYaw,.5)
     send('mousemove',340);send('mousemove',200);assert.ok(tick()<0)
     events.dispatchEvent(new Event('blur'));assert.equal(tick(),0)
     send('mousemove',290);send('mousemove',200);assert.ok(tick()<0)
     veil.hidden=false;ctl.update();veil.hidden=true;ctl.update();assert.equal(tick(),0)
   }
   s.hoverLook=true;g.walking=true;ctl.update();send('mousemove',100);send('mousemove',200)
   assert.equal(g.character.yaw,.5);assert.equal(tick(),0)
   g.walking=false;s.mouseSteering=false;ctl.update();send('mousemove',100);send('mousemove',200)
   assert.equal(g.lookYaw,1);assert.equal(tick(),0)
 }finally{ctl.dispose()}
})

import {test} from 'node:test'
import assert from 'node:assert/strict'
import {walkInput} from './walk-input.js'
test('Free look equals drag at speed, indoors and on foot with no idle drift or menu jumps',t=>{
 const target=new EventTarget(),surface=new EventTarget(),veil={hidden:true}
 const cls={toggle(){},remove(){}}
 Object.assign(globalThis,{innerWidth:1200,innerHeight:800,window:target,matchMedia:()=>({matches:false}),
   MutationObserver:class{observe(){}disconnect(){}},document:Object.assign(new EventTarget(),{
    body:{append(){},classList:cls},querySelector(){return null},getElementById(){return veil},
    createElement(){return {contains:()=>false,classList:cls,setAttribute(){},remove(){},firstElementChild:{style:{}},lastElementChild:{}}}
   })})
 const g={speed:56,a:0,character:{yaw:0}},settings={hoverLook:true}
 let room=0
 const ctl=walkInput(g,{look:dx=>room+=dx},{domElement:surface},settings)
 const send=(name,x)=>{const e=new Event(name);Object.defineProperty(e,'target',{value:surface})
 Object.assign(e,{clientX:x,clientY:320,pointerType:'mouse',pointerId:1,buttons:0,button:0});target.dispatchEvent(e)}
 for(const mode of [0,1,2]){
  g.walking=mode>0;g.room=mode===2;ctl.update()
  const value=()=>g.room?room/200:g.walking?g.character.yaw:g.lookYaw
  send('mousemove',200);send('mousemove',300);assert.equal(value(),.5)
  for(let i=0;i<90;i++)ctl.tick(1/60)
  assert.equal(value(),.5)
  send('pointerdown',300);send('pointermove',400);send('pointerup',400);assert.equal(value(),1)
  g.handOpen=true;ctl.update();send('mousemove',450);g.handOpen=false;ctl.update()
  send('mousemove',600);assert.equal(value(),1)
 }
 // No pointer lock API in this harness, as in embedded browsers.
 send('pointerdown',600);send('pointerup',600)
 assert.match(g.alert,/WINDOW LOOK/)
 send('mousemove',600);send('mousemove',650);assert.equal(room,250)
 send('pointerdown',650);send('pointerup',650)
 assert.match(g.alert,/CURSOR FREE/)
 send('mousemove',650);send('mousemove',720);assert.equal(room,250)
 // Switch from explicitly released free look to drag and back via pause.
 for(const mode of [0,1,2]){
   g.walking=mode>0;g.room=mode===2
   const value=()=>g.room?room/200:g.walking?g.character.yaw:g.lookYaw
   const before=value()
   veil.hidden=false;settings.hoverLook=false;ctl.update();veil.hidden=true;ctl.update()
   send('mousemove',400);send('mousemove',490);assert.equal(value(),before)
   send('pointerdown',490);send('pointerup',490)
   send('mousemove',490);send('mousemove',590);assert.equal(value(),before)
   send('pointerdown',590);send('pointermove',690);send('pointerup',690)
   send('mousemove',690);send('mousemove',790);assert.equal(value(),before+.5)
   veil.hidden=false;settings.hoverLook=true;ctl.update();veil.hidden=true;ctl.update()
   send('mousemove',200);assert.equal(value(),before+.5)
   send('mousemove',100);assert.equal(value(),before)
 }
 send('pointerdown',720);send('pointerup',720)
 send('mousemove',720);send('mousemove',740);assert.equal(room,270)
 document.dispatchEvent(new Event('mouseleave'))
 send('mousemove',1199);send('mousemove',1198);assert.equal(room,269)
 send('pointerdown',1198);send('pointerup',1198)
 function lock(el){document.pointerLockElement=el;document.dispatchEvent(new Event('pointerlockchange'))}
 surface.requestPointerLock=()=>lock(surface);document.exitPointerLock=()=>lock(null)
 send('pointerdown',1198);send('pointerup',1198)
 assert.match(g.alert,/FREE LOOK/)
 for(let j=0;j<40;j++)target.dispatchEvent(Object.assign(new Event('mousemove'),{movementX:80,movementY:0}))
 assert.equal(room,3469)
 target.dispatchEvent(new Event('blur'));assert.equal(document.pointerLockElement,null)
 send('mousemove',5);assert.equal(room,3469)
 ctl.dispose()
})

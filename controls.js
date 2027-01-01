import {MouseSteering} from './mouse-steering.js'
import {axis} from './input-tuning.js'
const ignore=()=>{}
// Fixed-size control state. Button edges are handled separately from held inputs.
export class RaceInput {
 constructor(){
  this.mouse=new MouseSteering()
  this.device='keys';this.deadzone=.115;this.curve=this.gain=1
  this.raceGas=false;this.fingers=this.touchX=this.touchY=0
  this.mask=0;this.pad=0;this.previous=0;this.steer=this.throttle=this.brake=0
  this.assist='partial';this.connected=false;this.rumble=null;this.nextPulse=0
  this.pulse={startDelay:0,duration:80,strongMagnitude:0,weakMagnitude:0}
  this.wheel='buttons';this.transmission='auto';this.abs=this.tcs=this.stm=true;this.ffb=false
 }
 bit(k){
  switch(k){
   case 'KeyA':return 1
   case 'ArrowLeft':return 2
   case 'KeyD':return 4
   case 'ArrowRight':return 8
   case 'KeyW':return 16
   case 'ArrowUp':return 32
   case 'KeyS':return 64
   case 'ArrowDown':return 128
   case 'Space':return 256
   case 'ShiftLeft':return 512
   case 'ShiftRight':return 1024
   case 'KeyX':return 2048
   case 'KeyR':return 4096
   case 'KeyB':return 8192
   default:return 0
  }
 }
 add(k){this.device='keys';if(this.bit(k)&15)this.mouse.reset();this.mask|=this.bit(k)}
 delete(k){if(this.mask&this.bit(k)&15)this.mouse.reset();this.mask&=~this.bit(k)}
 has(k){return !!((this.mask|this.pad|this.fingers)&this.bit(k))}
 clear(){this.mouse.reset();this.resetThumb?.();this.raceGas=false;this.fingers=this.touchX=this.touchY=0;this.pad=this.mask=0;this.steer=this.throttle=this.brake=0}
 configure(s){
  this.layout=s.layout
  this.deadzone=s.deadzone??.115;this.curve=s.stickCurve||1;this.gain=s.rumbleGain||1
  this.wheel=s.wheel||'buttons';this.assist=s.assist;this.transmission=s.transmission
  this.abs=s.abs;this.tcs=s.tcs;this.stm=s.stm;this.ffb=s.ffb
 }
 feedback(g,now){
   if(!this.ffb||!this.connected||now<this.nextPulse)return
   const amount=Math.min(1,(g.hit>0?.7:0)+(g.onKerb?.3:0)+(g.scrub||0)*.22+(g.roadShock||0)*.54+(g.roughness||0)*Math.min(1,g.v/28)*.32+(g.burnout||0)*.28)
   if(amount<.075)return
   this.nextPulse=now+86
   this.pulse.strongMagnitude=amount*this.gain
   this.pulse.weakMagnitude=amount*.57*this.gain
   try{this.rumble?.playEffect('dual-rumble',this.pulse)?.catch(ignore)}catch{}
 }
 poll(menu,action,phone=false,foot=false,roam=false){
  if(!this.connected)return
  const pads=navigator.getGamepads()
  let p=null
  for(let i=0;i<pads.length;i++)if(pads[i]?.connected){p=pads[i];break}
  if(!p){this.pad=this.previous=0;this.steer=this.throttle=this.brake=0;return}
  this.rumble=p.vibrationActuator
  const b=p.buttons
  let buttons=0
  for(let i=0;i<b.length&&i<16;i++)if(b[i].pressed)buttons|=1<<i
  let x=p.axes[this.layout==='south'&&!menu&&!foot?2:0]||0,y=p.axes[1]||0
  if(phone){
   const now=performance.now()
   const axisX=p.axes[2]||0,axisY=p.axes[3]||0
   if(Math.max(Math.abs(axisX),Math.abs(axisY))>.57&&now>(this.nextPan||0)){
     this.nextPan=now+115
     action(Math.abs(axisX)>Math.abs(axisY)?axisX>0?'PanRight':'PanLeft':axisY>0?'PanDown':'PanUp')
   }
  }
  if(menu){
   if(x<-.6)buttons|=16384;if(x>.6)buttons|=32768
   if(y<-.6)buttons|=4096;if(y>.6)buttons|=8192
  }
  let edge=buttons&~this.previous
  this.previous=buttons
  this.steer=menu?0:axis(x,this.deadzone,foot?1:this.curve)
  if(edge||Math.abs(x)>this.deadzone||Math.abs(y)>this.deadzone||Math.abs(p.axes[2]||0)>.2||Math.abs(p.axes[3]||0)>.2)this.device='pad'
  this.throttle=menu?0:b[7]?.value||0;this.brake=menu?0:b[6]?.value||0
  if(!menu&&this.layout==='swap')[this.throttle,this.brake]=[this.brake,this.throttle]
  if(foot&&!menu&&this.wheel==='buttons'){
    const vertical=axis(y,this.deadzone)
    this.throttle=Math.max(this.throttle,-vertical);this.brake=Math.max(this.brake,vertical)
  }
  // Opt-in wheel layouts. Never assume a generic pad is a wheel.
  if(!menu&&this.wheel!=='buttons'){
   this.steer=axis(x,0,this.curve)
   if(this.wheel==='split'&&p.axes.length>=3){
    this.throttle=(1-p.axes[1])*.5;this.brake=(1-p.axes[2])*.5
   }else if(this.wheel==='combined'){
    this.throttle=Math.max(0,-y);this.brake=Math.max(0,y)
   }
  }
  this.pad=menu?0:((buttons&2048&&!roam?8192:0)|(buttons&1?16:0)|(buttons&2&&!foot?64:0)|(buttons&4?512:0)|(buttons&16?4096:0)|(buttons&16384?1:0)|(buttons&32768?4:0))
  if(edge&256)action('Digit0')
  else if(edge&512)action('Escape')
  else if(menu){
   if(edge&1)action('Enter')
   else if(edge&2)action('Escape')
   else if(edge&4096)action('ArrowUp')
   else if(edge&8192)action('ArrowDown')
   else if(edge&16384)action('ArrowLeft')
   else if(edge&32768)action('ArrowRight')
   else if(edge&32)action('KeyD')
   else if(edge&16)action('KeyA')
  }else if(roam&&edge&2048)action('KeyF')
  else if(roam&&foot&&edge&2)action('Jump')
  else if(edge&8)action('KeyC')
  else if(edge&32)action('KeyE')
  else if(edge&1024)action('KeyQ')
 }
}

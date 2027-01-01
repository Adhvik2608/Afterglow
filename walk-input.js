// Separate pointer ownership lets a thumb steer while the other turns the view.
// Sampling the pad at the physics tick also keeps diagonals independent of FPS.
export function padVector(dx,dy,r,out){
 const d=Math.hypot(dx,dy)/r
 const v=Math.min(1,Math.max(0,(d-.11)/.7))
 const s=d>0?v/(d*r):0
 out.x=dx*s;out.y=-dy*s;out.run=d>1.09
}
export function walkInput(g,atlas,surface,settings={},wheel){
 const steering=()=>!!(wheel&&settings.mouseSteering&&!g.walking&&!g.room)
 const motionEnabled=()=>settings.hoverLook||steering()
 let steerMode=steering(),lookDrag=false
 const pad=g.movePad={x:0,y:0,run:false}
 const base=document.createElement('div')
 base.id='movePad';base.hidden=true;base.setAttribute('aria-label','Move. Push past the rim to sprint.')
 base.innerHTML='<i></i><span>MOVE</span>'
 document.body.append(base)
 const knob=base.firstElementChild,label=base.lastElementChild
 let finger=null,focus=null,x=0,y=0,ox=0,oy=0,r=48,left=false,right=false
 let previous=null,clicked=false,paused=false,wasInteractive=false,lookMode=settings.hoverLook
 function clearHover(){previous=null;clicked=false}
 let context=null,free=false,requested=false,disposed=false,open=false
 const coarse=matchMedia('(pointer:coarse)').matches
 const abort=new AbortController()
 const listen=(target,event,fn,capture=false)=>target.addEventListener(event,fn,{signal:abort.signal,capture})
 const veil=document.getElementById('veil')
 const overlays=new MutationObserver(update)
 if(veil)overlays.observe(veil,{attributes:true,attributeFilter:['hidden']})
 function status(text){g.alert=text;g.alertTime=1.65}
 function released(){status(steering()?'CURSOR FREE   /   CLICK ROAD TO STEER':'CURSOR FREE   /   CLICK ROAD TO LOOK')}
 function windowMode(){
   requested=false;free=true;paused=false;clearHover()
   status(steering()?'MOUSE STEERING   /   CLICK TO RELEASE':'WINDOW LOOK   /   CLICK TO RELEASE')
 }
 const locked=()=>document.pointerLockElement===surface.domElement
 const available=()=>(g.walking||g.room)&&interactive()
 function interactive(){
  return veil.hidden&&!g.handOpen&&!g.garage&&!g.netMenu&&!g.radial&&!g.photo&&!g.director?.active&&!g.activity?.panel?.open&&!document.querySelector('dialog[open]')
 }
 function steer(e){
  const dx=e.clientX-ox,dy=e.clientY-oy
  padVector(dx,dy,r,pad)
  const k=Math.min(1,.7*r/Math.max(.01,Math.hypot(dx,dy)))
  knob.style.transform='translate('+dx*k+'px,'+dy*k+'px)'
  base.classList.toggle('fast',pad.run);label.textContent=pad.run?'SPRINT':'MOVE'
 }
 function releasePad(){
  finger=null;pad.x=pad.y=0;pad.run=false;knob.style.transform='';base.classList.remove('fast');label.textContent='MOVE'
 }
 function release(){
  wheel?.reset();clearHover();focus=null;left=right=false;releasePad();free=requested=false
  if(locked())document.exitPointerLock()
 }
 function aim(dx,dy){
  if(g.room){atlas.look(dx,dy);return}
  if(g.flat)return
  if(!g.walking){
    g.lookYaw=((g.lookYaw||0)+dx*.005)%(2*Math.PI)
    g.lookPitch=Math.max(-.27,Math.min(.83,(g.lookPitch||0)+dy*.0035))
    return
  }
  const p=g.character
  p.yaw=((p.yaw??g.a)+dx*.005)%(2*Math.PI)
  p.pitch=Math.max(-.55,Math.min(1.23,(p.pitch??.19)+dy*.004))
 }
 function pointerAim(dx,dy,mouse){
   let speed=g.walking?settings['look'+(g.character.pov||0)]||1:settings.carLook||1
   if(mouse&&settings.mouseRamp)speed*=.82+.64*Math.min(1,Math.hypot(dx,dy)/28)
   g.lastLook=g.time
   aim(dx*speed,dy*speed*(settings.invert?-1:1))
 }
 function driveOrLook(dx,dy,look){
   if(!steering()||look){pointerAim(dx,dy,true);return}
   if(!paused)wheel.push(dx)
 }
 function down(e){
  const hit=e.target===surface.domElement,stick=base.contains(e.target)
  if(!(hit||stick)||!interactive()||e.button!==0&&e.button!==2)return
  clearHover()
  const thumbSide=settings.touchSide==='right'?e.clientX>innerWidth*.57:e.clientX<innerWidth*.43
  if(e.pointerType==='touch'&&!available()&&thumbSide)return
  if(stick||available()&&e.pointerType==='touch'&&thumbSide&&e.clientY>innerHeight*.42){
   if(finger!==null)return
   finger=e.pointerId
   const b=base.getBoundingClientRect()
   r=(b.width||112)*.5
   ox=stick?b.left+r:e.clientX;oy=stick?b.top+r:e.clientY
   steer(e)
  }else{
   if(focus!==null||g.flat&&!g.room&&!steering())return
   lookDrag=e.button===2
   if(steering()&&lookDrag){
     wheel.reset()
     if(locked())return
   }
   if(locked()){paused=true;release();released();return}
   clicked=e.pointerType==='mouse'&&e.button===0&&(motionEnabled()||free)
   x=e.clientX;y=e.clientY;focus=e.pointerId
  }
  e.target.setPointerCapture?.(e.pointerId)
 }
 function move(e){
  if(e.pointerId===finger){steer(e);return}
  if(e.pointerId===focus){
   const dx=e.clientX-x,dy=e.clientY-y
   if(dx||dy)clicked=false
   x=e.clientX;y=e.clientY
   if(interactive()){
     if(e.pointerType==='mouse')driveOrLook(dx,dy,lookDrag)
     else pointerAim(dx,dy,false)
   }
  }
 }
 function mouse(e){
  if(focus!==null||e.sourceCapabilities?.firesTouchEvents)return
  const capture=locked()
  if(!interactive()||!capture&&(paused||!motionEnabled()&&!free||e.buttons||e.target!==surface.domElement&&e.target.id!=='surface'&&e.target.id!=='web')){
    clearHover();return
  }
  if(capture){
    if(!motionEnabled())return
    if(Math.abs(e.movementX)<innerWidth*.48&&Math.abs(e.movementY)<innerHeight*.48)driveOrLook(e.movementX,e.movementY,!!(e.buttons&2))
    return
  }
  // Use CSS pixels, independent of DPI. Crossing a menu, re-entering the
  // window or warping the cursor should never cause a sudden camera turn.
  const last=previous
  previous={x:e.clientX,y:e.clientY}
  if(!last)return
  const dx=e.clientX-last.x,dy=e.clientY-last.y
  if(Math.abs(dx)>innerWidth*.32||Math.abs(dy)>innerHeight*.38)return
  driveOrLook(dx,dy,false)
 }
 function up(e){
  if(e.pointerId===finger){releasePad();return}
  if(e.pointerId!==focus)return
  focus=null
  const start=clicked&&e.type==='pointerup'&&interactive()
  clearHover()
  if(start)toggle()
 }
 function toggle(){
  if(requested||locked()||free){paused=true;release();released();return}
  if(!motionEnabled()){status('HOLD TO DRAG   /   PAUSE TO CHANGE');return}
  paused=false;clearHover()
  // The browser can deny pointer lock in an embedded web view. In that
  // case keep ordinary mouse movement working while the pointer is inside.
  requested=true
  const fallback=()=>{if(!disposed&&requested&&interactive()){
    windowMode()
  }}
  try{
    const el=surface.domElement
    if(!el.requestPointerLock)fallback()
    else el.requestPointerLock()?.catch(fallback)
  }catch{fallback()}
 }
 function key(e){
  if(e.type==='keyup'){if(e.code==='KeyQ')left=false;if(e.code==='KeyE')right=false;return}
  if(e.code==='Backquote'&&interactive()&&!e.metaKey&&!e.ctrlKey&&!e.altKey){
   e.preventDefault();e.stopImmediatePropagation()
   if(!e.repeat)toggle()
   return
  }
  if(e.code==='Home'&&interactive()&&!g.room){
   clearHover();g.lookYaw=g.lookPitch=0
   if(g.walking){g.character.yaw=g.a;g.character.pitch=.19}
   e.preventDefault();return
  }
  if(e.code==='Escape'&&(free||locked())){
   e.preventDefault();e.stopImmediatePropagation();paused=true;release();released();return
  }
  if(e.code!=='KeyQ'&&e.code!=='KeyE'||!available()||e.ctrlKey||e.metaKey||e.altKey)return
  e.stopImmediatePropagation();e.preventDefault()
  if(e.code==='KeyQ')left=true;else right=true
 }
 function update(){
   // A deliberate mode change supersedes any earlier cursor release.
   // Drop the old pointer origin so resuming never jumps to the menu click.
   if(lookMode!==settings.hoverLook||steerMode!==steering()){
     steerMode=steering()
     lookMode=settings.hoverLook
     release()
     paused=false
   }
   const active=!!available()
   const playing=interactive()
   document.body.classList.toggle('mouseView',!!(playing&&!paused&&(!g.flat||steering())&&(motionEnabled()||free||locked())))
   g.mouseSteerActive=steering()&&playing&&!paused
   if(wasInteractive!==playing){wheel?.reset();clearHover();wasInteractive=playing}
   if(!playing&&(locked()||requested||free||focus!==null))release()
   if(open===active&&context===g.room)return
   open=active;context=g.room
   clearHover();focus=null;left=right=false;releasePad()
   if(!playing)release()
   base.hidden=!active||!coarse
   document.body.classList.toggle('walking-pad',active&&coarse)
 }
 listen(window,'keydown',key,true);listen(window,'keyup',key,true)
 listen(window,'contextmenu',e=>{if(interactive()&&e.target===surface.domElement)e.preventDefault()})
 listen(window,'pointerdown',down);listen(window,'pointermove',move);listen(window,'mousemove',mouse)
 for(const event of ['pointerup','pointercancel','lostpointercapture'])listen(window,event,up)
 listen(document,'pointerlockchange',()=>{
   wheel?.reset();free=false;clearHover()
   if(!locked()){if(requested)paused=true;requested=false}
   else if(!requested||!interactive())release()
   else status(steering()?'MOUSE STEERING   /   CLICK TO RELEASE':'FREE LOOK   /   CLICK TO RELEASE')
 })
 listen(document,'pointerlockerror',()=>{if(requested&&interactive()){windowMode()}})
 listen(document,'mouseleave',()=>{clearHover();if(!locked())wheel?.reset()});listen(window,'blur',release);listen(document,'visibilitychange',release)
 return {update,tick(dt){
  if(!g.room&&g.walking)g.lookYaw=g.lookPitch=0
  if(settings.autoCenter&&!g.walking&&!g.room&&g.v>3&&g.time-(g.lastLook||0)>2){
    g.lookYaw=Math.atan2(Math.sin(g.lookYaw||0),Math.cos(g.lookYaw||0))*Math.exp(-dt*4)
    g.lookPitch=(g.lookPitch||0)*Math.exp(-dt*4)
  }
  if(left!==right&&available())aim((right?1:-1)*dt*445*(settings.turnRate||1),0)},
  dispose(){disposed=true;overlays.disconnect();abort.abort();release();base.remove();document.body.classList.remove('walking-pad','mouseView')}}
}

// Separate pointer ownership lets a thumb steer while the other turns the view.
// Sampling the pad at the physics tick also keeps diagonals independent of FPS.
export function padVector(dx,dy,r,out){
 const d=Math.hypot(dx,dy)/r
 const v=Math.min(1,Math.max(0,(d-.11)/.7))
 const s=d>0?v/(d*r):0
 out.x=dx*s;out.y=-dy*s;out.run=d>1.09
}
export function walkInput(g,atlas,surface,settings={}){
 const pad=g.movePad={x:0,y:0,run:false}
 const base=document.createElement('div')
 base.id='movePad';base.hidden=true;base.setAttribute('aria-label','Move. Push past the rim to sprint.')
 base.innerHTML='<i></i><span>MOVE</span>'
 document.body.append(base)
 const knob=base.firstElementChild,label=base.lastElementChild
 let finger=null,focus=null,x=0,y=0,ox=0,oy=0,r=48,left=false,right=false
 let pendingX=0,pendingY=0,previous=null
 function clearHover(){pendingX=pendingY=0;previous=null}
 let context=null,free=false,requested=false,disposed=false,open=false
 const coarse=matchMedia('(pointer:coarse)').matches
 const abort=new AbortController()
 const listen=(target,event,fn,capture=false)=>target.addEventListener(event,fn,{signal:abort.signal,capture})
 const veil=document.getElementById('veil')
 const overlays=new MutationObserver(update)
 if(veil)overlays.observe(veil,{attributes:true,attributeFilter:['hidden']})
 const locked=()=>document.pointerLockElement===surface.domElement
 const available=()=>(g.walking||g.room)&&interactive()
 function interactive(){
  return veil.hidden&&!g.garage&&!g.netMenu&&!g.radial&&!g.photo&&!g.director?.active&&!g.activity?.panel?.open&&!document.querySelector('dialog[open]')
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
  clearHover();focus=null;left=right=false;releasePad();free=requested=false
  if(locked())document.exitPointerLock()
 }
 function aim(dx,dy){
  if(g.room){atlas.look(dx,dy);return}
  if(g.flat)return
  if(!g.walking){
    g.lookYaw=Math.max(-Math.PI,Math.min(Math.PI,(g.lookYaw||0)+dx*.005))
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
   aim(dx*speed,dy*speed)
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
   if(focus!==null||g.flat&&!g.room)return
   if(locked()||free){release();return}
   x=e.clientX;y=e.clientY;focus=e.pointerId
  }
  e.target.setPointerCapture?.(e.pointerId)
 }
 function move(e){
  if(e.pointerId===finger){steer(e);return}
  if(e.pointerId===focus){
   const dx=e.clientX-x,dy=e.clientY-y
   x=e.clientX;y=e.clientY
   if(interactive())pointerAim(dx,dy,e.pointerType==='mouse')
  }
 }
 function mouse(e){
  if(focus!==null||e.sourceCapabilities?.firesTouchEvents)return
  const capture=free||locked()
  if(!interactive()||!capture&&(!settings.hoverLook||e.buttons||e.target!==surface.domElement&&e.target.id!=='surface'&&e.target.id!=='web')){
    clearHover();return
  }
  if(capture){pointerAim(.55*e.movementX,.55*e.movementY,true);return}
  // Use CSS pixels, independent of DPI. Crossing a menu, re-entering the
  // window or warping the cursor should never cause a sudden camera turn.
  const last=previous
  previous={x:e.clientX,y:e.clientY}
  if(!last)return
  const dx=e.clientX-last.x,dy=e.clientY-last.y
  if(Math.abs(dx)>innerWidth*.32||Math.abs(dy)>innerHeight*.38)return
  const gain=(g.walking||g.room) ? .82 : Math.abs(g.speed)>6 ? .39 : .59
  pendingX+=dx*gain
  pendingY+=dy*gain*((g.walking||g.room) ? .73 : .48)
 }
 function up(e){
  if(e.pointerId===finger){releasePad();return}
  if(e.pointerId!==focus)return
  focus=null
 }
 function toggle(){
  if(requested||locked()||free){release();return}
  // The browser can deny pointer lock in an embedded web view. In that
  // case keep ordinary mouse movement working while the pointer is inside.
  requested=true
  const fallback=()=>{if(!disposed&&requested&&interactive())free=true}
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
   e.preventDefault();e.stopImmediatePropagation();release();return
  }
  if(settings.bindings?.[e.code])return
  if(e.code!=='KeyQ'&&e.code!=='KeyE'||!available()||e.ctrlKey||e.metaKey||e.altKey)return
  e.stopImmediatePropagation();e.preventDefault()
  if(e.code==='KeyQ')left=true;else right=true
 }
 function update(){
   const active=!!available()
   if(!interactive()&&(locked()||requested||focus!==null))release()
   if(open===active&&context===g.room)return
   open=active;context=g.room;release()
   base.hidden=!active||!coarse
   document.body.classList.toggle('walking-pad',active&&coarse)
 }
 listen(window,'keydown',key,true);listen(window,'keyup',key,true)
 listen(window,'contextmenu',e=>{if(interactive()&&e.target===surface.domElement)e.preventDefault()})
 listen(window,'pointerdown',down);listen(window,'pointermove',move);listen(window,'mousemove',mouse)
 for(const event of ['pointerup','pointercancel','lostpointercapture'])listen(window,event,up)
 listen(document,'pointerlockchange',()=>{free=false;if(!locked())requested=false;else if(!requested||!interactive())release()})
 listen(document,'pointerlockerror',()=>{if(requested&&interactive())free=true})
 listen(document,'mouseleave',clearHover);listen(window,'blur',release);listen(document,'visibilitychange',release)
 return {update,tick(dt){
  if(pendingX||pendingY){
    if(!interactive()||!settings.hoverLook)clearHover()
    else{
      const k=1-Math.exp(-dt*37)
      pointerAim(pendingX*k,pendingY*k,true)
      pendingX*=1-k;pendingY*=1-k
      if(Math.abs(pendingX)+Math.abs(pendingY)<.05)pendingX=pendingY=0
    }
  }
  if(!g.room&&g.walking)g.lookYaw=g.lookPitch=0
  if(left!==right&&available())aim((right?1:-1)*dt*445*(settings.turnRate||1),0)},
  dispose(){disposed=true;overlays.disconnect();abort.abort();release();base.remove();document.body.classList.remove('walking-pad')}}
}

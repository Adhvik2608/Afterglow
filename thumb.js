export function thumbAxis(value,dead=.085){
 const v=Math.min(1,Math.max(0,(Math.abs(value)-dead)/(1-dead)))
 return Math.sign(value)*v*(.58+.42*v)
}
export function mountThumb(root,keys,command,roam,settings){
 const arrows=settings.touchLayout==='arrows',manual=!roam&&settings.transmission!=='auto'
 const ctrl=new AbortController(),signal=ctrl.signal,held=new Map()
 root.className=(arrows?'arrows':'analog')+(roam?' cruising':' racing')+(manual?' manual':'')+(settings.touchSide==='right'?' rightHand':'')
 // Some mobile browsers retarget a pedal's delayed compatibility click
 // to the results dialog when the controls hide under a held finger.
 root.addEventListener('touchstart',e=>{if(e.cancelable)e.preventDefault()},{passive:false,signal})
 function make(tag,cls,parent=root){
   const node=document.createElement(tag);node.className=cls;parent.append(node);return node
 }
 let stick,knob,ox,oy,radius,driver,auto
 function release(id){
   const b=held.get(id)
   if(!b)return
   held.delete(id)
   if(b===stick){
     driver=null;keys.touchX=keys.touchY=0;knob.style.transform=''
   }else keys.fingers&=~keys.bit(b.dataset.bind)
   b.classList.remove('active')
 }
 function gasLatch(value){
   keys.raceGas=value
   if(auto){
     auto.setAttribute('aria-pressed',String(value))
     auto.classList.toggle('latched',value)
     auto.lastElementChild.textContent=value?'Gas on':'Auto'
   }
 }
 function reset(){for(const id of held.keys())release(id);gasLatch(false)}
 function take(e,b){
   if(e.button!==0||[...held.values()].includes(b))return false
   e.preventDefault();b.setPointerCapture(e.pointerId);held.set(e.pointerId,b)
   b.classList.add('active');return true
 }
 function button(holder,code,label,symbol){
   const b=make('button','pedal',holder)
   b.dataset.bind=code;b.setAttribute('aria-label',label)
   if(symbol)make('i','',b).textContent=symbol
   make('span','',b).textContent=label
   if(code==='KeyW'||code==='KeyS'){
     // Keep the original pointer capture, even when a thumb slides
     // between the two pedals. Snapshot both rectangles only on press.
     let targets
     b.onpointermove=e=>{
       const current=held.get(e.pointerId)
       if(!targets||!current)return
       for(const [node,r] of targets){
         if(current===node||e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)continue
         for(const active of held.values())if(active===node)return
         current.classList.remove('active');node.classList.add('active')
         keys.fingers=(keys.fingers&~keys.bit(current.dataset.bind))|keys.bit(node.dataset.bind)
         held.set(e.pointerId,node)
         return
       }
     }
     b.addEventListener('pointerdown',()=>{
       targets=Array.from(holder.querySelectorAll('[data-bind="KeyS"],[data-bind="KeyW"]'),node=>[node,node.getBoundingClientRect()])
     })
   }
   b.onpointerdown=e=>{
     if(!take(e,b))return
     if(keys.bit(code))keys.fingers|=keys.bit(code)
     else command(code)
   }
 }
 if(arrows){
   const left=make('div','pad left')
   button(left,'KeyA','Left','‹');button(left,'KeyD','Right','›')
 }else{
   stick=make('div','steerRing')
   stick.setAttribute('aria-label','Drag left and right to steer, up for gas or down to brake')
   stick.innerHTML='<b>‹</b><b>›</b><span>STEER</span><i></i>'
   knob=stick.lastElementChild
   const move=e=>{
     if(e.pointerId!==driver)return
     const x=(e.clientX-ox)/radius,y=(e.clientY-oy)/radius
     const k=Math.min(1,1/Math.max(.01,Math.hypot(x,y)))
     keys.touchX=thumbAxis(x*(settings.touchGain||1))
     // Suppress unintended braking during long horizontal steering drags.
     keys.touchY=thumbAxis(-y,.38+.16*Math.min(1,Math.abs(x)))
     knob.style.transform='translate3d('+x*k*radius+'px,'+y*k*radius+'px,0)'
   }
   stick.onpointerdown=e=>{
     if(!take(e,stick))return
     driver=e.pointerId
     const b=stick.getBoundingClientRect()
     ox=b.left+b.width/2;oy=b.top+b.height/2;radius=b.width*.36
     move(e)
   }
   stick.onpointermove=move
 }
 if(manual){
   const gears=make('div','thumbGears')
   button(gears,'KeyQ','−');button(gears,'KeyE','+')
   if(settings.transmission==='clutch')button(gears,'KeyB','Clutch')
 }
 const right=make('div','pad right')
 button(right,'KeyC','View','◉')
 if(roam)button(right,'Space','Drift','≈')
 else{
   auto=make('button','pedal gasLatch',right)
   auto.setAttribute('aria-label','Toggle automatic accelerator')
   make('i','',auto).textContent='↟'
   make('span','',auto)
   gasLatch(false)
   auto.onpointerdown=e=>{if(e.button===0){e.preventDefault();gasLatch(!keys.raceGas)}}
   auto.onclick=e=>{if(!e.detail)gasLatch(!keys.raceGas)}
 }
 button(right,'ShiftLeft','Boost','»')
 button(right,'KeyS','Brake')
 button(right,'KeyW','Gas')
 const labels=()=>{
   if(!roam)return
   const walk=document.body.classList.contains('walking-pad')
   for(const [code,text] of [['ShiftLeft',walk?'Run':'Boost'],['Space',walk?'Jump':'Drift']]){
     const b=right.querySelector('[data-bind="'+code+'"]')
     b.lastElementChild.textContent=text;b.setAttribute('aria-label',text)
   }
 }
 const observer=new MutationObserver(()=>{reset();labels()})
 observer.observe(document.body,{attributes:true,attributeFilter:['class']})
 observer.observe(root,{attributes:true,attributeFilter:['hidden']})
 labels()
 for(const name of ['pointerup','pointercancel','lostpointercapture'])
   root.addEventListener(name,e=>release(e.pointerId),{signal})
 for(const name of ['blur','resize','pagehide'])window.addEventListener(name,reset,{signal})
 keys.resetThumb=reset
 return ()=>{reset();ctrl.abort();observer.disconnect();keys.resetThumb=null}
}

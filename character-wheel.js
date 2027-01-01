import {axis} from './input-tuning.js'
import {resetChassis} from './tire-forces.js'
import {heightAt} from './terrain.js'
import {action} from './sandbox.js'
import {gesture} from './character-state.js'
const {min,max,sin,cos,PI,atan2,round,hypot}=Math,TAU=PI*2
const limit=(v,l,h)=>min(h,max(l,v))
const glyphs={
 driver:'M3 17v-5a9 9 0 0 1 18 0v7H8l-5-2ZM4 11h13v2l-3 2H4m12 4v2H9v-2',
 vehicle:'M2 18v-6l3-2 3-5h8l3 5 3 2v6H2Zm3-8h14m-13 4h3m6 0h3M5 18v2m14-2v2',
 repair:'M21 5l-4 4-3-3 4-4a6 6 0 0 0-8 8l-8 8 4 4 8-8a6 6 0 0 0 7-9Z',
 tow:'M3 16V6h7v10m0-4h11v4m-18 1h18M3 9h5m6 2V5h6v4M5 19h3m8 0h3',
 photo:'M2 7h5l2-3h6l2 3h5v13H2V7Zm14 6a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z',
 radio:'M3 8h18v12H3V8Zm0-1 16-5M17 14a3 3 0 1 1-6 0 3 3 0 0 1 6 0ZM6 12h2m-2 3h2',
 gps:'M12 22c-5-6-8-9-8-13a8 8 0 0 1 16 0c0 4-3 7-8 13ZM15 9a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z',
 scan:'M8 3H3v5m13-5h5v5M3 16v5h5m8 0h5v-5M7 12h10m-5-5v10',
 replay:'M3 11a9 9 0 1 0 3-6L3 8m0-5v5h5m3 0 5 4-5 4V8Z',
 garage:'M2 20V8l10-5 10 5v12M6 20v-9h12v9M6 14h12M6 17h12'
}
const options=[['repair','Repair','Service & insurance'],['tow','Tow','Return to Broadway'],['photo','Photo','Frame a still'],['radio','Radio','Next station'],['gps','GPS','Next waypoint'],['scan','Scan','Highlight traffic'],['replay','Replay','Review your drive'],['garage','Garage','Change setup']]
const drivers=[['driver','Kai','Driver 01'],['vehicle','Focus','Orbit your car'],['driver','Sol','Driver 02']]
const style=`
#charPanel{position:fixed;z-index:5;inset:0;pointer-events:none;color:white;font:600 14px Barlow,sans-serif}
#charRadial,#charPhoto{position:absolute;inset:0;pointer-events:auto;touch-action:none;display:grid;place-items:center}
#charRadial{background:radial-gradient(ellipse at center,#080e1880 0%,#03071336 50%,#0509129c 100%)}
#charRadial svg{width:min(93vw,78vh,564px);height:min(93vw,78vh,564px);stroke:none;overflow:visible;touch-action:none;filter:drop-shadow(0 8px 29px #070d1a99)}
#charRadial .slice{cursor:pointer;outline:none}
#charRadial .sector{fill:#101a27ec;stroke:#91b1cd47;stroke-width:1}
#charRadial .slice[aria-selected=true] .sector{fill:#f95620;stroke:#ffae79;stroke-width:1.8}
#charRadial .slice[aria-selected=true] .rim{stroke:#ffdbb8}
#charRadial text{font-family:var(--display);font-weight:700;fill:#f6f8ff;text-anchor:middle;pointer-events:none}
#charRadial .groupTitle{fill:#ff8652;font:700 12px Barlow;letter-spacing:2px}
#charRadial .choice{font-size:35px;font-style:italic}
#charRadial .detail{font:600 13px Barlow;fill:#c7d8e5}
#charRadial p,#charPhoto p{margin:0;position:absolute;bottom:4%;padding:8px 14px;background:#081322dc;border:1px solid #cde6ff23;text-align:center}
#charRadial button,#charPhoto button{padding:9px 16px;background:#0b101bde;color:#fff;border:1px solid #bcd0e747;text-transform:uppercase;font:italic 700 18px var(--display)}
#charRadial button:hover,#charPhoto button:hover{border-color:#ff8753}
#charRadial button{position:absolute;right:4%;top:4%}
#charPhoto{cursor:grab}
#charPhoto:active{cursor:grabbing}
#charPhoto div{position:absolute;right:3%;top:4%;display:flex;gap:4px}
#charPhoto button[data-opt=save]{background:#ff5825}
#charPhoto p{pointer-events:none;bottom:5%}
body.char-open :is(#hubOpen,#hubGears,#touch,#hud,#meterBox,#notice),body.replay #charPanel{display:none!important}
body.char-photo #director [data-focus]{pointer-events:auto}
body.char-photo #director :not([data-focus]){display:none!important}
body.char-photo #director{position:absolute;inset:4% auto auto 3%;transform:none;z-index:6;padding:0}
@media(pointer:coarse){#hubOpen{max-width:88vw;flex-wrap:wrap;justify-content:flex-end}#hubOpen button{padding-inline:6px;min-width:31px}}
@media(max-width:500px) and (pointer:coarse){#hubOpen{width:77vw}}
#hubOpen button[data-context]{font-size:15px;font-style:normal;letter-spacing:.025em}
@media(max-height:490px){#charRadial p{bottom:1%;font-size:12px;padding:4px 10px}}
@media(max-width:690px){#hubOpen button[data-context]{font-size:13px;padding-inline:5px}#charPhoto button{font-size:15px;padding:9px}#charPhoto p{max-width:90%;font-size:12px}}
@media(max-width:410px){#hubOpen button{padding-inline:5px;font-size:13px;min-width:33px}}
`
function ringPoint(a,r){return (256+sin(a)*r)+' '+(256-cos(a)*r)}
function makeDial(list,isDriver){
 let html='<svg role="listbox" aria-label="'+(isDriver?'Switch driver':'Quick actions')+'" viewBox="0 0 512 512"><circle cx="256" cy="256" r="99" fill="#08101df7" stroke="#7cbadc70"/><circle cx="256" cy="256" r="239" stroke="#dbf1ff50" fill="none"/>'
 const width=TAU/list.length
 for(let i=0;i<list.length;i++){
   const [key,name]=list[i],a=(i-(isDriver?1:0))*width,x=256+sin(a)*163,y=256-cos(a)*163,l=a-width*.5+.011,r=a+width*.5-.011
   const sector='M'+ringPoint(l,106)+' L'+ringPoint(l,228)+' A228 228 0 0 1 '+ringPoint(r,228)+' L'+ringPoint(r,106)+' A106 106 0 0 0 '+ringPoint(l,106)+' Z'
   html+='<g class="slice" role="option" data-choice="'+i+'" aria-label="'+name+'" aria-selected="false"><path class="sector" d="'+sector+'"/><path class="rim" d="M'+ringPoint(l,234)+' A234 234 0 0 1 '+ringPoint(r,234)+'" stroke="#9ed9ff48" stroke-width="3" fill="none"/><path transform="translate('+(x-17)+','+(y-29)+') scale(1.4167)" d="'+glyphs[key]+'" fill="none" stroke="#fff" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/><text x="'+x+'" y="'+(y+29)+'" font-size="21">'+name.toUpperCase()+'</text></g>'
 }
 return html+'<text class="groupTitle" x="256" y="221">'+(isDriver?'DRIVERS':'ACTIONS')+'</text><text class="choice" x="256" y="266"></text><text class="detail" x="256" y="296"></text></svg>'
}
export function wedge(x,y,driver){
 const n=driver?3:8
 return (round(atan2(x,-y)*n/TAU)+(driver?1:0)+n)%n
}
function notify(g,msg){g.alert=msg;g.alertTime=1.6}
function service(g,tow){
 if(g.meet?.active||g.place>0||g.mode==='Drag'||g.activity?.active||g.mode==='Heist'&&g.phase===1){notify(g,'SERVICE UNAVAILABLE IN EVENT');return}
 if(!tow){g.openGarage?.(5);return}
 if(tow){
  g.walking=false;g.exit=0;g.character.entry=g.door=0
  g.airborne=false;g.verticalV=g.roadPitch=g.roadBank=0;resetChassis(g)
  g.x=3.6;g.z=87;g.a=0;g.speed=g.v=g.turn=g.slide=g.brake=g.throttle=0
 }
 g.hit=g.shake=g.spark=0;g.boosting=false
 notify(g,'VEHICLE RETURNED')
}
export function interactions(g,shop,renderer,settings={}){
 const root=document.createElement('div');root.id='charPanel'
 root.innerHTML='<style>'+style+'</style><div id="charRadial" hidden>'+makeDial(drivers,true)+makeDial(options,false)+'<button>Cancel</button><p></p></div><div id="charPhoto" hidden><div><button data-opt="near" aria-label="Zoom in">+</button><button data-opt="far" aria-label="Zoom out">−</button><button data-opt="save">Save photo</button><button data-opt="exit">Exit</button></div><p>Drag to orbit &nbsp; / &nbsp; Scroll to zoom &nbsp; / &nbsp; Enter to save</p></div>'
 document.body.append(root)
 const veil=document.getElementById('veil'),hub=document.getElementById('hubOpen')
 const radial=root.children[1],photo=root.children[2],dials=radial.querySelectorAll('svg')
 const toggle=document.createElement('button'),driver=document.createElement('button')
 toggle.dataset.context='action';toggle.textContent='Actions · Z';driver.dataset.context='driver';driver.textContent='Tab'
 toggle.title='Quick actions';driver.title='Switch driver or focus on car'
 const coarse=matchMedia('(pointer:coarse)').matches,stance=document.createElement('button'),cover=document.createElement('button')
 let foot=false
 stance.textContent='Crouch';cover.textContent='Cover';stance.hidden=cover.hidden=true
 stance.onclick=()=>gesture(g,'crouch');cover.onclick=()=>gesture(g,'cover')
 if(coarse){toggle.textContent='Actions';driver.textContent='Slots';hub.append(stance,cover)}
 hub.append(driver,toggle)
 const tip=radial.querySelector('p'),download=document.createElement('a')
 let isDriver=false,choice=0,count=0,dial,held='',lastPad=0,drag=false,angle=0,elevation=0,range=7,capture=false,photoTime=0,orbit=0,zoom=0,ptrX=0,ptrY=0
 let saveTimer=0,waiting=false
 const inactive=()=>!veil.hidden||g.handOpen||g.room||g.garage||g.netMenu||g.director?.active||g.activity?.panel?.open
 function choose(i){
   choice=(i+count)%count
   const list=isDriver?drivers:options,slices=dial.querySelectorAll('.slice')
   for(let j=0;j<slices.length;j++)slices[j].setAttribute('aria-selected',String(choice===j))
   dial.querySelector('.choice').textContent=list[choice][1].toUpperCase()
   dial.querySelector('.detail').textContent=isDriver&&choice===g.driver*2?'Current driver':list[choice][2]
 }
 function show(driver,code=''){
   if(inactive()||g.photo)return
   isDriver=driver;held=code;count=driver?3:8
   dials[0].style.display=driver?'block':'none';dials[1].style.display=driver?'none':'block'
   dial=dials[driver?0:1]
   if(driver)for(let i=0;i<=2;i+=2){
    const name=g.drivers[i/2].name,slice=dial.querySelector('[data-choice="'+i+'"]')
    drivers[i][1]=name
    slice.querySelector('text').textContent=name.toUpperCase()
    slice.setAttribute('aria-label',name)
   }
   g.radial=true;g.timeScale=g.meet?.active?1:.18;g.duck=.25
   radial.hidden=false;document.body.classList.add('char-open')
   choose(driver?g.driver*2:2)
   tip.textContent=code?'Aim or use arrows   /   Release to select   /   Esc to cancel':'Select an action or tap the centre to cancel'
 }
 function close(){
   g.radial=false;g.photo=false;held='';drag=capture=false
   radial.hidden=photo.hidden=true;g.timeScale=g.duck=1
   document.body.classList.remove('char-open','char-photo')
 }
 function cameraMode(){
   if(inactive())return
   close();orbit=0
   angle=g.a+(g.walking?2.8:-.78);elevation=g.walking?.055:.212;range=g.walking?2.86:7.2
   photoTime=0;g.photo=true;g.timeScale=g.meet?.active?1:0;g.duck=.2;photo.hidden=false
   document.body.classList.add('char-open','char-photo')
 }
 function confirm(){
   const key=(isDriver?drivers:options)[choice][0]
   close()
   switch(key){
    case 'driver':if(g.driver!==choice/2)action(g,'KeyV');break
    case 'vehicle':orbit=3.8;break
    case 'repair':service(g,false);break
    case 'tow':service(g,true);shop.sync();break
    case 'photo':cameraMode();break
    case 'replay':g.director?.start();break
    case 'radio':g.radioNext=true;break
    case 'gps':if(g.mode==='Cruise')g.gpsNext?.();else notify(g,'WAYPOINTS IN CRUISE');break
    case 'scan':gesture(g,'scan');notify(g,'TRAFFIC SCAN   /   90 M');break
    case 'garage':if(g.openGarage)g.openGarage(0);else hub.firstElementChild.click();break
   }
 }
 function zoomBy(amount){range=limit(range+amount,g.walking?.76:3.55,26)}
 function orbitBy(dx,dy){angle-=dx;elevation=limit(elevation+dy,-.026,1.46)}
 function aim(dx,dy){
   const p=g.character
   p.yaw=((p.yaw??g.a)+dx)%TAU
   p.pitch=limit((p.pitch??.19)+dy,-.13,1.05)
 }
 function key(e){
  if(inactive()||e.metaKey||e.altKey||e.ctrlKey&&e.code!=='ControlLeft'&&e.code!=='ControlRight')return
  const k=e.code
  if(g.radial||g.photo){
    e.preventDefault();e.stopImmediatePropagation()
    if(k==='Escape'){close();return}
    if(g.photo){
      if(k==='KeyI'&&!e.repeat)close()
      if(k==='ArrowLeft'||k==='ArrowRight')orbitBy(k==='ArrowLeft'?.08:-.08,0)
      if(k==='ArrowUp'||k==='ArrowDown')orbitBy(0,k==='ArrowUp'?.058:-.058)
      if(k==='Equal'||k==='Minus')zoomBy(k==='Equal'?-.4:.4)
      if(k==='Enter'&&!e.repeat)capture=true
    }else{
      if(k==='ArrowLeft'||k==='ArrowUp')choose(choice-1)
      if(k==='ArrowRight'||k==='ArrowDown')choose(choice+1)
      if(k==='Enter'||k==='Space')confirm()
    }
    return
  }
  if(k==='Tab'||k==='KeyZ'||k==='KeyI'||g.walking&&(k==='KeyJ'||k==='Space'||k.startsWith('Control')||k==='KeyK')){
    e.preventDefault();e.stopImmediatePropagation()
    if(e.repeat)return
    if(k==='Space'||k==='KeyJ')g.character.fastClimb=true
    if(k==='Tab'||k==='KeyZ')show(k==='Tab',k)
    else if(k==='KeyI')cameraMode()
    else gesture(g,k==='KeyK'?'cover':k.startsWith('Control')?'crouch':'jump')
  }
 }
 function release(e){if(e.code==='Space'||e.code==='KeyJ')g.character.fastClimb=false;if(!inactive()&&g.radial&&e.code===held)confirm()}
 function blur(){g.character.fastClimb=false;if(g.radial||g.photo)close()}
 function wheel(e){if(g.photo){e.preventDefault();zoomBy(e.deltaY*.009)}}
 function pointer(e){
  if(e.target.closest('button'))return
  const bounds=dial.getBoundingClientRect(),x=e.clientX-bounds.left-bounds.width*.5,y=e.clientY-bounds.top-bounds.height*.5
  if(hypot(x,y)<bounds.width*.19)return false
  const n=wedge(x,y,isDriver)
  if(n!==choice)choose(n)
  return true
 }
 radial.onpointermove=pointer
 radial.onclick=e=>{if(pointer(e))confirm();else close()}
 toggle.onclick=()=>show(false)
 driver.onclick=()=>show(true)
 photo.onpointerdown=e=>{
  if(e.target.closest('button'))return
  photo.setPointerCapture(e.pointerId);ptrX=e.clientX;ptrY=e.clientY;drag=true
 }
 photo.onpointermove=e=>{
  if(drag){orbitBy((e.clientX-ptrX)*.009,(e.clientY-ptrY)*.006);ptrX=e.clientX;ptrY=e.clientY}
 }
 photo.onlostpointercapture=()=>{drag=false}
 photo.onclick=e=>{
  const k=e.target.dataset.opt
  if(k==='near'||k==='far')zoomBy(k==='near'?-.8:.8)
  else if(k==='exit')close()
  else if(k==='save')capture=true
 }
 function toast(msg){
   photo.querySelector('p').textContent=msg
   clearTimeout(saveTimer)
   saveTimer=setTimeout(()=>{photo.querySelector('p').textContent='Drag to orbit   /   Scroll to zoom   /   Enter to save'},2300)
 }
 function saved(blob){
   waiting=false
   if(!root.isConnected)return
   if(!blob){toast('Could not save frame');return}
   const url=URL.createObjectURL(blob)
   download.download='Afterglow-'+Date.now()+'.jpg';download.href=url;download.click()
   setTimeout(()=>URL.revokeObjectURL(url),2000)
   g.photoCapture++;g.activity?.photo?.();toast('Captured   /   '+renderer.domElement.width+' × '+renderer.domElement.height)
 }
 function post(){
   if(!capture||waiting)return
   capture=false;waiting=true
   try{renderer.domElement.toBlob(saved,'image/jpeg',.97)}catch{waiting=false;toast('Could not capture frame')}
 }
 function pad(dt){
  if(inactive()||!navigator.getGamepads)return
  let pads
  try{pads=navigator.getGamepads()}catch{return}
  let p=null
  for(let i=0;i<pads.length;i++)if(pads[i]?.connected){p=pads[i];break}
  if(!p){if(held==='Pad')close();lastPad=0;return}
  const b=p.buttons,now=(b[12]?.pressed?1:0)|(b[13]?.pressed?2:0)|(b[1]?.pressed?4:0)|(b[0]?.pressed?8:0)
  const edge=now&~lastPad;lastPad=now
  if(settings.wheel&&settings.wheel!=='buttons')return
  const swapped=settings.layout==='south'&&!g.walking&&!g.radial&&!g.photo
  const x=axis(p.axes[swapped?0:2],settings.deadzone),y=axis(p.axes[swapped?1:3],settings.deadzone)*(settings.invert?-1:1)
  if(!g.photo&&!g.radial&&edge&3)show(!!(edge&2),'Pad')
  if(g.radial){
    if(edge&4){close();return}
    if(x*x+y*y>.38){const i=wedge(x,y,isDriver);if(i!==choice)choose(i)}
    if(held==='Pad'&&!(now&3)||edge&8)confirm()
  }else if(!g.photo&&!g.flat&&(x||y)){
    g.lastLook=g.time
    const gain=g.walking?settings['look'+(g.character.pov||0)]||1:settings.carLook||1
    if(g.walking)aim(x*dt*2.8*gain,y*dt*1.6*gain)
    else{
      g.lookYaw=limit((g.lookYaw||0)+x*dt*3.3*gain,-PI,PI)
      g.lookPitch=limit((g.lookPitch||0)+y*dt*1.36*gain,-.27,.83)
    }
  }else if(g.photo){
    if(edge&4)close()
    else if(edge&8)capture=true
    if(x*x+y*y>.06)orbitBy(x*dt*2.5,y*dt)
  }
 }
 function camera(cam,t,dt,aspect){
   if(inactive()){if(g.photo||g.radial)close();orbit=0;return}
   if(g.walking!==foot){
    foot=g.walking
    stance.hidden=!foot;cover.hidden=!foot
    if(coarse)for(const button of document.querySelectorAll('#touch button')){
     const label=button.textContent
     if(label==='Slide'||label==='Jump')button.textContent=foot?'Jump':'Slide'
     if(label==='Gas'||label==='Walk')button.textContent=foot?'Walk':'Gas'
     if(label==='Brake'||label==='Back')button.textContent=foot?'Back':'Brake'
     if(label==='Boost'||label==='Run')button.textContent=foot?'Run':'Boost'
    }
   }
   pad(dt)
   const p=g.character
   p.zoom=max(0,p.zoom-dt*1.46)
   zoom+=((g.radial?1:0)-zoom)*(1-Math.exp(-dt*10))
   if(g.photo||orbit>0){
     if(!photoTime)photoTime=t
     const focusCar=orbit>0&&g.walking,cx=focusCar?g.park.x:g.x,cz=focusCar?g.park.z:g.z
     const a=g.photo?angle:(focusCar?g.park.a:g.a)+(g.stable?.78:.31+(3.8-orbit)*.53)
     const radius=g.photo?range:8.9,phi=g.photo?elevation:.22
     const h=(g.walking&&!focusCar&&Number.isFinite(p.floorY)?p.floorY:heightAt(cx,cz))+(g.walking&&!focusCar?.92+p.height+max(0,1.52-radius*.56)*.54:.73)
     cam.position.set(cx-sin(a)*radius*cos(phi),h+sin(phi)*radius,cz+cos(a)*radius*cos(phi))
     cam.position.y=max(cam.position.y,heightAt(cam.position.x,cam.position.z)+.22)
     cam.fov=g.photo&&g.phoneFov|| (aspect<1?62:43);cam.updateProjectionMatrix();cam.lookAt(cx,h,cz)
     orbit=max(0,orbit-dt)
   }else if(!g.stable&&(zoom>.001||p.zoom>.001)){
     const k=zoom+sin(PI*p.zoom)*.52
     cam.fov+=k*7.5
     cam.position.y+=k*1.42
     cam.position.x-=k*sin(g.a)*1.52;cam.position.z+=k*cos(g.a)*1.52
     cam.rotateX(-.124*k);cam.updateProjectionMatrix()
   }
 }
 function survey(c,scale){
  const p=g.character
  if(!p.scan)return
  c.beginPath();c.arc(g.x,g.z,90*(1-p.scan%1),0,TAU)
  c.strokeStyle='#68eaff';c.lineWidth=1/scale;c.stroke()
  c.fillStyle='#85fff4'
  for(let i=0;i<g.count;i++){
    const car=g.traffic[i]
    if((car.x-g.x)**2+(car.z-g.z)**2<8100)c.fillRect(car.x-2/scale,car.z-2/scale,4/scale,4/scale)
  }
 }
 function dispose(){
   clearTimeout(saveTimer);close();root.remove();toggle.remove();driver.remove();stance.remove();cover.remove()
   window.removeEventListener('keydown',key,true);window.removeEventListener('keyup',release,true)
   window.removeEventListener('blur',blur);window.removeEventListener('wheel',wheel)
 }
 
 window.addEventListener('keydown',key,true);window.addEventListener('keyup',release,true)
 window.addEventListener('blur',blur);window.addEventListener('wheel',wheel,{passive:false})
 return {camera,cameraMode,survey,post,dispose,get orbit(){return orbit>0}}
}

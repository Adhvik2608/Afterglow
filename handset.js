import {reachDistricts,reachIndex} from './river-plan.js'
import {climates,weatherName,clockHour,setClimate} from './climate.js'
import {deliverCar,serviceZones} from './vehicle-service.js'
import {roster} from './sandbox-physics.js'
import {floorOptions,floorOf,layout} from './plans.js'
import {vectorMap} from './vector-map.js'
import {inRiver} from './river-plan.js'
import {district,districts} from './districts.js'
const art={
 map:'M3 5l6-2 6 2 6-2v16l-6 2-6-2-6 2zM9 3v16m6-14v16',
 climate:'M7 19a4 4 0 1 1 .2-8 5 5 0 0 1 9.6 0 4 4 0 1 1 .2 8zM5 7 3 5m7-1V1m6 5 2-2',
 delivery:'M3 18v-6l3-6h12l3 6v6H3Zm0-6h18M6 15h2m8 0h2M5 18v2m14-2v2',
 camera:'M3 7h4l2-3h6l2 3h4v13H3zM16 13a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
 floors:'M2 8l10-5 10 5-10 5zM2 12l10 5 10-5M2 16l10 5 10-5',
 settings:'M3 6h7m5 0h6M3 12h3m5 0h10M3 18h10m5 0h3M11 4v4m-4 2v4m7 2v4',
 phone:'M6 2h12v20H6zM11 18h2'
}
const icon=k=>'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+art[k]+'"/></svg>'
const button=(key,name,extra='')=>'<button data-act="'+key+'" '+extra+'>'+name+'</button>'
const time=h=>String(Math.floor(h)%24).padStart(2,'0')+':'+String(Math.floor(h*60)%60).padStart(2,'0')
const options=(names,v)=>names.map((n,i)=>'<option value="'+i+'" '+(i===v?'selected':'')+'>'+n+'</option>').join('')
const styles=`
#handKey{position:fixed;right:2.8vw;top:17%;z-index:6;padding:10px;background:#081324df;color:#e6fbff;border:1px solid #8295b45a;border-radius:12px;font:700 12px Barlow,sans-serif;display:flex;gap:4px;align-items:center}
#handKey[hidden]{display:none}#handKey svg{width:20px;height:20px}
#handset{--mint:#76f6d2;--line:#b1cddd2b;position:fixed;inset:0 3vw 0 auto;margin:auto 0;width:min(350px,94vw);height:min(660px,88dvh);max-height:none;max-width:none;padding:0;border-radius:34px;border:6px solid #080f19;background:radial-gradient(ellipse at 90% 8%,#274764,transparent 50%),linear-gradient(155deg,#162339,#0b1422 62%,#112b33);color:#f3f9ff;font:600 16px Barlow,Arial,sans-serif;box-shadow:0 24px 90px #020713a8,0 0 0 1px #b0c2cc90;overflow:hidden}
#handset::backdrop{background:#02091657}
#handset[open]{display:flex;flex-direction:column}
#handset header,#handset .bar{display:flex;align-items:center;gap:8px;padding:13px 17px;flex-shrink:0}
#handset header{border-bottom:1px solid var(--line);font:italic 800 20px var(--display);letter-spacing:.05em;text-transform:uppercase}
#handset header span{flex:1}#handset header button{font-size:19px;line-height:18px}
#handset main{padding:19px;overflow-y:auto;overscroll-behavior:contain;flex:1}
#handset button,#handset select{border:1px solid var(--line);border-radius:11px;background:#24394f;color:white;font:700 15px Barlow,Arial,sans-serif;padding:10px 13px;cursor:pointer;min-height:38px;white-space:normal;min-width:0}
#handset button:hover,#handset button:focus-visible,#handset button.chosen{outline:2px solid var(--mint);background:#294a60}
#handset button:disabled{opacity:.45;cursor:auto}#handset .primary{background:var(--mint);color:#0b2630}
#handset h2{font:italic 800 30px var(--display);margin:3px 0 9px;text-transform:uppercase}
#handset .digits{font:700 66px/1 var(--display);font-variant-numeric:tabular-nums;letter-spacing:-.034em}
#handset p,#handset label{display:block;color:#bfd2df;font:600 15px/1.36 Barlow,sans-serif;margin:6px 0 15px}
#handset .tiles{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin:25px 0}
#handset .tiles button{display:grid;gap:10px;justify-items:center;font-size:13px;padding:18px 0 12px;background:#e1eff912}
#handset .tiles svg{color:var(--mint);width:32px;height:32px;stroke-width:1.6}
#handset .tiles button:nth-child(3n+2) svg{color:#ffae73}
#handset select,#handset input{display:block;width:100%;accent-color:var(--mint);margin:8px 0}
#handset option{background:#132333}#handset .stack button{width:100%;margin-top:9px}
#handset .bar{border-top:1px solid var(--line);flex-wrap:wrap;gap:6px}
#handset output{font-size:14px;display:block;padding:10px 17px;color:#ffe1ac}
#handset output:empty{display:none}
#handset.full{inset:0;width:100vw;height:100dvh;border:none;border-radius:0;background:#0a1826}
#handset.full main{padding:0;min-height:0;overflow:hidden;position:relative}
#handset.full canvas{position:absolute;display:block;inset:0;width:100%;height:100%;touch-action:none;cursor:crosshair}
#handset.full .bar{padding:10px 14px}
#handset.full .bar b{flex:1;min-width:145px}
#handset.full header{font-size:18px;padding:8px 14px}
#handset.full button{font-size:14px;padding:8px 12px}
@media(max-width:620px),(max-height:510px){
 #handset.full .bar b{flex-basis:100%;font-size:13px}
 #handset.full .bar{gap:4px;padding:7px}
 #handset.full button{font-size:12px;padding:5px 8px;min-height:32px}
 #handset .digits{font-size:42px}#handset .tiles{margin:12px 0;gap:6px}
 #handset .tiles button{padding:9px 0;gap:4px}#handset .tiles svg{width:23px;height:23px}
 #handKey{top:27%;right:8px;padding:7px}#handKey span{display:none}
}
`
export function handset(g,wheel,settings){
 const el=document.createElement('dialog'),key=document.createElement('button'),style=document.createElement('style')
 style.textContent=styles;el.id='handset';el.setAttribute('aria-label','Vesper phone')
 key.id='handKey';key.innerHTML=icon('phone')+'<span>0</span>';key.setAttribute('aria-label','Open phone');key.hidden=true
 document.body.append(style,key,el)
 const $=s=>el.querySelector(s),msg=s=>{$('output').textContent=s}
 let page='',map,wasMenu=false,atDoor
 const busy=()=>g.garage||g.netMenu||g.radial||g.photo||g.wheelTrip||g.director?.active||!document.getElementById('veil').hidden||document.querySelector('dialog[open]')
 const free=()=>g.mode==='Cruise'&&!g.coop?.active&&!g.activity?.active&&!g.place
 const nearby=()=>g.room?g.building:g.lastRoof&&floorOf(g)==='R'?g.lastRoof.door:g.nearPlace
 const allowWeather=()=>free()&&(!g.shared||g.shared.self===0)
 function close(){
   if(!el.open)return
   map?.dispose();map=null;el.close();page=''
   g.garage=g.netMenu=wasMenu;g.handOpen=false
   el.replaceChildren();key.blur()
 }
 function go(tab){
   if(!el.open){
     if(busy())return
     if(document.pointerLockElement)document.exitPointerLock?.()
     atDoor=nearby();g.handOpen=true;wasMenu=!!g.garage;g.garage=g.netMenu=true;key.hidden=true;el.showModal()
   }
   map?.dispose();map=null;page=tab
   const labels={home:'Vesper',climate:'Sky & time',map:'Navigation',delivery:'Motor pool',settings:'Settings',camera:'Camera',floors:'Lift'}
   el.classList.toggle('full',tab==='map')
   el.innerHTML='<header>'+(tab==='home'?'':button('home','‹','aria-label="Phone home"'))+'<span>'+labels[tab]+'</span>'+button('close','×','aria-label="Close phone"')+'</header><main></main><output aria-live="polite"></output>'
   let html='<div class="stack">'
   if(tab==='home'){
     const districtName=inRiver(g.x,g.z)?reachDistricts[reachIndex(g.x,g.z)].name:districts[district(g.x,g.z)]
     html='<div class="digits">'+time(clockHour(g))+'</div><p>'+districtName+' &nbsp; / &nbsp; '+weatherName(g)+'</p><div class="tiles">'
     for(const [id,name] of Object.entries({map:'Map',climate:'Weather',delivery:'Delivery',camera:'Camera',floors:'Floors',settings:'Settings'}))html+=button(id,icon(id)+name)
     html+='</div><h2>'+(g.room?g.room.name:g.walking?'On foot':g.vehicle.name)+'</h2><p>'+(g.pin?'GPS · '+g.pin.name:'0  Phone &nbsp; / &nbsp; 8  Map &nbsp; / &nbsp; T  '+(g.room?'Counter':'Travel'))+'</p>'
   }else if(tab==='climate'){
     const rate=g.climate?.rate||0
     html+='<h2>'+time(clockHour(g))+'</h2><label>Weather<select id="front">'+options(climates,climates.indexOf(weatherName(g)))+'</select></label><label>Local hour<input id="hour" type="range" min="0" max="1439" step="1" value="'+Math.round(clockHour(g)*60)+'"></label><label>Day length<select id="rate">'+options(['Hold time','24 hours','24 minutes','4 minutes'],[0,1,60,360].indexOf(rate))+'</select></label><p>'+(allowWeather()?'The sky changes first. Puddles form and dry gradually.':'Available to the host in Free roam.')+'</p>'+button('apply','Apply weather','class="primary" '+(allowWeather()?'':'disabled'))
   }else if(tab==='camera'){
     html+='<h2>Photo mode</h2><label>Look<select id="tone">'+options(['Original','Silver','Amber','Ultraviolet'],g.phoneTone||0)+'</select></label><label>Field of view <b>'+(g.phoneFov||48)+'°</b><input type="range" id="lens" min="28" max="88" value="'+(g.phoneFov||48)+'"></label><p>Orbit the camera, then save the frame. Use the outdoor 3D view.</p>'+button('shoot','Open camera','class="primary" '+(g.room||g.flat?'disabled':''))
   }else if(tab==='delivery'){
     html+='<h2>Vehicle delivery</h2><label>Model<select id="model">'+options(roster.map(a=>a.name),g.vehicle.id)+'</select></label><p>Stop outdoors on a clear street. On foot, leave space for a safe drop-off.</p>'+button('send','Request delivery','class="primary" '+(g.room?'disabled':''))+button('bay','Route to nearest garage')
   }else if(tab==='settings'){
     html+='<h2>Driving view</h2>'+button('radar','Radar · '+(g.hideRadar?'Off':'On'))+button('markers','Map detail · '+(g.minimalRadar?'Simple':'Full'))+button('north',g.northUp?'North up':'Camera up')+button('hover','Mouse look · '+(settings.hoverLook?'Hover':'Drag'))+button('arrows','On-foot arrows · '+(settings.arrowStrafe?'Sideways':'Turn'))+button('motion','Camera motion · '+(settings.stable?'Reduced':'Standard'))+button('options','All settings')
   }else if(tab==='floors'){
     const building=atDoor,floors=floorOptions(g,building)
     html+='<h2>'+floorOf(g)+'</h2><p>'+(building?.name||'Visit a building to use its lift.')+'</p>'
     if(g.room){
       for(const id of floors)html+=button('lift-'+id,id+' &nbsp; '+layout.floors[id],id===g.floorCode?'disabled':'')
       if(floors.length===1)html+='<p>Single-floor venue</p>'
     }else if(building)html+='<p>Use Y at the door to enter.</p>'
     html+=button('map','View floor plan')
   }else if(tab==='map'){
     $('main').innerHTML='<canvas aria-label="Drag to pan, scroll to zoom, select a destination"></canvas>'
     el.insertAdjacentHTML('beforeend','<div class="bar"><b></b><div hidden></div></div>')
     map=vectorMap(g,$('canvas'),$('.bar b'),tools)
     tools();return
   }
   $('main').innerHTML=html+(tab==='home'?'':'</div>')
   if(tab==='camera')$('#lens').oninput=()=>$('main b').textContent=$('#lens').value+'°'
   if(tab==='climate')$('#hour').oninput=()=>$('h2').textContent=time(+$('#hour').value/60)
   $('main button:not([disabled])')?.focus({preventScroll:true})
 }
 function tools(){
   const p=map.goal(),bar=$('.bar')
   for(const b of bar.querySelectorAll('button'))b.remove()
   const plan=map.plan
   let content=''
   if(plan){
     content+=button('outside','Street map')
     for(const f of map.levels())content+=button('floor-'+f,f,f===map.code?'class="chosen"':'')
     if(free())for(const dest of map.code==='R'?['exit']:map.levels().length>1?['desk','wing','lift','stairs','exit']:['desk','wing','exit'])content+=button('route-'+dest,'→ '+({desk:'Counter',wing:'Rear room',stairs:'Stairs',lift:'Lift',exit:'Exit'})[dest])
     if(g.room&&p.id===g.building?.id&&g.floorCode!==map.code)content+=button('lift-'+map.code,'Ride lift','class="primary"')
   }else{
     content+=button('minus','−')+button('plus','+')+button('world','World')+button('center','Locate')+button('layers','Markers')+button('point','Pin center')
     if(map.levels().length)content+=button('inspect','Floor plan')
     if(p?.depth!==undefined&&Number.isFinite(p.a)&&!g.meet?.active&&!g.room&&free())content+=button('arrive','Travel')
     if(p&&free())content+=button('gps','Set GPS','class="primary"')
     if(g.pin||g.insideGoal)content+=button('clear','Clear')
   }
   bar.insertAdjacentHTML('beforeend',content)
 }
 function act(id,b){
   if(id==='close')return close()
   if(['home','climate','camera','delivery','settings','map','floors'].includes(id))return go(id)
   if(id==='apply'&&allowWeather()){
     const speed=[0,1,60,360][+$('#rate').value]
     setClimate(g,climates[+$('#front').value],+$('#hour').value/60,speed>0,speed);close();return
   }
   if(id==='send'){const model=+$('#model').value;close();g.alert=deliverCar(g,model);g.alertTime=3;return}
   if(id==='shoot'){g.phoneTone=+$('#tone').value;g.phoneFov=+$('#lens').value;close();wheel.cameraMode();return}
   if(id==='options'){close();g.phoneSettings?.();return}
   if(id==='bay'&&free()){
     let best,d=Infinity
     for(const p of serviceZones()){const m=(p.x-g.x)**2+(p.z-g.z)**2;if(m<d){best=p;d=m}}
     if(best)g.atlas.route({...best,kind:3,r:district(best.x,best.z),custom:true})
     close();return
   }
   if(id==='hover'||id==='arrows'){
     const k=id==='hover'?'hoverLook':'arrowStrafe'
     settings[k]=!settings[k];g.persistPhone?.();go('settings');return
   }
   if(id==='motion'){settings.stable=!settings.stable;g.persistPhone?.();go('settings');return}
   if(['radar','markers','north'].includes(id)){
     const k={radar:'hideRadar',markers:'minimalRadar',north:'northUp'}[id]
     g[k]=!g[k];go('settings');return
   }
   if(id.startsWith('lift-')){const f=id.slice(5);close();g.atlas.lift(f);return}
   if(!map)return
   if(id==='arrive'&&free()&&!g.meet?.active&&!g.room){
     const a=map.goal()
     close();g.insideGoal=null;g.atlas.arrive(a);return
   }
   if(id==='outside')map.inspect('')
   if(id==='inspect')map.inspect('G')
   if(id.startsWith('floor-'))map.inspect(id.slice(6))
   if(id==='world'||id==='center'||id==='point')map[id]()
   if(id==='minus'||id==='plus')map.zoom(id==='plus'?1.65:1/1.65)
   if(id==='layers')b.textContent=map.markers()?'Markers':'Markers off'
   if(id==='clear'){g.insideGoal=null;g.atlas.route(null);map.select(null)}
   if((id==='gps'||id.startsWith('route-'))&&free()){
     const p=map.goal(),floor=map.code
     g.insideGoal=id==='gps'?null:{building:p,floor,where:id.slice(6)}
     if(!g.room||g.building?.id!==p.id)g.atlas.route(p)
     close()
   }
 }
 function command(k,pad=false){
   g.padMap=pad
   if(k==='Digit0'){el.open?close():go('home');return}
   if(k==='Digit8'){page==='map'?close():go('map');return}
   if(!el.open)return
   if(k==='Escape'){if(page==='home'||page==='map')close();else go('home');return}
   const input=document.activeElement
   if(k==='Enter'){
     if(input?.matches('button')&&el.contains(input))input.click()
     else if(page==='map'&&!map.plan)map.point()
     return
   }
   if(pad&&(k==='ArrowUp'||k==='ArrowDown')&&input?.matches('select,input')){
     const n=k==='ArrowUp'?1:-1
     if(input.tagName==='SELECT')input.selectedIndex=(input.selectedIndex+n+input.length)%input.length
     else if(n===1)input.stepUp(input.id==='hour'?30:2)
     else input.stepDown(input.id==='hour'?30:2)
     input.dispatchEvent(new Event('input',{bubbles:true}));return
   }
   if(!pad&&page==='map'&&['KeyA','KeyD','KeyW','KeyS'].includes(k)){
     if(!map.plan)map.pan(Number(k==='KeyD')-Number(k==='KeyA'),Number(k==='KeyS')-Number(k==='KeyW'))
     return
   }
   if(pad&&page==='map'&&['PanLeft','PanRight','PanUp','PanDown'].includes(k)){
     if(!map.plan)map.pan(Number(k==='PanRight')-Number(k==='PanLeft'),Number(k==='PanDown')-Number(k==='PanUp'))
     return
   }
   if(page==='map'&&['KeyA','KeyD'].includes(k)){map.zoom(k==='KeyD'?1.5:.6667);return}
   if(k.startsWith('Arrow')){
     if(page==='map'&&!map.plan&&(k==='ArrowUp'||k==='ArrowDown'))map.pan(0,k==='ArrowUp'?-1:1)
     else{
       const list=Array.from(el.querySelectorAll('button:not(:disabled),input,select')),i=list.indexOf(document.activeElement)
       list[(i+list.length+(k==='ArrowLeft'||k==='ArrowUp'?-1:1))%list.length]?.focus()
     }
   }
 }
 key.onclick=()=>go('home')
 let previousRoute=''
 function notify(){
   const route=g.pin?.name||''
   if(route!==previousRoute&&route&&settings.alerts!==false){
     key.animate?.([{boxShadow:'0 0 0 2px #64d9ff'},{boxShadow:'0 0 0 16px transparent'}],{duration:750,iterations:2})
     if(!g.alertTime){g.alert='GPS   /   '+route;g.alertTime=1.6}
   }
   previousRoute=route
 }
 el.oncancel=e=>{e.preventDefault();command('Escape')}
 el.onclick=e=>{const b=e.target.closest('[data-act]');if(b&&!b.disabled)act(b.dataset.act,b)}
 return {command,floors:()=>go('floors'),get open(){return el.open},
   tick(){notify();key.hidden=!!(g.garage||g.netMenu||g.radial||g.photo||g.director?.active||g.wheelTrip||!document.getElementById('veil').hidden)},
   dispose(){close();key.remove();el.remove();style.remove()}}
}

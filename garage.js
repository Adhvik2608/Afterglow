import {routine,trainingPanel} from './lifestyle.js'
import {clearPose} from './character-state.js'
import {selectPeriod} from './climate.js'
import {driverCard,downloadDriver} from './driver-card.js'
import {readProfile,career,balance,commit,storageStatus} from './save.js'
import {storeBuild,powerFactor} from './sandbox-physics.js'
import {finishes,graphics,wheels,wings,money,shopPanel,statsPanel,garagePanel,service,buy,updateGraph} from './shop.js'
import {places,periods,missionMode,action,teleport,equip,roster} from './sandbox.js'
import {fabric} from './traffic-people.js'
const colors=[0x944fd2,0xee1729,0x135de7,0x12ae91,0xffc908,0xbfcfda,0x272332]
const tabs=['Garage','Session','Driver','Mods','Career','Bays']
const modes=['Cruise','Heist','Drift','Drag']

const tips={Cruise:'O for Copper Ridge, Shift + O for Sunset Dunes. Stop and press F to walk. Press V to switch drivers.',Heist:'Collect the diamond, lose your tail and deliver the take. Police are active during jobs.',Drift:'On the boardwalk, hold Space through turns at speed to score. Traffic stays live.',Drag:'Launch north along this street. The 402 m timer starts as you move. Traffic is off.'}
const style=`
#bayHub{position:absolute;inset:0;z-index:5;pointer-events:none;--acid:#ff5825;--steel:#adbdca;--panel:clamp(333px,35vw,500px);--pad:clamp(18px,2.1vw,32px);font:600 15px Barlow,Arial,sans-serif;color:#fff}
#bayHub button,#bayHub select{pointer-events:auto;cursor:pointer}
#bayHub button:hover{filter:brightness(1.2);color:#ff834f}
#bayHub button:focus-visible,#bayHub select:focus-visible,#bayHub input:focus-visible{outline:2px solid #ff783a;outline-offset:1px}
#hubOpen{display:flex;position:absolute;right:calc(2.7% + 49px);top:3.9%;gap:3px}
#hubOpen button,#hubGears button{height:40px;min-width:40px;border:1px solid #a4bac850;background:#07111cdb;font:italic 700 16px var(--display);padding:0 12px;text-transform:uppercase}
#hubOpen button:first-child{background:#ff5825;border-color:#ff6939}
#hubOpen button:first-child:hover{color:#fff}
#hubOpen button[data-key=night]{background:#8af4de;color:#0b2131;border-color:#c8fff6}
@media(max-width:400px),(min-width:646px) and (max-width:889px) and (orientation:landscape){#hubOpen button[data-key=night]{display:none}}
#hubGears{display:flex;position:absolute;right:3%;bottom:24%;gap:4px}
#hubGarage{position:absolute;inset:0;pointer-events:auto;background:linear-gradient(90deg,#070b13f5 0%,#04080dc7 var(--panel),transparent 68%),linear-gradient(0deg,#05080ee6 0,transparent 25%,transparent 72%,#060a129e 100%)}
#hubGarage aside{width:var(--panel);height:100%;display:flex;flex-direction:column;background:linear-gradient(145deg,#141d29ec,#060b12ef 85%);border-right:1px solid #b7d8f72b}
#hubGarage header{padding:clamp(15px,4vh,42px) var(--pad) 0}
#hubGarage h2,#hubGarage h3{font:italic 800 clamp(36px,5.4vh,59px)/1 var(--display);letter-spacing:-.01em;margin:4px 0 14px;text-transform:uppercase}
#hubGarage h3{font-size:clamp(24px,4vh,37px);margin:0;line-height:1.1}
#hubGarage small,#hubGarage label{font:700 11px/1.2 Barlow;letter-spacing:.13em;text-transform:uppercase;color:var(--steel)}
#hubGarage small{color:#ff7842}
#hubGarage nav,.hubChips,.hubRow,.hubData{display:flex;gap:4px;align-items:center}
#hubGarage nav{padding:0 var(--pad);border-bottom:1px solid #9fc9f22b}
#hubGarage nav button,.hubChips button,#hubGarage .hubLink{font:italic 700 18px var(--display);text-transform:uppercase;padding:11px 2px;flex:1;border-bottom:2px solid transparent;color:#b4c0d2}
#hubGarage button[aria-selected=true]{color:#fff;border-bottom:2px solid var(--acid)}
#hubGarage article{flex:1;overflow:auto;scrollbar-width:thin;scrollbar-color:#455267 transparent;overscroll-behavior:contain;padding:0 var(--pad) 15px}
#hubGarage label{display:block;margin:clamp(15px,2.85vh,29px) 0 8px}
#hubGarage label span{color:white;float:right}
#hubGarage select,#hubGarage .hubArrow,.hubChips button{background:#253241;border:1px solid #bddfff1c;height:43px;font:italic 700 19px var(--display);color:white;padding:0 10px;text-transform:uppercase;border-radius:0}
#hubGarage select{width:100%;flex:1;min-width:0}
#hubGarage .hubArrow{font:600 28px var(--display);width:41px}
#hubGarage .hubArrow:hover{background:var(--acid)}
.hubData{padding:14px 0;border-bottom:1px solid #9fc9f22b;justify-content:space-between;white-space:nowrap}
.hubData b{font:italic 700 clamp(20px,2.6vh,30px) var(--display)}
#hubGarage .hubData small{display:block;color:#95a6ba;font-size:10px;margin-top:3px}
.hubChips button{height:38px;font-size:17px;padding:0 5px}
.hubChips button[aria-pressed=true]{border-color:#fc713c;background:#78351c55;color:#ff9068}
.hubRow button.swatch{height:31px;flex:1;border:2px solid #ffffff21;transform:skewX(-8deg)}
.hubRow button.swatch[aria-pressed=true]{outline:2px solid white;outline-offset:1px}
#hubGarage .hubLink{border:1px solid #adbdcaa8;display:block;width:100%;margin-top:15px;color:white}
#hubGarage .hubLink:hover{background:#fff1}
#hubGarage p{font:500 14px/1.36 Barlow;color:#afbed1;margin:10px 0 4px}
#hubGarage .hubPaint{display:flex;align-items:center;gap:9px}
#hubGarage .hubPaint label{margin:8px 0;flex:1}
#hubGarage .hubPaint input{cursor:pointer;background:#162436;border:1px solid #586b7a;width:79px;height:34px}
#hubGarage .hubPaint output{font:700 14px monospace}
#hubGarage input{accent-color:var(--acid);width:100%;margin:0}
#hubGarage .hubFoot{padding:13px var(--pad) clamp(16px,3vh,39px);border-top:1px solid #9fc9f22b}
#hubDrive{font:italic 800 24px var(--display);text-transform:uppercase;background:var(--acid);display:flex;align-items:center;justify-content:space-between;width:100%;padding:11px 18px}
#hubGarage #hubDrive:hover{color:#fff}
#hubCaption{position:absolute;bottom:5.4%;left:calc(var(--panel) + 4%);right:4%;display:flex;justify-content:space-between;align-items:end}
#hubGarage #hubCaption h3{font-size:clamp(32px,5.6vw,88px);text-shadow:0 2px 20px #0006;line-height:.97}
#hubCaption p{padding-left:3px}
#hubCaption button{border:1px solid #ffffff55;padding:8px 13px;font:italic 700 17px var(--display);background:#0a141eca;text-transform:uppercase}
#hubBack{position:absolute;top:5%;right:4%;padding:9px 19px;background:#081322ce;border:1px solid #b3dcff4f;font:italic 700 18px var(--display);text-transform:uppercase}
@media(orientation:portrait),(max-width:645px){
 #bayHub{--panel:100%;--pad:19px}
 #hubGarage{background:linear-gradient(0deg,#04080d80,transparent 66%)}
 #hubGarage aside{position:absolute;bottom:0;left:0;height:61%;border-top:1px solid #ffffff66}
 #hubGarage header,#hubCaption p,#hubCaption button{display:none}
 #hubCaption{bottom:62.5%;left:5%;text-shadow:0 2px 5px #000}
 #hubGarage #hubCaption h3{font-size:27px}
 #hubGarage label{margin-top:10px}
 #hubGarage .hubData{padding:8px 0}
 #hubGarage select,#hubGarage .hubArrow,.hubChips button{height:36px}
 #hubBack{top:2.8%;padding:6px 13px}
 #hubGarage .hubFoot{padding:10px var(--pad)}
 #hubDrive{font-size:21px;padding:8px 13px}
 #hubOpen{top:auto;bottom:calc(16% + 40px);right:3%;gap:2px}
 #hubOpen button{font-size:14px;padding:0 6px}
 #hubGears{bottom:calc(16% + 84px)}
}
@media(max-height:540px) and (orientation:landscape){
 #bayHub{--panel:min(45vw,349px);--pad:13px}
 #hubGarage header,#hubCaption p,#hubCaption button{display:none}
 #hubGarage aside{height:100%}
 #hubGarage nav button{padding:7px 0}
 #hubGarage label{margin-top:12px}
 #hubGarage .hubFoot{padding:8px var(--pad)}
 #hubDrive{font-size:20px;padding:6px 14px}
 #hubGarage #hubCaption h3{font-size:26px}
 #hubCaption{bottom:5%;left:calc(var(--panel) + 3%)}
 #hubOpen button{padding:0 8px}
 #hubGears{bottom:35%}
}
#hubGarage nav{display:grid;grid-template-columns:repeat(6,1fr);gap:1px;padding:0 12px}
#hubGarage nav button{font-size:clamp(14px,1.4vw,18px)}
#hubGarage header{padding-top:clamp(13px,2.7vh,34px)}
#hubGarage h2{margin-bottom:6px}
.hubWallet{display:flex;gap:8px;align-items:center;justify-content:space-between;padding:6px var(--pad);font-variant-numeric:tabular-nums;background:#91bdf00a}
.hubWallet b{color:#88ffcd}
.hubWallet span{color:#ffa977}
#hubGarage .hubFoot{padding-top:9px;padding-bottom:12px}
#hubGarage .hubChips button{font-size:clamp(14px,1.4vw,18px)}
#hubGarage button:disabled{opacity:.57;cursor:default}
#hubGarage .bayItem,#hubGarage .kitBuy,#hubGarage .statItem,.bayItem .pickBay{display:flex;align-items:center;gap:10px}
#hubGarage .bayItem,#hubGarage .kitBuy,#hubGarage .statItem{justify-content:space-between;width:100%;padding:12px 1px;border-bottom:1px solid #9fc9f22b}
#hubGarage .kitBuy{padding:14px 10px;background:#253241;margin-top:7px;border:1px solid #bddfff1c}
#hubGarage .kitBuy strong,#hubGarage .dock{color:#84ffe2}
#hubGarage .dock{font-size:13px;text-transform:uppercase;padding:9px;background:#24414366}
#hubGarage .pickBay{flex:1;text-align:left;font:italic 700 19px var(--display);min-height:36px}
#hubGarage .statItem b{font:italic 700 20px var(--display);color:#beeeff}
#hubGarage .dyno{padding:7px 11px 0;border:1px solid #d3e1ee27;background:#0a101b8a}
#hubGarage .dyno svg{width:100%;height:auto}
#hubGarage .dyno .hubData{padding:5px 0 10px;border:none}
#hubGarage .dyno small{letter-spacing:.03em}
#hubGarage progress{accent-color:#ff6631;width:100%}
#hubGarage .star{width:42px;height:43px;font-size:24px;background:#253241;color:#ffb95b}
#hubGarage #hubBlip{position:absolute;top:6%;left:calc(var(--panel) + 3%);padding:10px 16px;border-left:3px solid #ff6939;background:#071322ed;color:#e8f6ff;font-size:15px;max-width:38%;pointer-events:none}
#hubGarage #hubBlip[hidden]{display:none}
#hubGarage .hubRow .star[aria-pressed=true]{color:#ffc554}
@media(orientation:portrait),(max-width:645px){
 #hubGarage #hubBlip{left:4%;top:3%;max-width:62%;font-size:13px;padding:7px 9px}
 #hubOpen button{font-size:13px;padding:0 4px;min-width:32px;height:36px}
 #hubGarage .star{height:36px}
 #hubGarage nav button{padding:7px 0}
 #hubGarage .hubFoot{padding:7px var(--pad)}
}
@media(max-height:540px) and (orientation:landscape){
 #hubOpen button{font-size:13px;padding:0 5px}
 #hubGarage nav button{font-size:14px}
 #hubGarage .hubFoot{padding:6px var(--pad)}
 #hubGarage #hubBlip{font-size:13px;padding:7px;max-width:30%}
}
`
function hex(value){return '#'+value.toString(16).padStart(6,'0')}
function boxes(name,values,selected){
 return '<div class="hubChips">'+values.map((v,i)=>'<button data-key="'+name+'" data-val="'+i+'" aria-pressed="'+(i===selected)+'">'+v+'</button>').join('')+'</div>'
}
function paints(list,value,key){
 return '<div class="hubRow">'+list.map((v,i)=>'<button class="swatch" aria-label="Color '+(i+1)+'" style="background:'+hex(v)+'" data-key="'+key+'" data-val="'+i+'" aria-pressed="'+(key==='paint'?value===v:value===i)+'"></button>').join('')+'</div>'
}
function options(list,id){
 return list.map((v,i)=>'<option value="'+i+'"'+(i===id?' selected':'')+'>'+v+'</option>').join('')
}
import {physical} from './settings-schema.js'
export function garage(g,initial){
 const hub=document.createElement('div');hub.id='bayHub'
 const veil=document.getElementById('veil')
 hub.innerHTML='<style>'+style+'</style><div id="hubOpen"><button data-key="atlas">Map · T</button><button data-key="garage">Garage · G</button><button data-key="KeyF">Exit · F</button><button data-key="KeyV">V</button><button data-key="night" aria-label="Night runs" hidden>Runs · J</button></div><div id="hubGears" hidden><button data-key="KeyQ">−</button><button data-key="KeyB">Clutch</button><button data-key="KeyE">+</button></div><section id="hubGarage" hidden role="dialog" aria-label="Garage"><aside><header><small>Vesper Bay &nbsp; / &nbsp; Free roam</small><h2>The garage</h2></header><div class="hubWallet"></div><nav></nav><article></article><div class="hubFoot"><button id="hubDrive" data-key="close">Drive now</button></div></aside><div id="hubCaption"></div><div id="hubBlip" role="status" hidden></div><button id="hubBack" data-key="close">Close ×</button></section>'
 document.body.append(hub)
 const el=id=>hub.querySelector(id),menu=el('#hubGarage'),open=el('#hubOpen'),body=el('article'),gears=el('#hubGears')
 const box=el('aside')
 let tab=0,bay=0,blipTimer=0
 const presets=['Street','Track','Drift'],trans=['Auto','Manual','Clutch']
 function load(mode){
  g.career=career()
  const slot=g.career
  g.drivers=slot.drivers
  Object.assign(g,slot.settings)
  equip(g,slot.vehicle)
  missionMode(g,mode)
  if(mode!=='Heist')g.heat=slot.settings.heat
 }
 load(initial==='heist'?'Heist':'Cruise')
 function save(){
  if(g.career!==career())return
  storeBuild(g)
  const prefs=g.career.settings
  for(const k in prefs)if(k!=='heat'||g.mode!=='Heist')prefs[k]=g[k]
  commit()
 }
 function blip(msg){
  const b=el('#hubBlip')
  b.textContent=msg;b.hidden=false
  clearTimeout(blipTimer);blipTimer=setTimeout(()=>{b.hidden=true},2200)
 }
 function refresh(){
  const v=g.vehicle,d=g.drivers[g.driver],scroll=body.scrollTop
  const m=g.mods,slot=readProfile().active
  el('h2').textContent=['The garage','Session','Drivers',g.driveIn?'Pitlane':'Mod shop','Career','Showcase'][tab]
  el('.hubWallet').innerHTML='<small>Slot 0'+(slot+1)+'</small><b>'+money(balance())+'</b><span>'+g.career.stats.rp+' RP</span>'
  el('nav').innerHTML=tabs.map((label,i)=>'<button data-key="tab" data-val="'+i+'" aria-selected="'+(tab===i)+'">'+label+'</button>').join('')
  g.previewDriver=tab===2
  el('#hubCaption').innerHTML=g.previewDriver?'<div><small>Vesper Racing &nbsp; / &nbsp; Driver 0'+(g.driver+1)+'</small><h3>'+d.name+'</h3><p>V &nbsp; · &nbsp; Switch driver on the street</p></div><div class="portraitTools"><button data-key="portrait">'+(g.portraitShot?'Full body':'Portrait')+'</button><button data-key="angle">Rotate</button></div>':'<div><small>'+v.category+' &nbsp; / &nbsp; '+v.designation+'</small><h3>'+v.name+'</h3><p>Model '+String(v.id+1).padStart(2,'0')+' &nbsp; / &nbsp; '+roster.length+' &nbsp; · &nbsp; Original tribute</p></div><button data-key="angle">Rotate</button>'
  el('#hubDrive').innerHTML=(g.walking?'Continue on foot':g.mode==='Heist'?'Run heist':'Drive now')+''
  if(tab===0)body.innerHTML='<label for="garageCar">Collection <span>'+(v.id+1)+' / '+roster.length+'</span></label><div class="hubRow"><button class="hubArrow" aria-label="Previous car" data-key="prev">‹</button><select id="garageCar">'+options(roster.map(c=>(g.career.cars[c.id].favourite?'★ ':'')+c.name+' · '+c.category),v.id)+'</select><button class="hubArrow" aria-label="Next car" data-key="next">›</button><button class="star" data-key="star" aria-label="Favorite car" aria-pressed="'+m.favourite+'">'+(m.favourite?'★':'☆')+'</button></div><div class="hubData"><b>'+v.mass+'<small>kg</small></b><b>'+Math.round(v.torque[5]*powerFactor(g))+'<small>Nm</small></b><b>'+v.redline+'<small>RPM</small></b><b>'+v.gears.length+'<small>Gears</small></b></div><label>Paint</label>'+paints([v.paint,...colors],g.paint,'paint')+'<div class="hubPaint"><label for="hubPaint">Custom paint</label><output id="paintHex">'+hex(g.paint).toUpperCase()+'</output><input type="color" id="hubPaint" value="'+hex(g.paint)+'"></div><label>Finish</label>'+boxes('finish',finishes,m.finish)+'<label>Decal</label>'+boxes('decal',g.career.unlocks.club?[...graphics,'Club']:graphics,m.decal)+'<label>Setup</label>'+boxes('tune',presets,presets.indexOf(g.tune))+'<label>Transmission</label>'+boxes('gearbox',trans,trans.indexOf(g.gearbox))+(g.gearbox==='Auto'?'':'<p>Q downshift · E upshift'+(g.gearbox==='Clutch'?' · Hold B for clutch':'')+'</p>')+'<label>Assists</label><div class="hubChips">'+['absOn','tcs','stm'].map((k,i)=>'<button data-key="'+k+'" aria-pressed="'+g[k]+'">'+['ABS','TCS','STM'][i]+'</button>').join('')+'</div>'
  else if(tab===1)body.innerHTML='<label>Activity</label>'+boxes('mode',modes,modes.indexOf(g.mode))+'<p>'+tips[g.mode]+'</p><button class="hubLink" data-key="atlas">World map &amp; travel</button><button class="hubLink" data-key="online">Online free roam</button><button class="hubLink" data-key="coop">Co-op heist</button><button class="hubLink" data-key="events">Night runs &amp; city events</button>'+(g.mode==='Heist'?'<p>Police are active during getaway jobs.</p>':'<label>Police heat</label>'+boxes('heat',['Off','On'],+g.heat))+' '+(g.mode==='Drag'?'<button class="hubLink" data-key="reset">Reset drag strip</button>':'<label for="garagePlace">Fast travel</label><select id="garagePlace">'+options(places,g.location)+'</select>')+'<label for="garageClock">Atmosphere</label><select id="garageClock">'+options(periods,periods.indexOf(g.clock))+'</select><label for="garageTraffic">Traffic &amp; walkers <span id="roadPct">'+g.density+'%</span></label><input type="range" min="0" max="100" id="garageTraffic" value="'+g.density+'">'
  else if(tab===2)body.innerHTML='<label>Driver slot</label>'+boxes('driver',['01 · '+g.drivers[0].name,'02 · '+g.drivers[1].name],g.driver)+'<label>Build</label>'+boxes('build',['Broad','Lean'],d.build)+'<label>Hair</label>'+boxes('haircut',['Sweep','Pony','Curls','Bob'],d.haircut??g.driver)+'<label>Wardrobe</label>'+boxes('style',['Race','Linen','Bomber'],d.style||0)+'<label>Fabric</label>'+paints(fabric,d.outfit,'outfit')+'<label>Accessory</label>'+boxes('hat',['None','Cap'],+d.hat)+trainingPanel(g)+'<label>Driving telemetry</label>'+boxes('telemetry',['Off','On'],+g.telemetry)+'<label>Driver card <span>JSON · Vesper 1</span></label><div class="hubChips"><button data-key="loadRig">Import driver</button><button data-key="saveRig">Export driver</button></div><input id="driverFile" type="file" accept="application/json,.json" hidden><p>V swaps drivers instantly. Stop, then press F to step out. Double-tap F at 29 km/h or more to bail out. Walk with WASD and hold Shift to run. Return to the car and press F to get back in.</p>'
  else if(tab===3)body.innerHTML=shopPanel(g,boxes)
  else if(tab===4)body.innerHTML=statsPanel(g,slot,boxes)
  else body.innerHTML=garagePanel(g,bay,boxes)
  if(tab===1&&g.shared?.self>0){
    const selector=el('#garageClock'),traffic=el('#garageTraffic')
    selector.value=periods.indexOf(g.shared.clock)
    selector.disabled=traffic.disabled=true
    traffic.value=g.shared.density;el('#roadPct').textContent=g.shared.density+'%'
    const note=document.createElement('p')
    note.textContent='The host sets weather and traffic for this room. Your solo settings stay saved.'
    body.appendChild(note)
  }
  body.scrollTop=scroll
 }
 function show(value){
  g.garage=value;menu.hidden=!value;open.hidden=value;g.clutch=false
  if(value){el('#hubBlip').hidden=true;refresh();if(storageStatus)blip(storageStatus);g.previewAngle=0;el('#hubDrive').focus({preventScroll:true})}
  else save()
  sync()
 }
 let lastWalk=-1,lastKeys
 function sync(){
   if(g.garage){
    g.previewWidth=box.clientWidth/window.innerWidth
    g.portrait=box.clientHeight<window.innerHeight*.87
   }
   if(lastWalk!==g.walking||lastKeys!==g.preferences?.bindings){
     lastWalk=g.walking;lastKeys=g.preferences?.bindings
     const key=k=>physical(lastKeys,k)
     const labels=['Map · '+key('KeyT'),'Garage · '+key('KeyG'),(g.walking?'Enter':'Exit')+' · '+key('KeyF'),key('KeyV'),'Runs · '+key('KeyJ')]
     for(let i=0;i<labels.length;i++)open.children[i].textContent=labels[i]
     for(const [action,k] of [['driver','Tab'],['action','KeyZ']]){
       const b=open.querySelector('[data-context="'+action+'"]');if(b)b.textContent=(k==='Tab'?'':'Actions · ')+key(k)
     }
   }
   gears.hidden=g.garage||g.walking||g.gearbox==='Auto'||!matchMedia('(pointer:coarse)').matches
   gears.children[1].hidden=g.gearbox!=='Clutch'
 }
 function input(k){
  if(k==='KeyG'||k==='Escape'&&g.garage){show(!g.garage);return}
  action(g,k,performance.now())
  if(k==='KeyV')save()
  sync()
 }
 function change(id){
   if(g.walking){clearPose(g);g.x=g.park.x;g.z=g.park.z;g.a=g.park.a;g.walking=false;g.exit=0}
   equip(g,(id+roster.length)%roster.length)
 }
 function key(e){
   if(!veil.hidden||g.room||g.netMenu||g.photo||g.radial||g.director?.active||e.metaKey||e.ctrlKey)return
   const k=g.bindings?.[e.code]||e.code
   if(g.garage){
    e.stopImmediatePropagation()
    if(k==='Escape'||k==='KeyG'){e.preventDefault();if(!e.repeat)input(k)}
    if(k==='Enter'&&e.target===document.body){e.preventDefault();show(false)}
    if(e.target.tagName!=='SELECT'&&e.target.tagName!=='INPUT'&&(k==='ArrowLeft'||k==='ArrowRight')){
      e.preventDefault();change(g.vehicle.id+(k==='ArrowLeft'?-1:1));save();refresh();blip(g.vehicle.name)
    }
    return
   }
   if(k==='KeyB'){g.clutch=true;return}
   if(g.walking&&(k==='KeyQ'||k==='KeyE'))return
   if(['KeyV','KeyF','KeyG','KeyQ','KeyE'].includes(k)){e.stopImmediatePropagation();e.preventDefault();if(!e.repeat)input(k)}
 }
 function release(e){if((g.bindings?.[e.code]||e.code)==='KeyB')g.clutch=false}
 function unclutch(){g.clutch=false}
 hub.onpointerdown=e=>{if(e.target.dataset.key==='KeyB'){g.clutch=true;e.target.setPointerCapture(e.pointerId)}}
 hub.onlostpointercapture=e=>{if(e.target.dataset.key==='KeyB')unclutch()}
 hub.onclick=e=>{
   const b=e.target.closest('button')
   if(!b||!veil.hidden)return
   const k=b.dataset.key,n=+b.dataset.val,d=g.drivers[g.driver]
   let note=''
   const m=g.mods,p=g.career
   if(g.meet?.active&&['mode','reset','slot','insurance'].includes(k)){
     blip('Leave the online session first');return
   }
   switch(k){
    case 'night':g.activity?.menu(true);return
    case 'events':show(false);g.activity?.menu();return
    case 'heat':g.heat=!!n;note='Police heat '+(n?'enabled':'disabled');break
    case 'star':m.favourite=!m.favourite;note=m.favourite?'Added to favorites':'Removed from favorites';break
    case 'buy':note=buy(g,b.dataset.item);break
    case 'finish':case 'decal':case 'wheels':case 'aero':
      m[k]=n
      note=[...(k==='finish'?finishes:k==='decal'?[...graphics,'Club']:k==='wheels'?wheels:wings)][n]+' · '+(k==='decal'?'Livery':k==='aero'?'Aero kit':k)
      break
    case 'boostEnabled':m.boostEnabled=!!n;note=n?'Boost armed · Hold Shift or X':'Boost disabled';break
    case 'wash':m.dirt=g.dirt=0;note='Bodywork washed';break
    case 'factory':m.steerRate=100;m.ratio=100;m.suspension=100;m.stance=0;m.aero=0;note='Chassis reset';break
    case 'slot':{
     if(readProfile().active===n)return
     save();readProfile().active=n;load('Cruise')
     note='Loaded slot 0'+(n+1)+' · '+g.vehicle.name;break
    }
    case 'bay':bay=n;break
    case 'favorite':change(n);note=g.vehicle.name+' recalled';break
    case 'recall':if(p.garages[bay][n]>=0)change(p.garages[bay][n]);note=g.vehicle.name+' recalled';break
    case 'park':{
      const bays=p.garages[bay],v=g.vehicle.id
      if(bays[n]===v){bays[n]=-1;note='Showcase bay cleared'}
      else{
       const old=bays.indexOf(v)
       if(old!==-1)bays[old]=-1
       bays[n]=v;note=g.vehicle.name+' · Bay 0'+(n+1)
      }
      break
    }
    case 'insurance':case 'service':{
      const recovering=k==='insurance'&&m.insured
      if(recovering&&g.mode==='Heist'&&g.phase===1){blip('Lose your tail before calling a tow');return}
      note=service(g,k==='insurance')
      if(recovering){missionMode(g,'Cruise');g.heat=p.settings.heat}
      break
    }
    case 'garage':show(true);return
    case 'close':show(false);return
    case 'atlas':show(false);g.atlas?.open();return
    case 'coop':show(false);g.meet.menu('Heist');return
    case 'online':show(false);g.meet.menu('Cruise');return
    case 'tab':tab=n;el('#hubBlip').hidden=true;body.scrollTop=0;break
    case 'prev':case 'next':change(g.vehicle.id+(k==='next'?1:-1));break
    case 'paint':{
      const color=n?colors[n-1]:g.vehicle.paint
      const cleared=g.paint!==color&&g.activity?.respray()
      g.paint=color;note=cleared?'Resprayed · Search cancelled':'Resprayed · '+g.vehicle.name;break
    }
    case 'tune':g.tune=presets[n];break
    case 'gearbox':g.gearbox=trans[n];break
    case 'mode':missionMode(g,modes[n]);if(g.mode!=='Heist')g.heat=p.settings.heat;note=g.mode+' selected';break
    case 'reset':missionMode(g,'Drag');g.heat=p.settings.heat;break
    case 'loadRig':el('#driverFile').click();return
    case 'saveRig':downloadDriver(d,g.driver);return
    case 'workout':case 'rest':routine(g,k);note=k==='rest'?'Rested':'Training complete';break
    case 'driver':g.driver=n;break
    case 'hat':d.hat=!!n;break
    case 'haircut':d.haircut=n;d.hat=false;break
    case 'style':case 'build':case 'outfit':d[k]=n;break
    case 'absOn':case 'tcs':case 'stm':g[k]=!g[k];break
    case 'telemetry':g.telemetry=!!n;break
    case 'portrait':g.portraitShot=!g.portraitShot;refresh();return
    case 'angle':g.previewAngle+=Math.PI*.5;return
    default:input(k);return
   }
   if(k!=='tab'&&k!=='bay'){
    save();blip(note||(k==='next'||k==='prev'?g.vehicle.name:k==='outfit'?'Jacket updated':b.textContent+' selected'))
   }
   refresh()
 }
 hub.oninput=e=>{
   if(e.target.id==='hubPaint'){
     g.paint=parseInt(e.target.value.slice(1),16)
     el('#paintHex').textContent=hex(g.paint).toUpperCase()
     for(const b of body.querySelectorAll('[data-key="paint"]'))b.setAttribute('aria-pressed','false')
   }
   const key=e.target.dataset.kit
   if(key){
    g.mods[key]=+e.target.value
    el('#num-'+key).textContent=e.target.value+e.target.dataset.unit
    if(key==='ratio')updateGraph(g,el('#dyno'))
   }
   if(e.target.id==='garageTraffic'){g.density=+e.target.value;if(g.preferences){g.preferences.population=g.density;g.persistPhone?.()}el('#roadPct').textContent=g.density+'%'}
 }
 hub.onchange=async e=>{
   const id=e.target.id,n=+e.target.value
   if(id==='driverFile'){
    const file=e.target.files[0],idx=g.driver,slot=g.career
    if(!file)return
    try{
      if(file.size>4096)throw Error('Choose a Vesper driver card under 4 KiB.')
      const card=driverCard(JSON.parse(await file.text()))
      if(slot!==g.career||!hub.isConnected)return
      g.drivers[idx]=card;save();refresh();blip(card.name+' ready in slot 0'+(idx+1))
    }catch(error){blip(error instanceof SyntaxError?'Choose a JSON driver card':error.message)}
    return
   }
   if(id==='hubPaint'){
     const value=parseInt(e.target.value.slice(1),16)
     const cleared=value!==g.mods.paint&&g.activity?.respray()
     g.paint=value;save();refresh();blip(cleared?'Resprayed · Search cancelled':'Custom paint saved')
     return
   }
   if(id==='garageCar')change(n)
   else if(id==='garagePlace'){
     if(!teleport(g,n)){blip('Finish this session first');refresh();return}
   }
   else if(id==='garageClock')selectPeriod(g,periods[n])
   else if(!e.target.dataset.kit&&id!=='garageTraffic')return
   save()
   blip(id==='garageCar'?g.vehicle.name:id==='garagePlace'?places[n]:id==='garageClock'?g.clock:id==='garageTraffic'?'Traffic · '+g.density+'%':'Setup saved')
   if(!e.target.dataset.kit&&id!=='garageTraffic')refresh()
 }
 window.addEventListener('keydown',key,true);window.addEventListener('keyup',release);window.addEventListener('blur',unclutch)
 window.addEventListener('resize',sync)
 g.openGarage=(n=0)=>{tab=tabs[n]?n:0;body.scrollTop=0;show(true)}
 window.addEventListener('pagehide',save)
 show(initial==='garage')
 return {sync,dispose(){save();clearTimeout(blipTimer);window.removeEventListener('pagehide',save);window.removeEventListener('resize',sync);window.removeEventListener('keydown',key,true);window.removeEventListener('keyup',release);window.removeEventListener('blur',unclutch);hub.remove()}}
}

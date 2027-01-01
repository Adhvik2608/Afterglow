import {physical} from './settings-schema.js'
import {boardWheel,wheelSpeed,turnHead,wheelPlan} from './pier-ride.js'
import {floorOptions,layout} from './plans.js'
import {fastest} from './navigation.js'
import {roofLanding} from './roof-landing.js'
import {clearPose} from './character-state.js'
import {cityRegistry} from './city-places.js'
import {cityDesk} from './city-desk.js'
import {stamp,nameOf,remark} from './venue-services.js'
import {entryLights} from './entry-lights.js'
import {heightAt} from './terrain.js'
import {meetLocal,nearResident,names} from './neighbours.js'
import {overlooks,specialName} from './destinations.js'
import {district,districtX,districtZ,districts,themes} from './districts.js'
import {closest,makeDirectory,kinds,notes,hues,legend,addresses,addressId,regionEntries,wingName} from './addresses.js'
import {streetDoors} from './architecture.js'
import {interiors} from './interiors.js'
import {action,relocate} from './sandbox.js'
import {chart,worldPoint} from './atlas-view.js'
import {locate} from './geography.js'
import {projectRoute} from './city-chart.js'
import {inRiver,riverStops,riverParking} from './river-plan.js'
import {riverClick,nearestStop,makeRiverRadar,riverRoute} from './river-chart.js'
import {itinerary,mileage,leg} from './grand-tour.js'
import {commit} from './save.js'
const {round,hypot,abs,min,max}=Math
const services=['','Rest until the next shift','Change outfit','Order espresso · $8','Try next outfit','Service your car','Buy provisions · $14','Next radio station','Toggle cap','Check car condition']
const distance=d=>d>999?(d*.001).toFixed(1)+' km':round(d)+' m'
const blocks=x=>round(x/132)*132
export function createAtlas(scene,g,shop){
 makeDirectory()
 const doors=scene?streetDoors(scene):null,inside=interiors(g)
 const registry=cityRegistry(g),lit=scene?entryLights(scene):null
 const spots=[addresses[4849],addresses[4951],addresses[addressId(3,0)],...overlooks,...riverStops]
 const radar=makeRiverRadar(g)
 const trip=itinerary(),km=(mileage(trip)/1000).toFixed(1)
 const dlg=document.createElement('dialog'),hint=document.createElement('button'),exit=document.createElement('button')
 dlg.id='journey';dlg.setAttribute('aria-label','Vesper world map')
 hint.id='walkHint';exit.id='roomExit';hint.hidden=exit.hidden=true
 dlg.innerHTML='<article><div class="mapWrap"><canvas aria-label="Select a district, river stop or door"></canvas><div class="mapTools"><button data-all>All 25 districts</button><button data-locate>My location</button><button data-bay>Bay GP</button><button data-river>Aurora Reach</button></div></div><section class="desk"><header>VESPER &nbsp; / &nbsp; WORLD MAP <button data-close aria-label="Close map">×</button></header><h2>Two coasts</h2><select aria-label="District">'+districts.map((name,i)=>'<option value="'+i+'">'+name+' · '+themes[i]+'</option>').join('')+'<option value="25">Aurora Reach · 25 districts</option></select><select data-scenic aria-label="Scenic stops"><option value="">Featured destinations…</option>'+spots.map((p,i)=>'<option value="'+i+'">'+p.name+' · '+(p.river?'Aurora Reach':districts[p.r])+'</option>').join('')+'</select><div class="choices">'+kinds.map((name,i)=>'<button data-place="'+i+'"><b style="color:'+hues[i]+';text-shadow:0 0 2px #0a1420">'+legend[i]+'</b>'+name+'</button>').join('')+riverStops.map((p,i)=>'<button hidden data-stop="'+i+'"><b>'+(i+1)+'</b>'+p.name+'</button>').join('')+'</div><div class="pick"><button data-next>Next ›</button><strong></strong><small></small><p></p></div><footer><button data-gps>Set GPS</button><button data-travel class="action">Arrive on foot</button></footer><button hidden data-return>Drive back to Vesper Bay</button><button data-local>City guide <span>Find a place &nbsp; /</span></button><button class="trip" data-trip><span>Grand Tour · '+km+' km</span><b></b></button><p data-tip></p></section></article>'
 const styles=document.createElement('style')
 styles.textContent=`
 #journey .choices.east{max-height:min(21vh,180px);overflow:auto;scrollbar-width:thin}
 @media(max-width:760px) and (orientation:portrait){
   #journey .choices.east{max-height:clamp(70px,calc(48vh - 295px),122px);overscroll-behavior:contain}
   #journey .desk footer button{min-height:40px}
 }
 #journey .mapTools [data-river]{background:#193b49;color:#7ce8dc;transition:none}
 #journey .desk h2{font-size:clamp(30px,3.5vw,43px)}
 #journey .mapTools [data-river][aria-pressed=true]{background:#ffb069;color:#102432}
 #journey .choices [hidden],#journey [data-return][hidden]{display:none}
 #journey .choices [data-stop]{font-size:clamp(13px,1.08vw,16px);padding:8px;transition:none}
 #journey .choices [data-stop] b{color:#ffa974;min-width:18px}
 #journey .choices [data-stop].selected b{color:#a53412}
 #journey [data-return]{color:#ffca9a;text-align:center}
 @media(max-width:760px){#journey .mapTools button{font-size:13px;padding:6px 3px}#journey .choices [data-stop]{padding:6px}}
 @media(max-height:555px){
   #journey .choices.east{grid-template-columns:repeat(7,1fr)}
   #journey .choices [data-stop]{font-size:0;text-align:center;padding:7px 0}
   #journey .choices [data-stop] b{font-size:15px}
   #journey .mapTools button{padding:4px 1px;font-size:13px}
 }
 `
 dlg.append(styles)
 // The viewport reticle is shared with the outdoor scene.
 const shade=document.createElement('div')
 shade.style.cssText='pointer-events:none;position:fixed;z-index:4;inset:0;background:#07111c;opacity:0'
 shade.setAttribute('aria-hidden','true')
 function transition(){
   if(!g.stable&&!window.matchMedia('(prefers-reduced-motion: reduce)').matches)
     shade.animate?.([{opacity:.86},{opacity:0}],{duration:235,easing:'ease-out'})
 }
 const company=document.createElement('output')
 company.id='roomCompany';company.hidden=true
 company.style.cssText='position:fixed;left:50%;bottom:calc(5.4rem + env(safe-area-inset-bottom));transform:translateX(-50%);color:#61eed7;background:#101c29ee;padding:.55em 1em;font:700 13px system-ui;border-radius:4px;z-index:5;pointer-events:none;text-align:center'
 document.body.append(dlg,hint,exit,shade,company)
 const el=key=>dlg.querySelector(key),canvas=el('canvas'),selector=el('select'),places=dlg.querySelectorAll('[data-place]'),veil=document.getElementById('veil')
 let r=12,mark=null,overview=true,touring=false,owner=null,near=null,label='',last='',statusTime=0,guideTime=0
 g.pin=g.room=g.nearPlace=null;g.pinLabel=''
 function tell(text,duration=2.6){label=text;statusTime=duration}
 function route(a){touring=false;pin(a)}
 const access={door:null,roof:null,go}
 let landing=null,returning=false
 const desk=cityDesk(g,inside,registry,route,arrive,()=>shop?.sync(),tell,access)
 const usable=()=>g.mode==='Cruise'&&!g.place&&!g.activity?.active&&!g.coop?.active
 el('[data-local]').onclick=()=>{close();desk.directory()}
 function choose(id,kind=1){
   r=id
   const local=r===district(g.x,g.z)
   mark=closest(r,kind,local?g.x:districtX(r),local?g.z:districtZ(r))
 }
 function riverStop(p){
   mark=p;r=p.r;overview=false
 }
 const stopButtons=dlg.querySelectorAll('[data-stop]')
 function sync(){
   const east=!!mark.river,path=riverRoute(g,mark)||fastest({x:g.x,z:g.z,y:g.walking?g.character.floorY:g.vehicleY},mark)
   selector.value=east?25:r
   el('h2').textContent=east?'Aurora Reach':overview?'Two coasts':districts[r]
   el('[data-river]').setAttribute('aria-pressed',String(east&&!overview))
   el('.choices').classList.toggle('east',east)
   for(const b of places)b.hidden=east
   for(const b of stopButtons){
     b.hidden=!east;b.classList.toggle('selected',mark===riverStops[+b.dataset.stop])
   }
   if(east){
     const b=el('.choices .selected[data-stop]'),list=el('.choices')
     if(b)list.scrollTop+=b.getBoundingClientRect().top-list.getBoundingClientRect().top-list.clientHeight*.4
   }
   el('[data-local]').disabled=!usable()
   el('[data-scenic]').value=spots.includes(mark)?spots.indexOf(mark):''
   el('[data-next]').hidden=mark.kind===6&&!east
   el('[data-travel]').textContent=mark.kind===6?'Drive here':'Arrive on foot'
   for(let i=0;i<6;i++)places[i].classList.toggle('selected',i===mark.kind)
   el('.pick strong').textContent=mark.name
   el('.pick p').textContent=mark.blurb||((mark.depth!==undefined||mark.id>=100000)?'Press Y at this entrance for local services, paid work and deliveries.':specialName(mark.id,mark.kind)?mark.kind===3?'See the revolving Caldera XII and single-seater. Service your car at the desk.':'Visit the lagoon lounge and grab a refreshment at the bar.':notes[mark.kind])
   el('.pick small').textContent=(east?'STOP '+(1+riverStops.indexOf(mark))+' OF '+riverStops.length:mark.kind===6?'SCENIC STOP':'№ '+(mark.id+1))+'    /    '+(path?distance(path.length)+' by road':distance(hypot(mark.x-g.x,mark.z-g.z))+' away')
   el('[data-travel]').disabled=g.meet?.active||g.coop?.active||g.activity?.active||g.mode!=='Cruise'||g.place>0
   el('[data-return]').hidden=!inRiver(g.x,g.z)
   el('[data-return]').disabled=el('[data-travel]').disabled
   el('[data-gps]').disabled=!!g.coop?.active||g.mode!=='Cruise'||g.activity?.active
   el('[data-gps]').textContent=g.pin===mark?'Clear GPS':'Set GPS'
   el('[data-all]').textContent=overview?east?'River view':'District view':'World map'
   el('[data-trip] b').textContent=(touring?'Pause':g.career.stats.tourStop===150?'Replay':g.career.stats.tourStop?'Resume':'Start')+' · '+g.career.stats.tourStop+'/150'
   el('[data-tip]').textContent=el('[data-gps]').disabled?'Complete the active job before changing routes.':el('[data-travel]').disabled?'Use GPS here. Travel is available in solo free roam.':overview?'Select a district or an orange river stop.':east?'Tap the strip on the right to explore all of Aurora.':'Choose a marker or category. The arrow shows your position.'
   chart(canvas,g,r,mark,overview,trip,touring,path)
 }
 function open(){
   if(g.room||g.garage||g.photo||g.radial||g.director?.active||dlg.open)return
   if(g.pin&&!g.pin.custom){mark=g.pin;r=mark.r}
   else if(inRiver(g.x,g.z))riverStop(nearestStop(g.x,g.z))
   else choose(district(g.x,g.z))
   overview=!mark.river;g.garage=g.netMenu=true
   dlg.showModal();sync()
 }
 function close(){
   if(!dlg.open)return
   dlg.close();g.garage=g.netMenu=false;shop?.sync()
 }
 dlg.oncancel=e=>{e.preventDefault();close()}
 dlg.onkeydown=e=>{if(e.code==='KeyT'){e.preventDefault();close()}}
 el('[data-scenic]').onchange=e=>{
   if(e.target.value==='')return
   mark=spots[+e.target.value];r=mark.r;overview=false;sync()
 }
 selector.onchange=()=>{
   if(+selector.value===25)riverStop(riverStops[0])
   else choose(+selector.value,mark.kind%6)
   overview=false;sync()
 }
 canvas.onclick=e=>{
   const b=canvas.getBoundingClientRect(),x=(e.clientX-b.left)/b.width,z=(e.clientY-b.top)/b.height
   if(overview){
     const p=worldPoint(x,z)
     if(p.x>6600)riverStop(nearestStop(p.x,p.z))
     else choose(district(p.x,p.z),mark.kind%6)
     overview=false
   }else if(mark.river)riverStop(riverClick(x*canvas.width,z*canvas.height,mark))
   else{
     let best=Infinity
     const hit=worldPoint(x,z,r),target=locate(hit.x,hit.z)
     for(const p of regionEntries[r]){
       const pos=locate(p.x,p.z)
       const d=(pos.x-target.x)**2+(pos.z-target.z)**2
       if(d<best){best=d;mark=p}
     }
   }
   sync()
 }
 el('[data-all]').onclick=()=>{overview=!overview;sync()}
 el('[data-bay]').onclick=()=>{choose(12,1);mark=addresses[addressId(0,0)];overview=false;sync()}
 el('[data-river]').onclick=()=>{riverStop(mark.river?mark:riverStops[0]);sync()}
 el('[data-locate]').onclick=()=>{
   if(inRiver(g.x,g.z))riverStop(nearestStop(g.x,g.z))
   else choose(district(g.x,g.z),mark.kind%6)
   overview=false;sync()
 }
 for(const b of stopButtons){
   const stop=riverStops[+b.dataset.stop]
   b.title=stop.name;b.onclick=()=>{riverStop(stop);sync()}
 }
 el('[data-close]').onclick=close
 for(const button of places)button.onclick=()=>{choose(r,+button.dataset.place);overview=false;sync()}
 el('[data-next]').onclick=()=>{
   if(mark.river){riverStop(riverStops[(riverStops.indexOf(mark)+1)%riverStops.length]);sync();return}
   const row=regionEntries[r],j=row.indexOf(mark)
   for(let k=1;k<=row.length;k++){
    const p=row[(j+k)%row.length]
    if(p.kind===mark.kind){mark=p;break}
   }
   overview=false;sync()
 }
 function pin(p){g.pin=p;g.pinLabel='';guideTime=0}
 el('[data-gps]').onclick=()=>{touring=false;pin(g.pin===mark?null:mark);close()}
 el('[data-trip]').onclick=()=>{
   if(touring){touring=false;pin(null);sync();return}
   if(g.mode!=='Cruise'||g.coop?.active||g.activity?.active){el('[data-tip]').textContent='Start the Grand Tour from free roam.';return}
   touring=true;owner=g.career
   if(owner.stats.tourStop===150)owner.stats.tourStop=0
   pin(trip[owner.stats.tourStop]);close()
   g.alert='GRAND TOUR   /   FOLLOW THE GPS';g.alertTime=2
 }
 function travelRiver(p){
   if(!usable()||g.meet?.active||g.room||!relocate(g,p.x,p.z,p.a,false,true))return
   g.sight=null;route(null);close()
   g.alert=p.name.toUpperCase()+'   /   FREE ROAM';g.alertTime=2
 }
 el('[data-return]').onclick=()=>travelRiver({x:3.6,z:87,a:0,name:'Vesper Bay'})
 el('[data-travel]').onclick=()=>{
   if(mark.river){travelRiver(mark);return}
   if((mark.depth!==undefined||mark.id>=100000)){arrive(mark);return}
   if(mark.kind===6){
     if(relocate(g,mark.x,mark.z,mark.a)){g.sight=mark.id>=10006?null:mark;touring=false;pin(null);close()}
     return
   }
   const x=mark.x-5.6
   if(!relocate(g,x,mark.z+1.1,0))return
   touring=false;pin(null);close()
   action(g,'KeyF')
   g.x=g.character.boardX=mark.x-2.4;g.z=g.character.boardZ=mark.z;g.character.yaw=g.a=g.character.boardA=Math.PI/2
   shop?.sync()
 }
 function arrive(a){
   if(!usable()||g.meet?.active||g.room)return
   // Keep the parked car on a lane. Only the walker is placed at the door.
   const sx=blocks(a.x),sz=blocks(a.z),alongZ=abs(sx-a.x)<abs(sz-a.z)
   const x=alongZ?sx+(a.x>=sx?3.6:-3.6):a.x,z=alongZ?a.z:sz+(a.z>=sz?3.6:-3.6)
   const car=inRiver(a.x,a.z)?riverParking(a.x,a.z):{x,z,a:alongZ?0:Math.PI/2}
   if(!relocate(g,car.x,car.z,car.a,false,Math.max(abs(a.x),abs(a.z))>6600))return
   route(null);close();action(g,'KeyF')
   if(!g.walking)return
   const p=g.character
   g.x=p.boardX=a.x;g.z=p.boardZ=a.z;p.yaw=g.a=p.boardA=a.a
   const y=heightAt(a.x,a.z)+(a.y||0)
   p.floorY=g.surfaces?.probe(a.x,a.z,y,0,0,.6).floor??y
   g.exit=1;p.entry=0;g.door=0
   registry.prepare();g.nearPlace=registry.closest()
   shop?.sync()
 }
 function placeWalker(p){
   clearPose(g)
   const body=g.character
   g.x=body.boardX=p.x;g.z=body.boardZ=p.z;body.yaw=g.a=body.boardA=p.a
   body.floorY=p.floor;body.mode='Idle';body.pitch=.21;g.exit=1
 }
 function go(which){
   if(which==='ride'&&g.room?.type==='pier'){
     g.wheelTrip=boardWheel(g.room,g.time);desk.open.hidden=company.hidden=true
     exit.textContent='‹  End ride   ·   Esc';transition();show('Star Tide   /   '+(scene?'C   View   ·   Y   Return':'Y   Return'),false)
   }else if(which==='roof'&&access.roof){
     const door=access.door,roof=access.roof
     leave();placeWalker(roof);landing={door,roof};g.lastRoof={...roof,door}
     g.alert='ROOFTOP   /   '+door.name.toUpperCase();g.alertTime=2
   }
 }
 function lift(level){
   if(!g.room||!g.building||g.wheelTrip||!floorOptions(g,g.building).includes(level))return false
   if(level==='R'){go('roof');return true}
   if(level===g.floorCode)return true
   const a=g.building,bay=level==='B1'
   // Distinct floor IDs isolate cast, purchases and visible peers.
   const p=level==='G'?g.groundDoor:{...a,id:a.id+(bay?20000000:40000000),level,
     name:a.name+' · '+layout.floors[level],kind:bay?3:1,type:bay?'workshop':'club'}
   g.indoorSync?.clear();g.planAt=performance.now();g.floorCode=level;inside.enter(p)
   exit.textContent='‹  Leave '+p.name+'   ·   Esc'
   statusTime=0;transition();return true
 }
 function endRide(){
   g.wheelTrip=null;desk.open.hidden=false;g.indoorPrompt=false;exit.textContent='‹  Leave '+g.room.name+'   ·   Esc';transition()
 }
 function leave(){
   if(!g.room)return
   if(g.wheelTrip)endRide()
   if(returning){placeWalker(access.door);returning=false;landing=null}
   const angle=(g.room.a??Math.PI/2)-Math.PI
   inside.leave();g.streetAt=performance.now();g.floorCode=null;g.character.yaw=g.a=angle;g.character.viewYaw=undefined
   desk.open.hidden=true;g.nearPlace=null;transition();g.indoorPrompt=false;document.body.classList.remove('indoors');exit.hidden=hint.hidden=true
   company.hidden=true;statusTime=0;last='';near=null
 }
 function connector(){
   if(!g.room||g.levels?.length<2)return ''
   const {x,z}=g.indoorStage
   if(z<3.17)return ''
   if(abs(x-layout.lift.x)<.76)return 'lift'
   if(abs(x-layout.stairs.x)>.77)return ''
   const i=g.levels.indexOf(g.floorCode)
   const goal=g.insideGoal?.building?.id===g.building?.id?g.levels.indexOf(g.insideGoal.floor):-1
   return g.levels[i+(goal>=0&&goal<i||i===g.levels.length-1?-1:1)]
 }
 function use(){
   if(!veil.hidden||g.garage||g.photo||g.radial||g.director?.active)return
   if(g.room){
    if(g.wheelTrip){endRide();return}
    if(inside.byDoor){leave();return}
    const link=connector()
    if(link){if(link==='lift')g.phone.floors();else lift(link);return}
    const msg=inside.use()
    if(msg){
      if(!/^(Need |Earn )/.test(msg))g.indoorSync?.action(1,inside.serviceNear())
      tell(msg,2)
    }
    else if(!inside.serviceNear()){
      const npc=inside.nearestPerson()
      if(npc){inside.greet(npc);tell(nameOf(npc)+' · '+remark(g.room,npc),4.2)}
      else desk.interact()
    }
    return
   }
   if(!usable())return
   if(!g.nearPlace){
     if(local>=0&&g.walking&&!touring&&g.time>=speaking){
       const pick=meetLocal(g,local)
       pin(pick.place);speaking=g.time+4.6;line=pick.line
     }
     return
   }
   if(!g.walking){action(g,'KeyF');shop?.sync();return}
   returning=!!landing&&landing.door===g.nearPlace
   access.door=g.nearPlace
   access.roof=g.surfaces&&Number.isFinite(access.door.floor)?roofLanding(g,access.door):null
   const door=g.nearPlace.original&&!g.nearPlace.outdoor?addresses[g.nearPlace.id]:g.nearPlace
   g.planAt=performance.now();g.building=access.door;g.floorCode='G';g.groundDoor=door.kind===5?{...door,kind:1,type:'park'}:door
   g.levels=floorOptions(g,g.building)
   inside.enter(g.groundDoor)
   stamp(g,door);desk.open.hidden=false
   if(desk.work.parcel?.to.id===door.id)tell('Delivery here · Press T to hand over the parcel',4)
   transition();g.indoorPrompt=false;exit.textContent='‹  Leave '+g.room.name+'   ·   Esc'
   document.body.classList.add('indoors');hint.hidden=true;exit.hidden=false;last=''
 }
 hint.onclick=use;exit.onclick=()=>g.wheelTrip?endRide():leave()
 function show(msg,lock){
   hint.hidden=!msg
   if(!msg)return
   if(last!==msg){last=msg;hint.textContent=msg.replace(/^([FY]) +\//,(_,k)=>physical(g.preferences?.bindings,'Key'+k)+'   /');hint.disabled=lock}
 }
 function update(g,camera,q){
   if(doors)doors(g,q)
   registry.prepare()
   if(lit)lit(g,q)
   if(g.wheelTrip)return
   const can=usable()
   if(touring&&(!can||owner!==g.career)){touring=false;pin(null)}
   if(g.sight&&(g.walking||hypot(g.x-g.sight.x,g.z-g.sight.z)>22))g.sight=null
   if(g.pin&&can&&!g.garage&&!g.director?.active){
     const a=g.pin,dist=hypot(a.x-g.x,a.z-g.z)
     if(dist<(touring?24:7)){
       if(touring){
         const s=++owner.stats.tourStop;commit()
         g.alert=s===150?'GRAND TOUR COMPLETE   /   150 OF 150':districts[a.r].toUpperCase()+'   /   '+s+' OF 150'
         g.alertTime=2.3
         if(s===150)touring=false
         pin(trip[s]||null)
       }else pin(null)
     }else if(g.time>=guideTime){
       guideTime=g.time+.35
       g.pinLabel=(touring?owner.stats.tourStop+1+'/150':a.river?'Reach':kinds[a.kind]||'View')+'  ·  '+distance(dist)
     }
   }
   if(g.garage||g.photo||g.radial||g.director?.active||!can){hint.hidden=true;g.nearPlace=null;near=null;return}
   if(landing&&(!g.walking||hypot(g.x-landing.roof.x,g.z-landing.roof.z)>120))landing=null
   const lift=landing&&hypot(g.x-landing.roof.x,g.z-landing.roof.z,g.character.floorY-landing.roof.floor)<3
   const a=lift?landing.door:registry.closest()
   const at=!!a
   g.nearPlace=at?a:null
   if(!at){
     near=null
     local=g.walking&&!touring?nearResident(g):-1
     if(g.walking&&g.time<speaking){show(line,true);lastActor=-1}
     else if(local>=0){
       if(local!==lastActor||hint.hidden)show('Y   /   Ask '+names[local%16]+' for a local tip',false)
       lastActor=local
     }else{hint.hidden=true;lastActor=-1}
     return
   }
   local=lastActor=-1
   if(near===a&&g.walking===nearFoot&&!hint.hidden)return
   near=a;nearFoot=g.walking
   show(lift?'Y   /   Lift to '+a.name:!g.walking?'F   /   Get out   ·   '+a.name:'Y   /   Enter '+a.name,false)
 }
 let nearFoot=false,local=-1,speaking=-1,line='',lastActor=-1
 function guidance(){
   const shared=g.indoorSync,n=shared?.activePeers
   const message=shared?.notice||(n?n+' convoy '+(n===1?'guest':'guests')+' here':'')
   company.hidden=!message
   if(message&&company.textContent!==message)company.textContent=message
   const s=inside.serviceNear()
   const link=connector()
   g.indoorPrompt=!!(s||inside.byDoor||link||inside.nearestPerson())
   if(inside.byDoor)show('Y   /   Return to the street',false)
   else if(link)show(link==='lift'?'Y   /   Call lift':'Y   /   Stairs to '+layout.floors[link],false)
   else if(statusTime>0)show(label,true)
   else if(s)show(s===3&&!g.room.kind?'Y   /   Have breakfast':'Y   /   '+services[s],false)
   else if(inside.nearestPerson())show('Y   /   Talk to '+nameOf(inside.nearestPerson()),false)
   else if(inside.inWing)show(wingName(g.room)+'   /   Approach the back counter',true)
   else show((g.room.kind?'Counter ahead':'Wardrobe ahead')+'   /   '+wingName(g.room)+' behind you',true)
 }
 function look(x,y){if(g.wheelTrip)turnHead(g.wheelTrip,x,y);else inside.look(x,y)}
 function cycleView(){
   if(g.wheelTrip){g.wheelTrip.view=(g.wheelTrip.view+1)%3;g.wheelTrip.pitch=g.wheelTrip.yaw=0;return ['Cabin','Bay view','Wheel'][g.wheelTrip.view]}
   const p=g.character
   p.pov=((p.pov|0)+1)%4
   return (scene?['Third person','Right shoulder','Wide exploration','First person']:['Room view','Close follow','Floor plan','Heading up'])[p.pov]
 }
 function indoor(renderer,w,h,q){inside.draw(renderer,w,h,q);guidance()}
 function planar(c,w,h,q){if(g.wheelTrip){wheelPlan(c,g,w,h);return}inside.plan(c,w,h,q);guidance()}
 function step(dt,keys){
   if(g.garage){if(g.indoorSync&&!g.wheelTrip)inside.sharedStep(dt);return}
   if(g.wheelTrip){
     g.time+=dt
     if((g.time-g.wheelTrip.start)*wheelSpeed>=2*Math.PI)endRide()
     return
   }
   statusTime-=dt;if(inside.step(dt,keys))leave()
 }
 let gpsPin=null,gpsX=0,gpsZ=0,gpsRoute,gpsEndX=0,gpsEndZ=0
 const dotPos={},origin={},end={}
 function map(c,scale,range){
  const job=g.coop?.active,showPin=g.pin&&g.mode==='Cruise'&&!g.activity?.active
  radar(c,scale,range,null)
  const x=round(g.x/132),z=Math.floor(g.z/132)
  for(let i=x-2;i<=x+2;i++)for(let j=z-2;j<=z+2;j++){
    if(i< -50||i>=50||j< -50||j>=50)continue
    const a=addresses[addressId(i,j)]
    if(!a)continue
    locate(a.x,a.z,dotPos)
    c.fillStyle=hues[a.kind];c.fillRect(dotPos.x-3/scale,dotPos.z-3/scale,6/scale,6/scale)
  }
  if(g.mode==='Cruise'&&!g.activity?.active&&!g.coop?.active){
    for(const p of g.cityPlaces){
      if(p.original||abs(p.x-g.x)>range||abs(p.z-g.z)>range)continue
      c.fillStyle=hues[p.kind]
      const t=(g.walking?2.1:1.35)/scale
      locate(p.x,p.z,dotPos)
      c.fillRect(dotPos.x-t,dotPos.z-t,t*2,t*2)
    }
  }
  if(!job&&!showPin||job&&g.coop.stage===6)return
  const pin=job?g.coop:g.pin,tx=job?pin.goalX:pin.x,tz=job?pin.goalZ:pin.z
  if(!Number.isFinite(tx)||!Number.isFinite(tz))return
  // The same route renderer serves both sides of the river. Keep a cached
  // projected polyline until the driver moves or the destination changes.
  if(pin!==gpsPin||tx!==gpsEndX||tz!==gpsEndZ||hypot(g.x-gpsX,g.z-gpsZ)>10){
    gpsPin=pin;gpsX=g.x;gpsZ=g.z;gpsEndX=tx;gpsEndZ=tz
    const to=job?{x:tx,z:tz}:pin
    gpsRoute=projectRoute(riverRoute(g,to)||fastest({x:g.x,z:g.z,y:g.walking?g.character.floorY:g.vehicleY},to))
  }
  locate(g.x,g.z,origin);locate(tx,tz,end)
  const color=job?'#ffd059':'#62faf5',limit=range*1.65
  c.lineWidth=3.4/scale;c.strokeStyle=c.fillStyle=color;c.beginPath()
  c.moveTo(origin.x,origin.z)
  let turn=null
  for(const p of gpsRoute.points){
    c.lineTo(p.x,p.z)
    const r2=(p.x-origin.x)**2+(p.z-origin.z)**2
    if(!turn&&r2>38*38)turn=p
    if(r2>limit*limit)break
  }
  c.stroke()
  const dx=end.x-origin.x,dz=end.z-origin.z,d=hypot(dx,dz)
  if(d>38&&turn&&(job||g.x>=6600||tx>=6600)){
    c.save();c.translate(origin.x,origin.z);c.rotate(Math.atan2(turn.x-origin.x,origin.z-turn.z));c.scale(1/scale,1/scale)
    c.beginPath();c.moveTo(-6,-20);c.lineTo(0,-27);c.lineTo(6,-20);c.lineWidth=4;c.stroke();c.restore()
  }
  const f=min(1,.91*range/max(1,d))
  c.beginPath();c.arc(origin.x+dx*f,origin.z+dz*f,5/scale,0,Math.PI*2);c.fill()
 }
 function dispose(){
  desk.dispose();document.body.classList.remove('indoors');dlg.remove();hint.remove();exit.remove();shade.remove();company.remove();inside.dispose()
 }
 function offroad(dunes){
   if(g.mode!=='Cruise'||g.room||g.walking||g.garage||g.photo||g.radial||g.director?.active||g.netMenu||g.activity?.panel?.open)return
   const p=overlooks[dunes?7:6]
   if(!relocate(g,p.x,p.z,p.a))return
   touring=false;pin(null);g.sight=null
   g.alert=p.name.toUpperCase()+'   /   FREE ROAM';g.alertTime=3
 }
 return {lift,route,arrive,prepare:registry.prepare,guide:desk.directory,interact:()=>g.wheelTrip?endRide():desk.interact(),look,offroad,open,update,use,leave,cycleView,indoor,planar,step,map,dispose}
}

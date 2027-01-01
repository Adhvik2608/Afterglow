import {crosshair,reticleSetting} from './crosshair.js'
import {CpuMonitor} from './graph.js'
import {createDirector} from './director.js'
import {startRush,completeRush,resultCard} from './rush.js'
import {Reel} from './rush-reel.js'
import {mountThumb} from './thumb.js'
import {setupWeekend,requestStop,weekendText} from './race-weekend.js'
import {attachWallet,rewardRP} from './save.js'
import {syncPanel} from './cloud.js'
import {shiftRace,dash} from './dynamics.js'
import {FIXED_DT,MAX_STEPS,frameDelta,profileNames} from './budgets.js'
import {instrument,memoryLine} from './telemetry.js'
import {outline} from './gallery.js'
import {createRoam} from './roam.js'
import {connectRace,callSign} from './live-race.js'
import {active,coastGrid} from './track.js'
import {cards,venue,localStage,conditionName,privacy} from './gallery.js'
import {renderer3D} from './render.js'
import {record} from './legend.js'
import {rushTrace,packLine,unpackLine} from './rush-line.js'
import {Trace,decode,prefix,raceId} from './challenge.js'
import {initRace,advance,stages,clamp,L,wrap,levels,description,tier,colors} from './track.js'
import {drawRival,hud,flat,timecode,finalShot,section} from './overlay.js'
import {createAudio} from './sound.js'
import {selectRoute,bend,tourInput,tourControls} from './track.js'
import {Quality,TourReport} from './quality.js'
import {validateOptions} from './settings-schema.js'
import {pauseMenu} from './pause-menu.js'
import {autoSave,commit} from './save.js'
import {RaceInput} from './controls.js'
const $=id=>document.getElementById(id),web=$('web'),canvas=$('surface'),fx=$('fx'),ctx=canvas.getContext('2d'),effects=fx.getContext('2d')
let store={}
try{store=JSON.parse(localStorage.getItem('vesper.afterglow.racing.v2')||'{}')||{}}catch{}
const cpu=new CpuMonitor()
const settings=validateOptions(store.settings)
// Older saves wrote Drag even when the player had never selected it.
if(!(settings.lookRevision>=2)){settings.hoverLook=true;settings.lookRevision=2}
if(!reticleSetting[2].includes(settings.crosshair))settings.crosshair='simple'
const sight=crosshair(settings)
autoSave(settings.autosave)
settings.display='window'
function persist(){
 store.settings=settings
 try{localStorage.setItem('vesper.afterglow.racing.v2',JSON.stringify(store))}catch{if(!store.warned){store.warned=true;toast('Browser storage unavailable. Progress lasts for this session.')}}
}
function bank(){return store.cash||0}
function earn(n){store.cash=Math.max(0,Math.round(bank()+n));if(n>0)rewardRP(n);persist()}
attachWallet(bank,earn)
let startSlot=8
const cash=n=>'$'+n.toLocaleString('en-US')
let noticeTimer
function toast(message){
 $('notice').textContent=message;$('notice').classList.add('visible')
 clearTimeout(noticeTimer);noticeTimer=setTimeout(()=>$('notice').classList.remove('visible'),2100)
}
const sounds=createAudio(settings,toast),sound=sounds.sfx
document.addEventListener('pointerdown',()=>sounds.setup(),{once:true})
const icons={
 live:'<circle cx="9" cy="7" r="3"/><path d="M2 20v-3a7 6 0 0 1 14 0v3M16 4a3 3 0 0 1 0 6m2 3q4 1 4 7"/>',
 right:'<path d="m9 5 7 7-7 7"/>',left:'<path d="m15 5-7 7 7 7"/>',
 full:'<path d="M3 9V3h6m6 0h6v6m0 6v6h-6M9 21H3v-6"/>',
 mute:'<path d="M3 9h4l5-4v14l-5-4H3zM17 10l5 5m0-5-5 5"/>',
 sound:'<path d="M2 9h4l6-5v16l-6-5H2zM16 8q4 4 0 8m3-11q7 7 0 14"/>',
 settings:'<path d="M10 2h4l.6 2.4 2.1.9 2.2-1.1 2.6 3-1.2 2 1 2.1 1.2.5-.4 3.6-2.4.4-1.2 2.1.6 2-3.2 1.8-2-1.6h-3l-1.7 1.6-3.4-1.8.6-2.4-1.3-1.8-2.4-.2L2 12l2-1.4.7-2.1-1-2.1 3.1-2.3 2.4 1z"/><circle cx="12" cy="12" r="3.7"/>',
 close:'<path d="m5 5 14 14m0-14L5 19"/>',pause:'<path stroke-width="4" stroke-linecap="butt" d="M8 4v16m8-16v16"/>',
 flag:'<g transform="skewX(-8)"><path d="M5 22V3h18v12H5" stroke-width="1.7"/><path d="M5 3h6v4H5zM17 3h6v4h-6zM11 7h6v4h-6zM5 11h6v4H5zM17 11h6v4h-6z" fill="currentColor" stroke="none"/></g>',
 layers:'<path d="M2 7 12 2l10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5"/>',
 city:'<path d="M2 21h20M4 21V9h6v12M10 9V4l7-2v19m0-10h4v10M7 12v1m0 3v1m6-10v1m0 3v1m0 3v1"/>'
}
const icon=name=>'<svg aria-hidden="true" viewBox="0 0 24 24">'+icons[name]+'</svg>'
let game='home',screen='',view=settings.camera,three=null,selected=0,last=0,worldTime=0,ratio=1,W=1,H=1
let stage=clamp(store.stage||1,1,20),dirty=true,touch=matchMedia('(pointer:coarse)').matches
let q,report=null,g,acc=0,lastPaint=-1,deadline=0,statsLast=-1,wasFlat=false,flatMode=0,ready=false,dropAfter=0
import {setClimate} from './climate.js'
import {relocate} from './sandbox.js'
import {riverStops,inRiver} from './river-plan.js'
const keys=new RaceInput(),bot=tourControls(),options=['rush','race','heist','multi','evolve','aurora']
const meter=$('meterBox'),panelEl=$('panel'),levelButtons=[...document.querySelectorAll('[data-level]')]
let gpu=null,preview=false,prepared='',preparing=false,compileJob=0
function status(message=''){
 const el=$('rendererStatus')
 el.hidden=!message;el.textContent=message
}
function routeUI(){
 const t=venue(selectedRoute)
 $('routeBadge').innerHTML='<div><b>'+t.name+'</b><small>'+((t.L||t.length)/1000).toFixed(2)+' km · 3 laps</small></div>'+outline(t.points)
}
const meterIcon='<svg viewBox="0 0 24 24"><path d="M3 18a10 10 0 1 1 18 0M12 15l5-7M6 14H4m15 0h2"/><circle cx="12" cy="15" r="2"/></svg>'
function button(id,cb,html){
 if(html!==undefined)$(id).innerHTML=html
 $(id).onclick=()=>{sounds.setup();sound('click');cb()}
}
function select(n){selected=wrap(n,options.length);options.forEach((key,i)=>$(key).classList.toggle('selected',selected===i))}
options.forEach((key,i)=>{
 if(key==='rush'){
   button(key,()=>runRush(),'<svg viewBox="0 0 24 24" fill="currentColor"><path d="M13 1 3 14h7l-1 9 12-14h-8l3-8Z"/></svg>Neon Rush<span class="tail"><small>1 lap sprint</small></span>')
   $(key).addEventListener('pointerenter',()=>{if(!screen)select(0)})
   $(key).addEventListener('focus',()=>select(0))
   return
 }
 const label=['Race','Free roam','Multiplayer','Evolution','Aurora Reach'][i-1]
 button(key,()=>i===5?reach(true,true):i===2?cityPlay():i===3?panel('multiplayer'):garage(['solo','','multi','evolution'][i-1]),icon(['flag','city','live','layers','city'][i-1])+label+'<span class="tail"><small>'+['9 circuits','25 districts','Co-op + GP','20 stages','25 districts'][i-1]+'</small>'+icon('right')+'</span>')
 $(key).addEventListener('pointerenter',()=>{if(!screen)select(i)})
 $(key).addEventListener('focus',()=>select(i))
})
const benchmark=decode(record)
function difficulty(d){
 d=tier(d)
 $('levelNote').textContent=description[d]
 $('levelNote').hidden=d==='legend'
 $('legendDuel').hidden=d!=='legend'
 $('legendDuel').textContent='Shore Drive challenge  ·  Beat '+timecode(benchmark.total)
 let ix=levels.indexOf(d)
 document.querySelectorAll('.skillBar i').forEach((bar,i)=>bar.classList.toggle('lit',i<=ix))
 settings.difficulty=d
 for(let b of levelButtons)b.setAttribute('aria-pressed',String(b.dataset.level===d))
}
for(let b of levelButtons)b.title=description[b.dataset.level]
for(let b of levelButtons)b.onclick=()=>{sounds.setup();sound('click');difficulty(b.dataset.level);persist();b.blur()}
difficulty(settings.difficulty)
function stageUI(){
 $('stageName').textContent='P'+stage+(stage<=1?'':('  '+stages[stage]))
 $('meter').innerHTML=Array.from({length:20},(_,i)=>'<i class="'+(i<=20-stage?'on':'')+'"></i>').join('')
}
function resetState(city,evo,p,auto,route='vesper',level=settings.difficulty){
 selectRoute(city,route)
 g=initRace(evo,city?1:p,level,city)
 g.auto=auto;g.stable=settings.stable;g.gear=0;g.rpm=0;g.steering=0
 g.tour=auto;g.custom=false
 keys.clear();keys.configure(settings);bot.clear()
 acc=0;deadline=0;lastPaint=-1;statsLast=-1000
 previousGame=null;q.stage(g.p);q.reset();cpu.clear()
 dirty=true
}
function changeStage(n){
 stage=wrap(n-1,20)+1;store.stage=stage;persist();stageUI()
 if(game==='home'){preview=true;$('home').classList.add('preview');if(selectedRoute==='city'){selectedRoute='vesper';routeUI()}resetState(false,false,stage,false,selectedRoute);select(0);document.activeElement?.blur()}
 else if(!g.evo&&!g.city){g.p=stage;g.custom=true;g.ghost=null;g.trace=null;g.invited=false;q.stage(g.p);toast('P'+stage+(stage===1?'':'  /  '+stages[stage]))}
 dirty=true
}
function mute(){
 settings.mute=!settings.mute
 $('mute').innerHTML=icon(settings.mute?'mute':'sound')
 $('mute').setAttribute('aria-pressed',String(settings.mute))
 persist();toast(settings.mute?'Sound off':'Sound on')
}
async function full(){
 if(settings.pacing==='ls'&&settings.windowMode==='window'&&!document.fullscreenElement){toast('Lossless Scaling uses the browser window.');return}
 try{if(document.fullscreenElement)await document.exitFullscreen();else if(document.documentElement.requestFullscreen)await document.documentElement.requestFullscreen();else document.documentElement.webkitRequestFullscreen()}catch{toast('Use your browser’s full-screen control')}
}
button('mute',mute,icon(settings.mute?'mute':'sound'));button('settings',()=>panel('settings'),icon('settings'));button('full',full,icon('full'))
button('profile',()=>panel('settings'));button('prev',()=>changeStage(stage+1),icon('left'));button('next',()=>changeStage(stage-1),icon('right'))
button('stage',()=>panel('stages'));button('pauseBtn',pause,icon('pause'));button('help',()=>panel('help'))
button('cover',home);button('tour',()=>panel('tour'));button('collection',()=>cityPlay('garage'));button('routeBadge',()=>garage('solo'))
stageUI()
function graphicsArea(){
 const ar=settings.aspect==='auto'?W/H:settings.aspect.split(':').reduce((a,b)=>a/b)
 const h=Math.round(Math.min(H,W/ar)),w=Math.round(h*ar)
 for(const c of [web,canvas]){
   c.style.width=w+'px';c.style.height=h+'px';c.style.margin='auto'
   c.style.filter=settings.brightness===100?'none':'brightness('+settings.brightness+'%)'
 }
 return [w,h]
}
function layout(){
 W=innerWidth;H=innerHeight
 ratio=Math.min(devicePixelRatio||1,2,3840/W,2160/H)
 if(q.phone||q.limited)ratio=Math.min(ratio,1.5,2048/W,1280/H)
 if(q.profile==='eco')ratio=Math.min(1,ratio)
 flatMode=0
 fx.width=Math.round(W*ratio);fx.height=Math.round(H*ratio)
 document.documentElement.style.setProperty('--scale',settings.scale)
 $('profile').innerHTML=meterIcon+profileNames[q.profile]
 three?.resize(...graphicsArea(),q);dirty=true
}
function clear(c){c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,c.canvas.width,c.canvas.height);c.setTransform(ratio,0,0,ratio,0,0)}
function hidePanel(){
 desk.close()
 document.body.classList.toggle('noDriveHUD',!!roam&&!settings.hud)
 screen='';$('veil').hidden=true;panelEl.innerHTML='';keys.clear()
 $('touch').hidden=!touch||game==='home'
 dirty=true;last=performance.now();deadline=0;lastPaint=-1
}
let live=null,roam=null,generation=0,joining='',selectedRoute=venue(store.route).id,chosen=selectedRoute,chosenStage=stage,sessionMode='solo'
let previousGame=null
const positions=new Float64Array(8*3),restore=new Float64Array(8*3)
function garage(mode){
 sessionMode=mode;chosen=mode==='evolution'&&selectedRoute==='city'?'vesper':selectedRoute;chosenStage=stage
 panel('garage')
}
function courseSettings(){
 const t=venue(chosen)
 let pick=$('courseStage')
 if(!pick)return
 pick.disabled=t.id==='city'
 pick.value=t.id==='city'?1:chosenStage
 $('localStage').disabled=pick.disabled
 $('localStage').textContent='Use '+conditionName(t)+'  ·  P'+localStage[t.preset]
}
function remember(){
 selectedRoute=chosen;store.route=chosen
 if(sessionMode!=='evolution'&&chosen!=='city'){store.stage=stage=chosenStage;stageUI()}
 persist()
}
function abandon(){
 generation++
 if(live){live.close();live=null}
 if(roam){roam.g.director?.dispose();roam.dispose();roam=null}
 joining=''
 if(location.hash.startsWith('#join='))try{history.replaceState(null,'',location.pathname+location.search)}catch{}
}
function cityPlay(mode='cruise'){
 if(!ready)return
 if(roam){roam.g.director?.dispose();roam.dispose();roam=null}
 previousGame=null;releaseCircuit();q.stage(1);q.reset();q.instances=0;cpu.clear()
 selectRoute(true)
 game='roam';try{roam=createRoam(three?.renderer,q,settings.difficulty,settings,mode,keys.mouse);g=roam.g;g.preferences=settings;g.bindings={};roam.syncControls();if(store.settings?.population!==undefined)g.density=settings.population;else settings.population=g.density;g.persistPhone=persist;g.phoneSettings=()=>panel('settings');g.director=createDirector(g,toast);g.profile=q.profile;g.qualityLevel=q.level}catch(error){fallback(error);return}
 keys.clear();keys.configure(settings)
 report=null;view=0;dirty=true;acc=0;statsLast=-1000
 hidePanel();$('home').hidden=true;$('hud').hidden=false
 $('notice').classList.remove('visible');makeTouch();sound('enter');clear(effects)
}
function reach(launch=false,afterHours=false){
 if(launch)cityPlay()
 if(!roam||g.room||g.radial||g.photo||g.garage||document.querySelector('dialog[open]'))return
 const p=riverStops[0]
 if(!relocate(g,p.x,p.z,p.a,false,true))return
 if(launch&&afterHours){
   g.clock='Night';setClimate(g,'Clear',20.25,true,36)
   g.climate.visual=20.25;g.cloud=.09;g.mist=.018;g.sunset=g.day=g.rain=0;g.wetness=1
 }else if(launch){g.clock='Sunset';g.sunset=1;g.rain=g.day=g.wetness=0;setClimate(g,'Clear',6.52,true)}
 g.sight=null;g.pin=null;g.pinLabel=''
 if(launch||!g.shared&&g.clock==='Cycle')g.regionalWeather=true
 toast('Aurora Reach   /   J for night runs   ·   T for map')
}
async function connect(code,duel=false){
 const token=++generation
 panel('connecting')
 let connection
 try{
   const config=duel?{city:false,route:'vesper',stage:1,difficulty:'racer',duel:true}:{city:chosen==='city',route:chosen,stage:chosen==='city'?1:chosenStage,difficulty:settings.difficulty}
   connection=await connectRace(code,config,mode=>{
     if(token!==generation)return
     if(mode==='left'||mode==='expired'){
       if(screen==='liveResult')return
       if(game==='race'&&g.live&&g.time>0){
         if(!live?.peerDone)toast('Friend disconnected. Finish against the field.')
         if(!live?.host)for(let i=2;i<8;i++)g.grid[i].remote=false
         if(!g.grid[1].done){g.grid[1].s=-L*10;g.grid[1].v=0;g.grid[1].x=-15}
       }else panel('left')
     }else if(mode==='reconnecting')toast('Reconnecting…')
   })
   if(token!==generation){connection.close();return}
   live=connection;panel('lobby');lobbyState()
 }catch(err){
   if(token!==generation)return
   panel('failed');$('problem').textContent=err.message
 }
}
function lobbyState(){
 if(!live||screen!=='lobby')return
 const waiting=live.waiting||live.age>3200
 const state=waiting?'Waiting for friend…':live.peerReady?'Friend ready':'Friend connected'
 const status=$('status')
 if(status.textContent!==state)status.textContent=state
 $('readyRace').disabled=waiting
}
function goLive(){
 if(!live||live.waiting||live.ended||live.ready)return
 const c=live.wire.config
 live.name=callSign($('raceName')?.value)
 if(live.name!==store.raceName){store.raceName=live.name;persist()}
 launch(c.city?0:1,false,null,c)
}
async function copyRace(){
 const input=$('invite')
 try{await navigator.clipboard.writeText(input.value);if(input.isConnected)$('copyInvite').textContent='Invite copied'}
 catch{if(input.isConnected){input.focus();input.select();$('copyInvite').textContent='Copy the selected link'}}
}
function finishStatus(){
 if(g.rush){
   const w=live.wire,ok=!!(w.confirmed&&w.peerFinish)
   const a=w.score??g.rush.score,b=w.peerScore??g.rush.other??0
   $('theirName').textContent=g.grid[1].driver==='FRIEND'?'Rival':g.grid[1].driver
   $('yourScore').textContent=a+' pts'
   $('theirScore').textContent=b+' pts'
   const margin=a-b||w.peerFinish-w.confirmed
   $('verdict').textContent=ok?(margin===0?'Dead heat':margin>0?'You won':'Rival won'):live.ended?'Room closed':'At the flag'
   $('resultNote').textContent=ok?(a===b?'Tiebreak on time':Math.abs(a-b)+' point gap')+'  ·  '+timecode(w.confirmed/1000)+' vs '+timecode(w.peerFinish/1000):live.ended?'The race ended before both scores were confirmed.':w.confirmed?'Waiting for your rival. Keep the game open.':'Checking your lap with race control…'
   return
 }
 const me=g.grid[0],peer=g.grid[1]
 let pos=1
 for(let i=1;i<8;i++)if(g.grid[i].done&&g.grid[i].finish<me.finish)pos++
 $('resultPlace').textContent=pos+' / 8'
 $('resultPeer').textContent=peer.done?timecode(peer.finish):live.ended?'Disconnected':'Still racing'
 $('verdict').textContent=peer.done?me.finish===peer.finish?'Dead heat':me.finish<peer.finish?'You beat your friend':'Your friend won':live.ended?'Race complete':'At the flag'
 $('resultNote').textContent=peer.done?'Head-to-head gap   ·   '+Math.abs(peer.finish-me.finish).toFixed(3)+' s':live.ended?'The room has closed.':'Keep this tab active to let your friend finish.'
 if(!live.ended&&!live.wire.confirmed)$('resultNote').textContent='Confirming finish with race control…'
}
function lobbyPanel(type){
 let title='',tag='Multiplayer   /   2 drivers + 6 rivals',h=''
 if(type==='garage'){
   const multi=sessionMode==='multi',evo=sessionMode==='evolution'
   title='Choose circuit';tag=(multi?'Live multiplayer':evo?'Evolution':'Circuit racing')+'   /   3 laps   /   '+settings.difficulty
   h=cards(chosen,evo)
   if(!evo)h+='<div class="setting"><label for="courseStage">Visual stage</label><select id="courseStage">'+Array.from({length:20},(_,j)=>'<option value="'+(j+1)+'">P'+(j+1)+' · '+stages[j+1]+'</option>').join('')+'</select><button id="localStage" data-act="preset"></button></div>'
   h+='<p class="galleryFoot">International layouts are game adaptations with shortened straights, softened bends and scaled elevation. '+(multi?'Two drivers, six rivals. '+privacy:evo?'P20 through P1. Shore Drive is a P1 street race.':'Draft in a speed zone to open DRS. Shore Drive runs at P1.')+'</p>'+actions([[multi?'Create invite':evo?'Start evolution':'Start race','begin']])
   if(!multi&&!evo)h+='<button class="sub" data-act="qualify">Qualify first · 1 lap</button>'
 }else if(type==='join'){
   title='Race a friend'
   h='<p>Take the second seat with six computer rivals. Both drivers start together after selecting Ready. '+privacy+'</p>'+actions([['Join race','joinRace'],['Main menu','home']])
 }else if(type==='connecting'){
   title='Connecting…';h=actions([['Cancel','home']])
 }else if(type==='failed'||type==='left'){
   title=type==='left'?'Room closed':'Connection failed'
   h='<p id="problem">Ask your friend for a fresh invite or start a new room.</p>'+actions([['Main menu','home']])
 }else if(type==='lobby'){
   const c=live.wire.config
   title=c.duel?'Neon Rush Duel':venue(c.route).name
   h='<div class="resultLine">'+(c.duel?'1 lap · High score wins':'3 laps')+' &nbsp; / &nbsp; P'+c.stage+'<strong>'+c.difficulty.toUpperCase()+'</strong></div><p id="status" role="status"></p>'
   if(live.host)h+='<input id="invite" readonly aria-label="Race invite URL"><button class="sub" data-act="copyInvite" id="copyInvite">Copy invite</button>'
   h+='<label class="raceTag">Driver name shared with your rival<input id="raceName" maxlength="14" autocomplete="off" placeholder="Optional"></label>'
   h+='<p class="controlsNote">Select Ready on both devices and keep the game open. Your friend drives the teal car. You can slipstream each other without contact.</p><button class="primary" disabled id="readyRace" data-act="readyRace">Ready</button>'
 }else if(type==='leaving'){
   title='Leave race?';h='<p>Live races keep running while this menu is open. Leaving disconnects you from the room.</p>'+actions([['Resume','resume'],['Leave race','home']])
 }else if(type==='liveResult'&&g.rush){
   title='<span id="verdict">At the flag</span>';tag='Neon Rush  /  Live duel'
   h='<div class="resultLine">You<strong id="yourScore"></strong></div><div class="resultLine"><span id="theirName">Rival</span><strong id="theirScore"></strong></div><p>'+g.rush.hits+' gates   ·   '+g.rush.perfect+' perfect   ·   '+g.rush.medal+'</p><p class="controlsNote" id="resultNote"></p>'+actions([['Main menu','home']])
 }else if(type==='liveResult'){
   title='<span id="verdict">Finish</span>';tag=active.name+'   /   Live results'
   h='<div class="resultLine">Position<strong id="resultPlace"></strong></div><div class="resultLine">You<strong>'+timecode(g.grid[0].finish)+'</strong></div><div class="resultLine">Friend<strong id="resultPeer"></strong></div><p class="controlsNote" id="resultNote"></p>'+actions([['Main menu','home']])
 }
 return {title,tag,h}
}

let invited=null
button('legendDuel',()=>{invited=benchmark;panel('duel')})
function clearChallenge(){
 invited=null
 if(location.hash.startsWith(prefix)||location.hash==='#legend')try{history.replaceState(null,'',location.pathname+location.search)}catch{}
}
function readChallenge(){
 if(live||screen==='connecting')return
 if(/^#join=[a-f0-9]{32}$/i.test(location.hash)){joining=location.hash.slice(6);panel('join');return}
 if(location.hash==='#legend')invited=benchmark
 else if(location.hash.startsWith(prefix))invited=decode(location.hash.slice(prefix.length))
 else return
 if(invited){difficulty(invited.difficulty);panel('duel')}
 else {clearChallenge();toast('Challenge link incomplete. Please copy the full link.')}
}
function releaseCircuit(){
 ++compileJob;prepared='';preparing=false
 three?.unload()
 if(three)status()
}
function home(){
 if(targetScore||location.hash.startsWith('#line=')){
   targetScore=0
   const url=new URL(location.href)
   if(url.searchParams.get('drive')==='rush'){
     url.searchParams.delete('drive');url.searchParams.delete('target');url.hash=''
     try{history.replaceState(null,'',url.href)}catch{}
   }
 }
 abandon();clearChallenge();releaseCircuit();sounds.update(null,true)
 preview=false;$('home').classList.remove('preview');routeUI();web.hidden=canvas.hidden=meter.hidden=true
 game='home';report=null;resetState(true,false,1,false)
 hidePanel();$('home').hidden=false;$('hud').hidden=true
 $('notice').classList.remove('visible');stageUI();clear(effects);select(0)
}
function launch(i,auto=false,challenge=null,online=null,qualifying=false,slot=8){
 if(!ready)return
 game='race';selected=i;report=auto?new TourReport():null
 const route=online?.route||challenge?.route||(auto?'vesper':selectedRoute)
 resetState(i===0,i===2,online?.stage||challenge?.stage||stage,auto,route,online?.difficulty||settings.difficulty)
 startSlot=slot;setupWeekend(g,qualifying,slot)
 if(online){
  live.prepare(g,true)
 }
 if(!auto&&!online&&!qualifying&&slot===8){
  g.trace=new Trace(i,g.p,g.difficulty,g.route)
  g.invited=!!challenge
  g.ghost=challenge||(settings.bestGhost?decode(store['trace-'+raceId(g)]):null)
  if(g.ghost)g.ghost.sample(g)
 }
 if(qualifying||slot!==8)g.custom=true
 view=auto||g.rush?0:settings.camera
 hidePanel();$('home').hidden=true;$('hud').hidden=false
 $('notice').classList.remove('visible');makeTouch();sound('enter');clear(effects)
}
let targetScore=0
function runRush(){
 if(!ready)return
 game='race';report=null;selected=1
 resetState(false,false,1,false,'vesper','racer')
 setupWeekend(g,false);g.rush=startRush(store.rushBest,targetScore);g.reel=new Reel()
 g.trace=rushTrace()
 g.ghost=unpackLine(targetScore&&location.hash.startsWith('#line=')?location.hash.slice(6):settings.bestGhost?store.rushBest?.line:null)
 g.ghost?.sample(g)
 g.custom=true;view=0
 hidePanel();$('home').hidden=true;$('hud').hidden=false
 $('notice').classList.remove('visible');makeTouch();sound('enter');clear(effects)
}
async function shareRush(btn){
 const url=new URL(location.protocol==='file:'?'https://adhvik2608.github.io/Afterglow/':location.origin+location.pathname)
 url.searchParams.set('drive','rush');url.searchParams.set('target',g.rush.score)
 if(g.rush.line)url.hash='line='+g.rush.line
 try{
   if(navigator.share&&touch)await navigator.share({title:'Neon Rush',text:'Beat my '+g.rush.score+' points in Afterglow',url:url.href})
   else{await navigator.clipboard.writeText(url.href);btn.textContent='Challenge copied'}
 }catch(e){
   if(e.name==='AbortError'||!btn.isConnected)return
   const input=$('rushLink')||document.createElement('input')
   input.id='rushLink';input.readOnly=true;input.value=url.href;btn.after(input);input.focus();input.select()
 }
}
function pause(){if(game!=='home'&&!screen)panel(g.live?'leaving':g.finished?'finish':'pause')}
window.addEventListener('pointerdown',e=>{if(!screen&&game==='race'&&g.finished){panel('finish');e.preventDefault()}})
function roll(dt){
 g.finishTime+=dt
 if(g.finishTime>=6){panel('finish');return}
 const by=Math.max(31,g.v)*.205*dt
 for(let i=0;i<8;i++){
  const c=g.grid[i];c.s+=i?Math.max(24,c.v)*.205*dt:by;c.turn=0;c.brake=1
 }
 g.s=g.grid[0].s
}
const desk=pauseMenu(panelEl,settings,{
 quality:()=>q,persist,save:()=>commit(true),tick(){sounds.setup();sound('click')},
 context:()=>({roam:!!roam,resume:game!=='home',place:roam&&inRiver(g.x,g.z)?'Aurora Reach':'Vesper Bay',
   driver:roam?g.drivers[g.driver].name:'Vesper Bay GP',status:roam?g.vehicle.name+'  /  '+cash(bank()):cash(bank()),
   activity:g.activity?.active?g.activity.event.name+' · '+g.activity.event.tip:''}),
 back:closePanel,run(act){panelAction({dataset:{act}})},
 draw(){if(game!=='home'){paint(performance.now(),false);meter.hidden=true}},
 apply(changed){
   const has=k=>changed.includes(k)
   autoSave(settings.autosave)
   if(has('autosave')&&settings.autosave)commit(true)
   if(has('pacing')&&settings.pacing==='ls'){settings.syncCap=false;settings.stats=true}
   if(has('mouseSteering')||has('mouseSteerGain'))keys.mouse.reset()
   if(has('station'))sounds.next(false,settings.station)
   if(has('mute')){$('mute').innerHTML=icon(settings.mute?'mute':'sound');$('mute').setAttribute('aria-pressed',String(settings.mute))}
   sounds.mix();keys.configure(settings);g.stable=settings.stable
   if(roam){
     if(has('population'))g.density=settings.population
     if(!settings.voice||has('ptt')||settings.mute)g.voiceRoom?.stop()
     g.preferences=settings;roam.syncControls()
   }
   if(has('touchLayout')||has('touchSide')){makeTouch();$('touch').hidden=true}
   if(changed.some(k=>['quality','resolution','pacing','cap','adaptive','bloom','grade','volumetric','shader','post','shadows','reflections','distanceScale','extension','aa','outputSize','sharpen'].includes(k))){
     q.configure(settings);q.stage(g.p)
   }
   document.body.classList.toggle('noDriveHUD',!!roam&&!settings.hud)
   layout()
   if(game!=='home'){paint(performance.now(),false);meter.hidden=true}
   if(has('display')){
     if(settings.display==='fullscreen'&&!document.fullscreenElement)
       return document.documentElement.requestFullscreen?.()||Promise.reject(new Error('No fullscreen API'))
     if(settings.display!=='fullscreen'&&document.fullscreenElement)return document.exitFullscreen()
   }
 }
})
// Normalize physical inputs once, before the garage, phone and walk listeners.
// Menu navigation always uses physical keys and stays usable after a remap.
const mappedEvents=new WeakSet()
function sendBound(e,code,down){
 e.preventDefault();e.stopImmediatePropagation()
 const evt=new KeyboardEvent(down?'keydown':'keyup',{code,key:code,bubbles:true,cancelable:true,shiftKey:e.shiftKey,repeat:e.repeat})
 mappedEvents.add(evt);window.dispatchEvent(evt)
}
function controlKey(e){
 if(e.metaKey||e.ctrlKey||e.altKey||mappedEvents.has(e))return
 const down=e.type==='keydown'
 if(desk.active){
   e.preventDefault();e.stopImmediatePropagation()
   if(down&&(!e.repeat||/^(Arrow|Key[WASD])/.test(e.code)))desk.input(e.code)
   return
 }
 if(screen||game==='home'||e.target?.matches?.('input,select,textarea')||document.querySelector('dialog[open]'))return
 const code=settings.bindings[e.code]
 if(code&&code!==e.code)sendBound(e,code,down)
}
for(const name of ['keydown','keyup'])window.addEventListener(name,controlKey,true)
for(const name of ['pointerdown','pointerup'])window.addEventListener(name,e=>{
 if(![1,3,4].includes(e.button)||e.pointerType!=='mouse')return
 const key='Mouse'+e.button
 if(desk.binding&&name==='pointerdown'){e.preventDefault();e.stopImmediatePropagation();desk.input(key);return}
 if(screen||game==='home'||!settings.bindings[key])return
 if(name==='pointerup'||e.target===web||e.target===canvas)sendBound(e,settings.bindings[key],name==='pointerdown')
},true)
window.addEventListener('keydown',e=>{
 if(e.code!=='Period'||!settings.voice||!g?.voiceRoom||screen||g.handOpen||g.garage||g.netMenu||document.querySelector('dialog[open]'))return
 e.preventDefault();e.stopImmediatePropagation();if(!e.repeat)g.voiceRoom.press()
},true)
window.addEventListener('keyup',e=>{if(e.code==='Period'&&settings.ptt)g?.voiceRoom?.stop()},true)
document.addEventListener('fullscreenchange',()=>{settings.display=document.fullscreenElement?'fullscreen':'window';if(ready)layout()})
function actions(data){
 return data.map(([label,id],i)=>'<button data-act="'+id+'" class="'+(i?'sub':'primary')+'">'+label+'</button>').join('')
}
function help(){
 const table=(title,rows)=>'<div><h3>'+title+'</h3>'+rows.map(([key,name])=>'<div class="helpLine"><span>'+name+'</span><kbd>'+key+'</kbd></div>').join('')+'</div>'
 return '<p><strong>Free roam</strong> · In solo Free roam, O takes you to Copper Ridge. Shift + O takes you to Sunset Dunes. Press 9 for Prism Bridge, 0 for the phone or 8 for detailed navigation and floor plans. Press comma to toggle mouse steering while driving. Move left or right to steer and right-drag to look. A/D take priority. With mouse steering off, use Free look or Hold to drag. Click the road to capture or release. Home centers the camera. On foot, use ← and → to turn, A and D to move sideways, and Q and E to look around. Press the backtick key to capture or release your mouse. Settings also offers hold to drag and sideways arrows. Move with WASD, hold Shift to sprint and press Space to jump. T opens the world map. Press / for the city guide. Y enters, talks or uses a counter. Inside, T opens services, shifts and deliveries. Hold Tab for drivers or Z for actions. F enters or exits. J jumps or vaults. Ctrl crouches. K takes cover. I opens photo mode. L replays recent driving. Drag to orbit and scroll to zoom. Press 1–7 to tune the radio and U for subtitles. In a solo GP, Y cycles the next pit stop between wet, slick and stay out.</p><div class="gridHelp">'+table('Keyboard',[['W / ↑','Accelerate'],['A D / ← →','Steer'],['S / ↓ / Space','Brake'],['Shift / X','Boost'],['C','Cycle camera'],['Hold R','Look behind'],['[  ]','Quick Race stage'],['M / N','Mute / Radio'],['P / F3','Performance meter'],['Esc','Pause']])+table('Gamepad',[['RT / A','Accelerate'],['Left stick','Steer'],['LT / B','Brake'],['X','Boost'],['Y','Cycle camera'],['LB','Look behind'],['Menu','Pause'],['D-pad','Navigate menus'],['A / B','Select / Back'],['LB / RB','Rival level on menu']])+'</div><p><strong>Free roam</strong> · G opens the garage, F enters or exits, V switches drivers. Choose Heist to play City Heist. Follow the map to a job, lose the police and take the loot to the drop. S reverses and Space is the handbrake. <strong>Multiplayer</strong> supports free roam, a shared heist and two-player circuit racing. Send the invite, then both select Ready. <strong>Evolution</strong> transforms the circuit through all 20 stages. Stay in a rival’s slipstream to replenish boost. Brake before tight corners and watch the side arrows for a car alongside.</p><p><strong>Manual gearbox</strong> · Q and E shift down and up. Hold B to operate the clutch. <strong>Ghost challenges</strong> &nbsp; Finish a race and copy the challenge link. Your friend races the same event against your recorded line in cyan. Enable Personal best ghost in Settings to chase your best time next race.</p>'
}
let finishInfo=null
function podium(){
 const order=g.grid.slice().sort((a,b)=>a.done?(b.done?a.finish-b.finish:-1):b.done?1:b.s-a.s)
 return '<div class="podium">'+[1,0,2].map(i=>{
  const c=order[i],stat=c.done?timecode(c.finish):Math.max(0,Math.round(g.s-c.s))+' m back'
  const hex=colors[c.id].toString(16).padStart(6,'0')
  return '<div style="--paint:#'+hex+'"><b>P'+(i+1)+'</b><span>'+c.driver+'</span><small>'+stat+'</small></div>'
 }).join('')+'</div>'
}
async function copyDuel(btn){
 const root=location.protocol==='file:'?'https://adhvik2608.github.io/Afterglow/':location.origin+location.pathname
 const url=root+prefix+finishInfo.code
 try{
  await navigator.clipboard.writeText(url)
  btn.textContent='Challenge link copied'
  setTimeout(()=>{btn.textContent='Copy challenge link'},2200)
 }catch{
  if(!btn.isConnected)return
  let input=$('copyUrl')
  if(!input){
    input=document.createElement('input');input.id='copyUrl';input.readOnly=true;input.setAttribute('aria-label','Challenge link')
    btn.after(input)
  }
  input.value=url;input.focus();input.select();input.scrollIntoView({block:'nearest'})
  btn.textContent='Copy the selected link below'
 }
}
function panel(type){
 if(g?.reel?.actor){g.reel.actor=null;$('hud').hidden=false;type='finish'}
 document.exitPointerLock?.();screen=type;keys.clear();$('touch').hidden=true;$('veil').hidden=false;meter.hidden=true
 desk.close()
 g?.voiceRoom?.stop()
 if(type==='settings'||type==='pause'&&roam){
   if(settings.display==='fullscreen'&&!document.fullscreenElement)settings.display='window'
   if(roam)settings.population=g.density
   $('notice').classList.remove('visible')
   desk.open(type);return
 }
 let h='',title='',tag='Vesper  /  Afterglow'
 if(type==='multiplayer'){
  tag='Online  /  Vesper Bay';title='Multiplayer'
  h='<p>Start a room or join a friend with their invite link. Choose a crew job, explore together or meet on the starting grid.</p>'+actions([['Neon Rush Duel · 1 lap','duelLive'],['Co-op heist · 2–4','crewJob'],['Free roam · up to 60','crewCruise'],['Circuit race · 2 drivers','crewGP']])+'<p class="hint">Meet, drag and drift rooms are under Free roam. Use the online game for live rooms.</p>'
 }else if(type==='sync'){
  title='Cloud saves'
  h='<section class="syncTools"><div>Save your garage slots and race progress as one encrypted copy. Keep the code private. Anyone with it can restore or delete the backup. Clearing this field creates a new code on upload.</div><input id="saveCode" aria-label="Cloud save recovery code" autocomplete="off" placeholder="New save or paste private code"><button data-cloud="put">Back up</button><button data-cloud="copy">Copy code</button><button data-cloud="get">Retrieve</button><button data-cloud="undo">Local rollback</button><button data-cloud="delete">Delete cloud copy</button><p role="status">Cloud storage is optional. No automatic uploads.</p><button data-cloud="apply" hidden>Restore and reload</button></section>'+actions([['Back','settings']])
 }else if(type==='pause'&&g.rush){
  title='Neon Rush';tag='1 lap   /   Vesper GP'
  h='<p>Drive through the ten light gates. Hit the orange center for more points and boost. Each gate in a chain earns a larger bonus. Finish fast and avoid contact for extra points.</p>'+actions([['Resume','resume'],['Restart sprint','restart'],['Settings','settings'],['Main menu','home']])
 }else if(type==='pause'){
  title='Paused';tag=(g.city?'Shore Drive':g.tour?'Auto tour':g.evo?'Evolution':'Quick race')+'   /   '+g.difficulty
  let items=[['Resume','resume'],['Controls','help'],['Settings','settings']]
  if(!g.qualifying&&!g.auto&&!g.evo)items.push(['Pit strategy · '+(g.pitRequest===1?'Wet':g.pitRequest===2?'Slick':'Stay out'),'pit'])
  if(!g.qualifying&&!g.evo&&!g.city)items.push(['Visual stages','stages'])
  if(g.auto)items.push(['Take the wheel','manual'])
  if(report)items.push(['Save benchmark CSV','download'])
  items.push(['Restart','restart'],['Main menu','home'])
  h='<div class="band">'+levels.map(l=>'<button class="'+(l===g.difficulty?'on':'')+'" data-change="'+l+'">'+l+'</button>').join('')+'</div><p class="hint">'+description[g.difficulty]+' Changing skill restarts the race.</p>'+actions(items)
 }else if(type==='stages'){
  title='Visual stages';tag='Quick race   /   Vesper GP'
  h='<div id="stageGrid">'+Array.from({length:20},(_,i)=>{let p=20-i;return '<button class="stagePick '+(p===stage?'active':'')+'" data-stage="'+p+'"><b>P'+p+'</b>'+(p===1?'Afterglow':p===20?'Base':'+ '+stages[p])+'</button>'}).join('')+'</div><input type="range" min="1" max="20" aria-label="Stage" id="range" value="'+(21-stage)+'"><div class="splitActions">'+actions([['Apply P'+stage,'apply'],[game==='home'?'Auto tour':'Cancel',game==='home'?'tour':'close']])+'</div>'
 }else if(type==='help'){
  title='Controls';h=help()+actions([['Got it','close']])
 }else if(type==='duel'){
  title=invited===benchmark?'Legend challenge':'Ghost challenge';tag=['Shore Drive',venue(invited.route).name+' · P'+invited.stage,'Evolution'][invited.mode]+'  /  '+invited.difficulty
  h='<div class="versus">TIME TO BEAT <b>'+timecode(invited.total)+'</b></div><p>'+(invited===benchmark?'We recorded a clean keyboard run through Shore Drive.':'Your friend set the target in a three-lap race.')+' Beat the cyan ghost and seven '+invited.difficulty+' rivals. You can drive through the ghost. A negative time gap means you’re ahead.</p>'+actions([['Race the ghost','accept'],['Main menu','close']])
 }else if(type==='tour'){
  title='Auto tour';tag='Benchmark   /   P20 to P1'
  h='<p>The computer will drive three laps of Vesper GP on <strong>'+settings.difficulty+'</strong> against seven rivals using the <strong>'+profileNames[q.profile]+'</strong> graphics profile. Frame times are recorded locally by stage. Export a CSV during or after the tour.</p><p>Steer, brake or accelerate to take control. Tour times are excluded from personal records.</p>'+actions([['Start tour','auto'],['Back','close']])
 }else if(type==='finish'&&g.rush){
  title=g.rush.medal;tag='Neon Rush   /   Vesper GP'
  h=resultCard(g,timecode)+actions([['Race again','restart'],...(three&&g.reel.used>42?[['Watch highlight','replayRush']]:[]),[g.rush.line?'Share ghost challenge':'Share score challenge','rushShare'],['Main menu','home']])
 }else if(type==='finish'&&g.qualifying){
  title='Qualified P'+g.place;tag=active.name+' / Qualifying'
  h='<div class="resultLine">Lap time<strong>'+timecode(g.time)+'</strong></div><p>Start the three-lap race from your qualifying position. Press Y to select wet tyres, slicks or stay out. Pit entry is automatic near the end of your lap.</p>'+actions([['Start race','gridStart'],['Qualify again','restart'],['Main menu','home']])
 }else if(type==='finish'){
  title=g.tour?(g.auto?'Tour complete':'Tour finished manually'):g.place===1?'Victory':'Race complete';tag=(g.evo?'20 versions. All code.':active.name)+'   /   '+g.difficulty
  const data=[['Position',g.place+' / 8'],['Race time',timecode(g.time)],['Fastest lap',timecode(g.bestLap||g.lastLap)]]
  if(g.tour)data.push(['Stages measured',report.count.reduce((a,v)=>a+(v?1:0),0)+' / 20'],['P1 frame time · 95th percentile',report.count[1]?report.at(1,.95)+' ms':'—'])
  else{
    if(!g.custom)data.push([finishInfo.isBest?'New personal best':'Personal best',timecode(finishInfo.best)])
    data.push(['Overtakes',g.overtakes],['Prize',cash(finishInfo.reward)+' / +'+Math.round(finishInfo.reward/25)+' RP'],['Race earnings',cash(bank())])
  }
  const verdict=g.ghost?Math.round(g.time*1000)-Math.round(g.ghost.total*1000):0
  const duel=g.ghost?'<div class="versus">'+(verdict<0?'GHOST BEATEN':verdict>0?'BEHIND GHOST':'DEAD HEAT')+'<b>'+Math.abs(verdict/1000).toFixed(3)+' s</b></div>':''
  h=(g.tour?'':podium()+duel)+data.map(([a,b])=>'<div class="resultLine">'+a+'<strong>'+b+'</strong></div>').join('')+actions([...(g.tour?[['Save benchmark CSV','download']]:[]),[g.tour?'Tour again':g.invited?'Retry challenge':'Race again','restart'],...(!g.tour&&!g.custom&&finishInfo?.code?[['Copy challenge link','share']]:[]),['Main menu','home']])
 }else ({h,title,tag}=lobbyPanel(type))
 panelEl.className='panel'+(type==='garage'?' gallery':'')+(type==='finish'?' results':'')+(['help','stages'].includes(type)?' wide':'')
 panelEl.innerHTML='<div class="panelHead"><div><span class="eyebrow">'+tag+'</span><h2>'+title+'</h2></div><button aria-label="Close" class="icon" data-act="close">'+icon('close')+'</button></div>'+h
 if(type==='sync'){persist();syncPanel(panelEl.querySelector('.syncTools'),store)}
 if(type==='garage'&&$('courseStage')){
  courseSettings();$('courseStage').onchange=e=>{chosenStage=+e.target.value}
 }
 if(type==='lobby')$('raceName').value=callSign(store.raceName)
 if(type==='lobby'&&live.host)$('invite').value=location.origin+location.pathname+'#join='+live.wire.code
 if(type==='liveResult')finishStatus()
 panelEl.scrollTop=0
 panelEl.querySelector(type==='stages'?'.stagePick.active':'.primary')?.focus({preventScroll:true})
 if(type==='stages')$('range').oninput=()=>{
  let n=21-Number($('range').value)
  for(let item of panelEl.querySelectorAll('[data-stage]'))item.classList.toggle('active',Number(item.dataset.stage)===n)
  panelEl.querySelector('.primary').textContent='Apply P'+n
 }
}
function closePanel(){
 if(screen==='sync'){panel('settings');return}
 if(screen==='leaving')hidePanel()
 else if(['finish','duel','join','lobby','failed','left','connecting','liveResult'].includes(screen))home()
 else if(game!=='home'&&screen!=='pause')panel('pause')
 else hidePanel()
}
function takeOver(){g.auto=false;bot.clear();toast('You have control')}
// Only accept pointer clicks that began on the overlay. A held pedal
// or a tap to exit the replay can otherwise dismiss the results.
let panelPress=false
window.addEventListener('pointerdown',e=>{panelPress=$('veil').contains(e.target)},true)
$('veil').onclick=e=>{
 if(desk.active){if(e.target===$('veil'))desk.input('Escape');return}
 if(e.detail&&!panelPress)return
 let btn=e.target.closest('button')
 if(!btn){if(e.target===$('veil'))closePanel();return}
 panelAction(btn)
}
function panelAction(btn){
 sounds.setup();sound('click')
 let {act,stage:pick,change}=btn.dataset
 if(btn.dataset.route){
  chosen=btn.dataset.route
  for(const item of panelEl.querySelectorAll('[data-route]'))item.setAttribute('aria-pressed',String(item.dataset.route===chosen))
  courseSettings();return
 }
 if(act==='duelLive'){connect('',true);return}
 if(act==='crewGP'){garage('multi');return}
 if(act==='crewJob'||act==='crewCruise'){
   if(!roam)cityPlay();else{hidePanel();if(g.room)g.atlas?.leave()}
   g.meet?.menu(act==='crewJob'?'Heist':'Cruise');return
 }
 if(act==='nightRuns'){hidePanel();keys.clear();g.activity.menu(true);return}
 if(act==='openAtlas'){hidePanel();if(g.room)g.atlas?.leave();g.atlas?.open();return}
 if(act==='preset'){chosenStage=localStage[venue(chosen).preset];courseSettings();return}
 if(act==='replay'){hidePanel();g.director.start();return}
 if(act==='pit'){requestStop(g);panel('pause');return}
 if(act==='replayRush'&&g.rush&&g.reel.used>42){
   hidePanel();g.reel.start(g);$('hud').hidden=true;$('touch').hidden=true;return
 }
 if(act==='rushShare'){shareRush(btn);return}
 if(act==='restart'&&g.rush){runRush();return}
 if(act==='gridStart'){launch(selected,false,null,null,false,g.place);return}
 if(act==='qualify'){remember();launch(chosen==='city'?0:1,false,null,null,true);return}
 if(act==='begin'){
  remember()
  if(sessionMode==='multi')connect('')
  else launch(sessionMode==='evolution'?2:chosen==='city'?0:1)
  return
 }
 if(act==='joinRace'){connect(joining);return}
 if(act==='copyInvite'){copyRace();return}
 if(act==='readyRace'){goLive();return}
 if(act==='restartCity'){cityPlay();return}
 if(change){if(change!==g.difficulty){clearChallenge();difficulty(change);persist();launch(selected,g.tour)}return}
 if(act==='apply')pick=21-Number($('range').value)
 if(pick){changeStage(+pick);hidePanel()}
 else if(act==='home')home()
 else if(act==='accept'){difficulty(invited.difficulty);launch(invited.mode,false,invited)}
 else if(act==='share')copyDuel(btn)
 else if(act==='restart')launch(selected,g.tour,g.invited?invited:null,null,!!g.qualifying,startSlot)
 else if(act==='manual'){takeOver();hidePanel()}
 else if(act==='auto')launch(2,true)
 else if(act==='download')report?.save(q)
 else if(act==='resume')hidePanel()
 else if(act==='close')closePanel()
 else if(act)panel(act)
}
let buzzAt=0
function event(name,amount){
 if(touch&&settings.touchBuzz&&navigator.vibrate&&game!=='home'&&!g.auto&&(name==='bullseye'||name==='crash'||name==='go')){
   const t=performance.now()
   if(t>buzzAt){buzzAt=t+240;try{navigator.vibrate(name==='bullseye'?14:name==='go'?24:42)}catch{}}
 }
 if(name==='payday'){earn(amount);sound('finish');return}
 sound(name)
 if(name==='stage'){q.stage(g.p)}
 if(g.rush&&name==='crash')g.rush.crashes++
 if(name==='finish'){
  if(g.rush){
   completeRush(g)
   if(g.live){g.live.finish();panel('liveResult');return}
   g.trace.record(g);g.rush.line=packLine(g.trace)
   if(g.rush.newBest){store.rushBest={score:g.rush.score,time:g.time,splits:g.rush.splits,line:g.rush.line};persist()}
   panel('finish');return
  }
  if(g.qualifying){const key='qual-'+active.id+'-'+g.p+'-'+g.difficulty;store[key]=Math.min(store[key]||Infinity,g.time);persist();panel('finish');return}
  if(g.live){g.live.finish();panel('liveResult');return}
  if(!g.tour){
   g.trace?.record(g)
   g.ghost?.sample(g)
   const reward=Math.round(([0,2200,1500,1000,700,550,400,300,200][g.place]+(g.evo?500:0))*[1,1.25,1.5,2,3][levels.indexOf(g.difficulty)])
   const key=raceId(g),code=g.trace?.encode(),isBest=g.time<(store[key]||Infinity)
   if(!g.custom&&isBest){store[key]=g.time;if(code)store['trace-'+key]=code}
   finishInfo={best:store[key],reward,code,isBest};earn(reward)
  }
  if(g.evo&&three&&!g.tour){g.finishTime=0;keys.clear();$('hud').hidden=true;$('touch').hidden=true}
  else panel('finish')
 }
}
// Open-world input handles pointer lock and camera gestures. Circuit races
// use the same wheel response with windowed input, independently of cameras.
window.addEventListener('mousemove',e=>{
 if(game!=='race'||!settings.mouseSteering)return
 if(screen||g.auto||g.finished||g.reel?.actor||e.sourceCapabilities?.firesTouchEvents||
    (e.target!==web&&e.target!==canvas)){keys.mouse.reset();return}
 keys.mouse.windowMove(e.clientX,innerWidth)
})
document.addEventListener('mouseleave',()=>{if(game==='race')keys.mouse.reset()})
function command(k,pad=false){
 if(!ready)return
 sounds.setup()
 if(!screen&&game==='race'&&g.finished){panel('finish');return}
 if(roam&&!screen){
    if(k==='KeyT'&&g.room){keys.clear();g.atlas?.interact();return}
    if(k==='Slash'&&!g.room){keys.clear();g.atlas?.guide();return}
    if(k==='Backspace'&&!g.garage&&!g.photo&&!g.radial&&!g.handOpen){keys.clear();g.activity.recover();return}
    if(k==='KeyJ'&&!g.room&&!g.walking&&!g.garage&&!g.radial&&!g.photo&&!g.handOpen){keys.clear();g.activity.menu();return}
    if(k==='KeyT'&&!g.room){keys.clear();g.atlas?.open();return}
    if(k==='KeyY'||k==='Enter'&&(g.room||g.nearPlace)){g.atlas?.use();return}
    if(g.room&&k==='Escape'){if(g.wheelTrip)g.atlas?.use();else g.atlas?.leave();keys.clear();return}
    if(g.room&&k==='KeyC'){toast(g.atlas.cycleView());return}
    if(g.room&&['KeyG','KeyL','KeyC','KeyH','KeyF'].includes(k))return
 }
 if(!screen&&game!=='home'&&k==='Comma'&&!g.walking&&!g.room&&!g.garage&&!g.netMenu&&!g.handOpen&&!g.radial&&!g.photo&&!document.querySelector('dialog[open]')){
   settings.mouseSteering=!settings.mouseSteering
   keys.mouse.reset();persist()
   toast(settings.mouseSteering?'Mouse steering on   /   A and D override':'Mouse steering off   /   Keyboard steering')
   return
 }
 if(k==='KeyM'){mute();return}
 if(k==='F11'){full();return}
 if(k==='F3'||k==='KeyP'){settings.stats=!settings.stats;persist();statsLast=-1;return}
 if(k==='Escape'){if(screen)closePanel();else if(game==='home'&&preview)home();else pause();return}
 if(screen){
  if(k.startsWith('Arrow')&&document.activeElement!==$('range')){
   let buttons=[...panelEl.querySelectorAll('button:not(.icon)')],idx=buttons.indexOf(document.activeElement)
   let n=screen==='stages'&&['ArrowUp','ArrowDown'].includes(k)?getComputedStyle($('stageGrid')).gridTemplateColumns.split(' ').length:1
   buttons[wrap(idx+(['ArrowUp','ArrowLeft'].includes(k)?-n:n),buttons.length)]?.focus()
  }else if(k==='Space'||k==='Enter')document.activeElement?.click()
  return
 }
 if(game==='home'){
  if(k==='KeyG'){cityPlay('garage');return}
  if(k==='ArrowDown'||k==='KeyS'||k==='ArrowUp'||k==='KeyW'){
    document.activeElement?.blur();select(selected+(k==='ArrowDown'||k==='KeyS'?1:-1));sound('click')
  }else if(k==='ArrowLeft'||k==='KeyA'||k==='ArrowRight'||k==='KeyD'){
    document.activeElement?.blur();let index=levels.indexOf(settings.difficulty);levelButtons[wrap(index+(k==='ArrowLeft'||k==='KeyA'?-1:1),levels.length)].click()
  }else if(k==='KeyH')panel('help')
  else if(k==='KeyT')panel('tour')
  else if(k==='BracketLeft')$('prev').click()
  else if(k==='BracketRight')$('next').click()
  else if(k==='Enter'||k==='Space'){
   if(!pad&&document.activeElement?.matches('button:focus-visible'))document.activeElement.click()
   else $(options[selected]).click()
  }
  return
 }
 if(roam&&k==='Digit9'){reach();return}
 if(!pad)keys.add(k)
 if(!roam&&(k==='KeyQ'||k==='KeyE'))shiftRace(g,k==='KeyE'?1:-1,keys)
 if(k==='KeyN'||/^Digit[1-7]$/.test(k)){sounds.next(true,k==='KeyN'?-1:+k.slice(-1)-1);persist();return}
 if(k==='KeyU'){settings.subtitles=!settings.subtitles;toast(settings.subtitles?'Subtitles on':'Subtitles off');persist();return}
 if(roam&&k==='KeyL'){keys.clear();g.director.start();return}
 if(!roam&&!g.rush&&k==='KeyY'){requestStop(g);return}
 if(k==='KeyC'&&roam&&g.walking&&three){
   const p=g.character
   p.pov=((p.pov||0)+1)%4
   toast(['Third person','Over shoulder','Wide exploration','First person'][p.pov])
   return
 }
 if(k==='KeyC'&&g.p<17&&three){view=roam?(view+1)%3:view===2?4:view===4?0:view+1;toast(['Chase camera','Wide camera','Driver’s seat','','F1 Special'][view])}
 if(k==='KeyH'&&!g.live)panel('help')
 if(!roam&&!g.rush&&!g.live&&!g.evo&&!g.qualifying&&!g.city&&(k==='BracketLeft'||k==='BracketRight'))changeStage(g.p+(k==='BracketLeft'?1:-1))
}
function padCommand(k){
 if(desk.active){desk.input(k==='KeyA'?'KeyQ':k==='KeyD'?'KeyE':k);return}
 if(roam&&!screen&&!g.handOpen&&!g.garage&&!g.photo&&!g.radial&&!g.room&&(k==='KeyF'||k==='Jump')){
   roam.padAction(k);return
 }
 if(roam&&!screen&&(g.handOpen||k==='Digit0')){keys.clear();g.phone.command(k,true);return}
 command(k,true)
}
window.addEventListener('keydown',e=>{
 if(!roam||screen||e.ctrlKey||e.metaKey||e.altKey)return
 if(g.handOpen){
   e.stopImmediatePropagation()
   if(['Escape','Digit8','Digit0'].includes(e.code)){
     e.preventDefault();if(!e.repeat)g.phone.command(e.code)
   }else if((e.code.startsWith('Arrow')||['KeyA','KeyD','KeyW','KeyS'].includes(e.code))&&g.phone.open&&!e.target.matches('input,select')){
     e.preventDefault();g.phone.command(e.code)
   }
 }else if((e.code==='Digit0'||e.code==='Digit8')&&!e.repeat&&!g.garage){
   e.stopImmediatePropagation();e.preventDefault()
   sounds.setup();keys.clear();g.phone.command(e.code)
 }
},true)
window.addEventListener('keydown',e=>{
 if((e.target.id==='saveCode'||e.target.id==='raceName')&&e.code!=='Escape')return
 if(!screen&&roam&&g.director.active){if(e.code==='KeyL'||e.code==='Escape')g.director.stop();return}
 let k=e.code
 if(e.metaKey||e.ctrlKey||$('convoyPanel')?.open||roam&&g.garage)return
 if((e.target.id==='copyUrl'||e.target.id==='invite'||e.target.tagName==='SELECT')&&k!=='Escape')return
 if((k.startsWith('Arrow')&&document.activeElement!==$('range'))||k==='Space'||k==='F11'||k==='Enter'||k==='F3'||(k==='Tab'&&game!=='home'&&!screen))e.preventDefault()
 if(!screen&&roam&&k==='Backspace'&&g.activity?.event?.aurora)e.preventDefault()
 if(!screen&&roam&&k==='F2'&&!g.room){
   e.preventDefault()
   if(!e.repeat)g.meet?.menu()
   return
 }
 if(!screen&&roam&&k==='KeyO'&&!e.altKey){
   if(!e.repeat)g.atlas?.offroad(e.shiftKey)
   return
 }
 if(!e.repeat)command(k)
})
window.addEventListener('keyup',e=>keys.delete(e.code))
window.addEventListener('pointerdown',()=>{keys.device='keys'},{capture:true})
window.addEventListener('keydown',()=>{keys.device='keys'},{capture:true})
window.addEventListener('gamepadconnected',()=>{keys.connected=true;toast('Gamepad connected')})
window.addEventListener('gamepaddisconnected',()=>{keys.clear();keys.connected=!!navigator.getGamepads?.().some(Boolean);keys.device='keys';toast('Keyboard controls')})
window.addEventListener('hashchange',()=>{if(ready&&game==='home')readChallenge()})
window.addEventListener('resize',()=>{if(q)layout()})
window.addEventListener('blur',()=>{keys.clear();if(game!=='home'&&!screen&&!g.live&&!g.garage)pause();sounds.update(null,true)})
document.addEventListener('visibilitychange',()=>{if(document.hidden){keys.clear();if(!g?.live&&!g?.garage)pause();sounds.update(null,true)}})
web.addEventListener('webglcontextlost',e=>{e.preventDefault();fallback(new Error('Graphics context lost'))})
let unmountTouch
function makeTouch(){
 unmountTouch?.()
 const el=$('touch');el.innerHTML=''
 if(!touch)return
 el.hidden=false
 unmountTouch=mountThumb(el,keys,command,roam,settings)
}
function meterUpdate(now,menu,isFlat){
 const show=(settings.stats||g.auto)&&!g.garage
 meter.hidden=!show||!!screen
 if(!show||screen||now-statsLast<420&&statsLast>=0)return
 statsLast=now
 const draw=isFlat?'Canvas 2D':q.calls+' calls   '+q.instances+' instances'+(roam?'   '+(q.cells||0)+' cells':'')
 const w=isFlat?canvas.width:(roam||three).width,h=isFlat?canvas.height:(roam||three).height
 meter.classList.toggle('inhome',menu)
 const stageLine='P'+g.p+'  '+(roam?'CITY':g.auto?'TOUR':profileNames[q.profile].toUpperCase())+'  '+q.fps.toFixed(0)+'/'+q.target+' base FPS   '+(isFlat?Math.round(100*w/W):Math.round(100*q.scale))+'%'
 const drive=roam?'':Math.round(g.v*3.6)+' km/h  G'+g.gear+'  '+Math.round(g.rpm*15000)+' RPM  '+(Math.atan2(g.vx,Math.max(1,g.v))*57.296).toFixed(1)+'° slip'
 const temp=roam?'':'Tyre '+Math.round(g.tyreC)+'°C  Disc '+Math.round(25+g.rotorTemp[0]*925)+'°C  '+(settings.abs?'ABS ':'')+(settings.tcs?'TCS ':'')+(settings.stm?'STM':'')
 const perf='CPU p95 '+cpu.p95+' ms   sim '+cpu.sim.toFixed(1)+'   draw '+cpu.submit.toFixed(1)
 const pools=roam?'AI '+(g.trafficAI?.mode||'Local')+' · '+g.count+' cars   '+g.walkers+' walkers   L'+cpu.pressure+(g.resolveMode?'  ·  '+g.resolveMode:''):'Spray peak '+(q.sprayPeak||0)+'   Instance peak '+(q.activePeak||0)
 meter.textContent=stageLine+'\n'+w+'×'+h+'  p50/95/99 '+q.p50+'/'+q.p95+'/'+q.p99+' ms\n'+draw+'\n'+memoryLine(gpu)+'\n'+perf+(isFlat?'':'\n'+pools)+(roam?'':'\n'+drive+'\n'+temp)+(settings.pacing==='ls'?'\nLS · External frame generation':'')
}
let lastHud=-10
function flatFrame(menu){
 const pixel=g.p===17||g.p<17&&!three
 if(flatMode!==(pixel?17:20)){
  flatMode=pixel?17:20
  let r=pixel?Math.min(480/W,338/H):Math.min(1,1400/W)
  canvas.width=Math.round(W*r);canvas.height=Math.round(H*r)
  canvas.style.imageRendering=pixel?'pixelated':'auto'
  ctx.setTransform(r,0,0,r,0,0);ctx.imageSmoothingEnabled=!pixel
 }
 flat(ctx,W,H,g,menu)
}
function paint(now,menu){
 const isFlat=g.p>=17||!three
 if(gpu)gpu.left=roam?q.limits.draws:q.callLimit
 if(gpu){gpu.remaining=q.limits.instances;q.frameStats=gpu;q.memoryPressure=gpu.bytes>q.limits.bytes}
 let camera=keys.has('KeyR')?3:view
 if(wasFlat!==isFlat||dirty){
  web.hidden=isFlat;canvas.hidden=!isFlat
  if(isFlat&&!wasFlat&&!g.evo)dropAfter=now
  if(!isFlat&&wasFlat){canvas.width=canvas.height=1;flatMode=0;dropAfter=0}
  wasFlat=isFlat
 }
 if(isFlat){
  if(dropAfter&&now>=dropAfter){releaseCircuit();dropAfter=0}
  if(roam){
     const r=Math.min(1,q.scale+.2,1440/W,960/H)
     if(flatMode!==-r){
       flatMode=-r;canvas.width=Math.max(1,Math.round(W*r));canvas.height=Math.max(1,Math.round(H*r))
       canvas.style.imageRendering='auto'
     }
     ctx.setTransform(canvas.width/W,0,0,canvas.height/H,0,0)
     const clip=g.director
     if(clip.active)clip.begin(worldTime)
     try{roam.planar(ctx,W,H,worldTime,q)}finally{if(clip.active)clip.end()}
  }else flatFrame(menu)
 }else if(roam){if(dirty)three.resize(...graphicsArea(),q);const clip=g.director
   if(clip.active){clip.begin(worldTime);try{roam.draw(worldTime,0,q)}finally{clip.end()}}
   else roam.draw(worldTime,camera,q)}else three.render(g,worldTime,camera,menu,q)
 sight.update(g,menu||!roam||!!screen)
 if(!menu&&(dirty||now-lastHud>=(q.level?14:29)||g.finishTime!=null)){
  clear(effects);lastHud=now
  if(roam){if(settings.hud)roam.hud(effects,W,H,touch)}
  else if(g.finishTime!=null)finalShot(effects,W,H,g)
  else hud(effects,W,H,g,worldTime,settings,isFlat?0:camera,touch)
  if(g.live&&g.live.started&&!g.live.ended&&!isFlat&&three&&g.time>.6)drawRival(effects,W,H,g,three.camera)
  if(g.live&&!g.live.started){
   effects.fillStyle='#03111eed';effects.fillRect(0,H*.41,W,H*.18)
   effects.fillStyle='#52f1ed';effects.textAlign='center';effects.font='italic 800 '+Math.min(W*.057,H*.052)+'px "Barlow Condensed"'
   effects.fillText('WAITING FOR FRIEND TO READY UP',W*.5,H*.51)
  }
 }
 meterUpdate(now,menu,isFlat)
 dirty=false
}
const fixed=FIXED_DT
function snapshot(out){
 for(let i=0;i<8;i++){
   const c=g.grid[i],j=i*3
   out[j]=c.s;out[j+1]=c.x;out[j+2]=c.turn
 }
}
function blend(f){
 // Visual interpolation only. The next physics step and the network both see
 // the unmodified current state. Never interpolate a discontinuous reset.
 for(let i=0;i<8;i++){
   const c=g.grid[i],j=i*3
   if(f>0&&Math.abs(positions[j]-restore[j])>4)continue
   c.s=restore[j]+(positions[j]-restore[j])*f
   c.x=restore[j+1]+(positions[j+1]-restore[j+1])*f
   c.turn=restore[j+2]+(positions[j+2]-restore[j+2])*f
 }
 g.s=g.grid[0].s;g.x=g.grid[0].x;g.turn=g.grid[0].turn
}
function simulate(dt){
 if(roam){
  g.profile=q.profile;g.qualityLevel=q.level;g.cpuPressure=cpu.pressure
  if(g.radioNext){sounds.next();persist();g.radioNext=false}
  if(g.director.active)return
  dt*=g.timeScale??1
  if(g.shotBlend&&!g.meet?.active&&!g.coop?.active&&!g.room&&g.mode==='Cruise'&&!g.activity?.active&&!g.photo&&!g.garage)dt*=1-.28*g.shotBlend
 }
 if(g.finishTime!=null){roll(dt);return}
 if(g.live&&!g.live.align())return
 if(g.auto&&(keys.fingers||keys.touchX||keys.touchY||keys.mask&4095||g.time>-2.6&&keys.pad&4095||Math.abs(keys.steer)>.18||keys.throttle>.18||keys.brake>.18))takeOver()
 // On phones and in shared sessions, recover one extra physics tick at
 // 20–30 fps. The 50 ms frame clamp still discards background-tab time.
 const budget=MAX_STEPS+Number(!!(touch||g.live||g.meet?.active)&&acc+dt>=fixed*3-1e-7)
 acc=Math.min(fixed*(budget+.99),acc+dt)
 for(let n=0;n<budget&&acc+.0000001>=fixed;n++){
  acc-=fixed
  keys.mouse.tick(fixed,g,keys,settings)
  if(roam){roam.step(fixed,keys,event);g.director.step(keys);continue}
  if(g.live&&g.finished){coastGrid(g,fixed);continue}
  if(settings.interpolate){snapshot(positions);previousGame=g}
  if(g.auto)tourInput(g,bot)
  advance(g,fixed,g.auto?bot:keys,keys,event)
  if(g.reel)g.reel.record(g)
  if(g.finished)break
  if(g.trace){g.trace.record(g);g.ghost?.sample(g)}
 }
 if(acc>=fixed)acc%=fixed
 if(roam)return
 dash(g,keys)
 g.steering=clamp(.79*g.turn+bend(g.s+8)*14.8*Math.min(1,g.v/22),-1,1)
}
let uiTime=0
function loop(now){
 requestAnimationFrame(loop)
 if(document.hidden)return
 let menu=game==='home'
 if(keys.connected&&(screen||menu)&&!g.garage&&!g.director?.active)keys.poll(true,padCommand)
 if(desk.active)desk.frame(now)
 if(screen&&now-uiTime>=220){
   uiTime=now
   if(screen==='lobby')lobbyState()
   if(screen==='liveResult')finishStatus()
 }
 if(screen&&screen!=='leaving'&&screen!=='liveResult'){last=now;sounds.update(null,true);return}
 menu=game==='home'
 if(menu&&!preview){last=now;return}
 if(three&&!roam&&(g.p<17||g.evo)&&(preparing||prepared!==active.id)){
   if(!preparing)warmup()
   last=now;return
 }
 const interval=menu?1000/24:Math.max(settings.refresh?1000/settings.refresh:0,1000/q.target,settings.syncCap?q.refresh:0)
 const delta=now-last;last=now
 q.observeFrame(delta)
 if(!dirty&&now<deadline-Math.min(2.7,interval*.081))return
 const dt=dirty||lastPaint<0?0:frameDelta(now-lastPaint)
 worldTime+=dt
 if(g.reel?.actor){
   deadline=now+interval;lastPaint=now
   if(!three||!g.reel.step(dt)){panel('finish');return}
   if(dirty)three.resize(...graphicsArea(),q)
   if(gpu){gpu.left=q.callLimit;gpu.remaining=q.limits.instances}
   try{three.render(g.reel.actor,worldTime,0,false,q)}catch(e){fallback(e);panel('finish');return}
   clear(effects);g.reel.paint(effects,W,H);dirty=false
   return
 }
 const begin=performance.now()
 if(roam)g.inputDevice=keys.device
 if(!menu&&!screen&&keys.connected&&g.handOpen)keys.poll(true,padCommand,true)
 else if(!menu&&!screen&&keys.connected&&!g.garage&&!g.director?.active){keys.poll(false,padCommand,false,!!(roam&&(g.walking||g.room)),!!roam);if(screen)return}
 // Physics uses the bounded fixed-step budget in simulate().
 if(!menu){
   simulate(dt);keys.feedback(g,now)
   if(three&&!roam&&g.p<17&&prepared!==active.id){warmup();return}
 }
 const submitted=performance.now()
 deadline=deadline<=0||now-deadline>interval?now+interval:deadline+interval
 if(!menu&&!dirty&&lastPaint>=0&&g.finishTime==null&&!screen){
   const ms=now-lastPaint
   if(q.record(ms,g.time>0)&&roam&&three)three.resize(W,H,q)
   if(report&&g.time>=0)report.push(g.p,ms,q)
 }
 lastPaint=now
 if(!screen){
   const smooth=settings.interpolate&&previousGame===g&&!g.finished&&g.time>0
   if(smooth){snapshot(restore);blend(clamp(1-acc/fixed,0,1))}
   try{paint(now,menu)}catch(error){fallback(error)}
   if(smooth&&!roam&&previousGame===g)blend(0)
   if(g.live&&!g.live.ready)g.live.prime()
 }
 if(!menu&&!screen){
  cpu.push(submitted-begin,performance.now()-submitted,q.budget)
  if(gpu){q.activePeak=Math.max(q.activePeak||0,q.instances||0)}
 }
 sounds.update(menu?null:g,!!screen)
}
function fallback(error){
 console.warn('Switching to pixel mode',error)
 const old=three
 three=null;prepared='';preparing=false;++compileJob
 if(game==='roam'&&!roam&&old){cityPlay()}
 else if(game==='roam'&&!old){home();toast('City renderer could not start. Return to Free roam to retry.')}
 try{old?.unload();old?.renderer.dispose()}catch{}
 web.hidden=true;dirty=true
 status('PIXEL FALLBACK  /  2D active · reload to retry 3D')
}
function warmup(){
 const job=++compileJob
 preparing=true;status('Preparing circuit…')
 // First paint the overhead circuit. Simulation begins once the grid is ready.
 web.hidden=true;canvas.hidden=false;flatFrame(game==='home')
 requestAnimationFrame(()=>{
  if(job!==compileJob)return
  const started=performance.now()
  const route=active.id
  function poll(){
   if(job!==compileJob)return
   if(performance.now()-started>5000){fallback(new Error('Shader timeout'));return}
   try{
    if(!three.ready()){requestAnimationFrame(poll);return}
    // The Evolution grid has already painted in Canvas. Submit its first
    // 3D batch once before lights out to avoid first-use uploads at P16.
    if(g.evo&&g.p>=17){
      const grid=initRace(false,16,g.difficulty,false)
      const prime=new Quality(null,q.profile,touch)
      prime.configure(settings);prime.stage(16)
      gpu.left=prime.callLimit;gpu.remaining=prime.limits.instances
      three.resize(W,H,prime)
      three.render(grid,worldTime,view,false,prime)
    }
    prepared=route;preparing=false;dirty=true;status()
   }catch(error){fallback(error)}
  }
  try{three.prepare(g,q);poll()}catch(err){fallback(err)}
 })
}
function boot(){
 let gl=null
 try{gl=web.getContext('webgl2',{antialias:false,alpha:false,stencil:false,powerPreference:'high-performance'})}catch{}
 q=new Quality(gl,settings.quality,touch);q.configure(settings)
 if(gl)try{gpu=instrument(gl);three=renderer3D(web,gl)}catch(e){fallback(e)}
 if(!three)status('PIXEL FALLBACK  /  2D city & circuits')
 resetState(false,false,stage,false);layout();routeUI()
 last=performance.now();ready=true;$('home').removeAttribute('inert');readChallenge()
 if(/^[a-f0-9]{32}$/i.test(new URLSearchParams(location.search).get('join')||''))cityPlay()
 else if(!screen&&new URLSearchParams(location.search).get('drive')==='convoy'&&location.protocol!=='file:'){
   cityPlay()
   g.meet?.quickHost()
 }
 else if(!screen&&new URLSearchParams(location.search).get('drive')==='afterhours')reach(true,true)
 else if(!screen&&new URLSearchParams(location.search).get('drive')==='aurora')reach(true)
 else if(!screen&&new URLSearchParams(location.search).get('drive')==='duel')panel('multiplayer')
 else if(!screen&&new URLSearchParams(location.search).get('drive')==='rush'){
   const n=Number(new URLSearchParams(location.search).get('target'))
   targetScore=Number.isInteger(n)&&n>0&&n<=8000?n:0
   runRush()
 }
 else if(!screen&&!location.hash){
   if(settings.landing==='roam')cityPlay()
   else if(settings.landing==='story'){reach(true,true);g.activity.menu(true)}
   else if(settings.landing==='online')panel('multiplayer')
 }
 try{keys.connected=!!navigator.getGamepads?.().some(Boolean)}catch{}
 requestAnimationFrame(loop)
}
web.hidden=canvas.hidden=true
requestAnimationFrame(()=>requestAnimationFrame(boot))

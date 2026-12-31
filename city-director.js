import {resetChassis} from './tire-forces.js'
import {respray,crime} from './city-pursuit.js'
import {clearPose} from './character-state.js'
const {min,max,abs,hypot,round,atan2,PI}=Math
// Coordinates are in the metre-based city grid. Each route is an ordered
// list of gates. A route ends at the last pair, without a lap wrap.
export const events=[
 {name:'Red Bluff run',kind:'Trial',tip:'Cut through the canyon. Hit each gate.',cash:2400,gold:27,path:[-396,132,-396,0,-396,-264,-264,-264,-132,-264,-132,-396]},
 {name:'South express',kind:'Trial',tip:'Flat out along the waterfront highway.',cash:1900,gold:16,path:[-365,396,-132,396,132,396,365,396]},
 {name:'Neon sprint',kind:'Street race',tip:'Beat the coral car through Neon Row.',cash:3500,gold:22,path:[-264,0,0,0,132,0,132,-132,396,-132]},
 {name:'Stranded driver',kind:'Assist',tip:'Park near the disabled car for 3 seconds.',cash:850,gold:15,path:[132,132,132,202]},
 {name:'Ember radar',kind:'Speed trap',tip:'Cross the camera above 110 km/h.',cash:1350,gold:196,path:[396,264,396,0]},
 {name:'Marina slide',kind:'Drift zone',tip:'Slide near the marina. Score 150 in 35 s.',cash:1800,gold:660,path:[264,-264,264,-264]},
 {name:'Pier patrol',kind:'Coastal patrol',tip:'Inspect all three docks before time runs out.',cash:1650,gold:28,path:[-132,-396,132,-396,396,-396,396,-264]},
 {name:'Boardwalk after dark',kind:'Photo',tip:'Stop at the wheel. Use Photo and take a shot.',cash:900,gold:12,path:[396,132,396,28]},
 {name:'Cars & coffee',kind:'Showcase',tip:'Park beside the gathering for 4 seconds.',cash:1050,gold:14,path:[264,264,264,326]},
 {name:'The casing',kind:'Heist setup',tip:'Scout the pickup, collect the take and escape.',cash:4200,gold:65,path:[0,66,0,0]},
 {name:'Skyline study',kind:'Photo',tip:'Frame the north quay from the marked spot.',cash:980,gold:21,path:[-264,-396,0,-396]}
]
const labels=['','Bronze','Silver','Gold'],store='vesper-events-v1'
const times=e=>e.kind==='Trial'||e.kind==='Street race'||e.kind==='Coastal patrol'
const higher=e=>e.kind==='Speed trap'||e.kind==='Drift zone'
const safety=e=>e.kind==='Showcase'||e.kind==='Photo'||e.kind==='Assist'
function tell(g,t,d=2.2){g.comms=g.alert=t;g.alertTime=d}
function save(a){
 try{localStorage.setItem(store,JSON.stringify(a.records))}catch{}
}
function menuFor(g,a){
 const panel=document.createElement('dialog')
 panel.id='cityBoard';panel.setAttribute('aria-label','City events')
 panel.innerHTML=`<style>
 #cityBoard{padding:0;border:1px solid #7899b244;border-top:3px solid #ff6028;width:min(660px,94vw);max-height:90dvh;background:linear-gradient(145deg,#182536,#070e17);color:#fff;box-shadow:0 20px 60px #000b}
 #cityBoard::backdrop{background:#030914ab}
 #cityBoard .boardTop{display:flex;justify-content:space-between;align-items:center;position:sticky;top:0;background:#111d2e;padding:16px 20px;z-index:1}
 #cityBoard strong{font:italic 800 31px/1 var(--display);text-transform:uppercase}
 #cityBoard .eventGrid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(242px,100%),1fr));gap:7px;padding:0 18px 18px}
 #cityBoard button{cursor:pointer;color:white;background:#1f3046;text-align:left;border-left:2px solid #476481;padding:12px 13px}
 #cityBoard button:hover,#cityBoard button:focus{background:#344e67;border-color:#ff6939}
 #cityBoard button:disabled{cursor:default;opacity:.51}
 #cityBoard button b{display:block;margin:4px 0;font:italic 800 22px var(--display);text-transform:uppercase}
 #cityBoard button span{color:#c6d4e5;font:500 14px/1.3 Barlow}
 #cityBoard small{font:700 11px Barlow;letter-spacing:.11em;color:#ff9566;text-transform:uppercase}
 #cityBoard em{display:block;margin-top:6px;font:700 12px Barlow;color:#85f5ef}
 #cityBoard .boardNote{padding:13px 19px;line-height:1.4;font-size:14px;color:#d5e2ef}
 #cityBoard .boardTop button{font:700 15px Barlow}
 </style>
 <div class="boardTop"><strong>City events</strong><button data-action="close">Close ×</button></div>
 <div class="boardNote"></div><div class="eventGrid"></div>`
 document.body.appendChild(panel)
 panel.onkeydown=e=>e.stopPropagation()
 panel.onclose=()=>{g.netMenu=g.garage=false}
 panel.onclick=e=>{
  const button=e.target.closest('button')
  if(!button)return
  const act=button.dataset.action
  if(act==='retry')a.retry()
  else if(act==='cancel')a.cancel()
  else if(act!=='close')a.select(+act,true)
  panel.close()
 }
 return panel
}
function show(g,a){
 const b=a.panel||(a.panel=menuFor(g,a))
 const blocked=g.meet?.active||g.mode==='Heist'&&g.phase===1
 const note=blocked?'Leave your convoy or finish the pursuit before changing activities.':'Choose an event to line up at its start. Follow the cyan ribbon and pass through each gate. Earn medals and set local records.'
 b.querySelector('.boardNote').textContent=note
 let h=''
 if(a.failed&&!blocked)h+='<button data-action="retry"><small>Retry checkpoint</small><b>'+events[a.failed-1].name+'</b><span>Resume from your last gate.</span></button>'
 if(a.active&&!blocked)h+='<button data-action="cancel"><small>Current event</small><b>Cancel route</b><span>Return to cruising.</span></button>'
 for(let i=0;i<events.length;i++){
   const e=events[i],pb=a.records[i],wait=Math.ceil(a.cool[i])
   const best=pb&&Number.isFinite(pb.value)?labels[pb.medal|0]+' · '+pb.value.toFixed(higher(e)?0:2)+(higher(e)?i===4?' km/h':' pts':' s'):'No record yet'
   h+='<button data-action="'+i+'" '+(blocked||wait>0?'disabled':'')+'><small>'+e.kind+' &nbsp; / &nbsp; $'+e.cash+'</small><b>'+e.name+'</b><span>'+e.tip+'</span><em>'+(wait>0?'Returns in '+wait+' s':best)+'</em></button>'
 }
 b.querySelector('.eventGrid').innerHTML=h
 g.netMenu=g.garage=true
 if(!b.open)b.showModal()
 b.scrollTop=0
}
function goal(g,a){
 const path=a.event.path
 g.goalX=path[a.gate*2];g.goalZ=path[a.gate*2+1]
 g.remain=hypot(g.x-g.goalX,g.z-g.goalZ)
}
function lineUp(g,e,k){
 const p=e.path,i=k*2
 const x=p[i],z=p[i+1],a=atan2(p[i+2]-x,z-p[i+3])
 g.airborne=false;g.verticalV=g.roadPitch=g.roadBank=0;resetChassis(g)
 clearPose(g);g.x=x;g.z=z;g.a=a;g.walking=false;g.exit=0;g.gear=1
 g.speed=g.v=g.turn=g.slide=g.brake=g.throttle=g.hit=g.timer=g.score=0
 g.boosting=false
}
function stamp(a,value){
 const e=a.event,ratio=higher(e)?value/e.gold:e.gold/max(.01,value)
 const medal=ratio>=1?3:ratio>=.74?2:1
 const old=a.records[a.id]
 a.pb=!old||(higher(e)?value>old.value:value<old.value)
 if(a.pb){
   const replay=times(e)?Array.from(a.trace.subarray(0,a.samples*3)):null
   a.records[a.id]={value,medal,replay};save(a)
 }
 return labels[medal]
}
function record(g,a){
 if(a.samples<320&&a.elapsed>=a.samples*.35){
   const i=a.samples++*3
   a.trace[i]=round(g.x*10);a.trace[i+1]=round(g.z*10);a.trace[i+2]=round(g.a*1000)
 }
 const ghost=a.records[a.id]?.replay
 if(!ghost||!Array.isArray(ghost))return
 const t=a.elapsed/.35,k=Math.floor(t),i=k*3,r=t-k
 if(i+5>=ghost.length){a.ghost.visible=false;return}
 const c=a.ghost
 c.x=(ghost[i]*(1-r)+ghost[i+3]*r)*.1
 c.z=(ghost[i+1]*(1-r)+ghost[i+4]*r)*.1
 c.a=ghost[i+2]*.001;c.visible=Number.isFinite(c.x+c.z+c.a)
}
function raceRival(a){
 const p=a.event.path,c=a.rival,t=min(1,a.elapsed/(a.event.gold*1.37))
 let target=t*a.length
 for(let i=0;i<p.length-2;i+=2){
  const dx=p[i+2]-p[i],dz=p[i+3]-p[i+1],len=hypot(dx,dz)
  if(target<=len||i===p.length-4){
   const u=target/max(len,1)
   c.a=atan2(dx,-dz)
   c.x=p[i]+dx*u-2.9*dz/max(len,1);c.z=p[i+1]+dz*u+2.9*dx/max(len,1);c.visible=true
   return
  }
  target-=len
 }
}
function vehicle(){return {x:0,z:0,a:0,visible:false}}
export function createDirector(g,prep){
 const a=g.activity={active:false,id:-1,selected:-1,gate:0,elapsed:0,quiet:false,samples:0,failed:0,lastGate:0,
   heisting:false,scoutTime:0,waiting:false,lastTime:0,trace:new Int16Array(960),cool:new Float32Array(events.length),
   event:null,points:0,hold:0,pb:false,records:[],panel:null,rival:vehicle(),ghost:vehicle(),nearest:-1,
   hint:'',length:0,photoTaken:false,near:0}
 try{const stored=JSON.parse(localStorage.getItem(store));if(Array.isArray(stored))a.records=stored}catch{}
 function cancel(){
   a.active=a.quiet=a.heisting=a.failed=a.photoTaken=false
   a.rival.visible=a.ghost.visible=false;a.near=0;a.nearest=-1
 }
 function fail(reason){
   if(!a.active)return
   const id=a.id
   cancel();a.failed=id+1
   tell(g,reason+'   /   RETRY IN CITY EVENTS',3.8)
 }
 function select(i,warp=false){
   if(!events[i]||g.meet?.active||g.mode==='Heist'&&g.phase===1||a.cool[i]>0)return false
   cancel()
   if(g.mode==='Heist')g.heat=false
   g.mode='Cruise';g.phase=0;g.timer=g.score=0
   a.id=a.selected=i;a.event=events[i];a.active=true;a.quiet=safety(a.event)
   a.hint=a.event.tip;a.gate=a.elapsed=a.points=a.hold=a.samples=a.lastTime=a.lastGate=a.length=0
   a.waiting=!!warp&&i!==5
   const p=a.event.path
   for(let j=0;j<p.length-2;j+=2)a.length+=hypot(p[j+2]-p[j],p[j+3]-p[j+1])
   if(warp)lineUp(g,a.event,0)
   goal(g,a);g.comms=a.event.tip
   return true
 }
 function retry(){
   if(!a.failed)return
   const gate=a.lastGate,elapsed=a.lastTime,samples=a.samples
   if(!select(a.failed-1,true))return
   if(gate>0&&times(a.event)){
    lineUp(g,a.event,gate);a.gate=gate+1;a.elapsed=elapsed;a.lastGate=gate;a.lastTime=elapsed
    a.samples=min(samples,Math.ceil(elapsed/.35));a.waiting=true;goal(g,a)
   }
 }
 function finish(value){
   const medal=stamp(a,value)
   const payout=round(a.event.cash*(medal==='Gold'?1.4:medal==='Silver'?1.15:1))
   a.cool[a.id]=a.id<3?4:35
   cancel();g.notify?.('payday',payout)
   tell(g,medal.toUpperCase()+(a.pb?'   /   NEW BEST':'')+'   +$'+payout,3.9)
 }
 function photo(){
   if(a.active&&a.event.kind==='Photo'&&a.gate>0&&hypot(g.goalX-g.x,g.goalZ-g.z)<22&&g.v<3)a.photoTaken=true
 }
 function heist(){
   if(a.heisting){
     const medal=stamp(a,g.time-a.scoutTime)
     g.comms=medal+' getaway. Take delivered.';a.cool[9]=25;a.heisting=false
   }
 }
 function step(dt){
   for(let i=0;i<a.cool.length;i++)if(a.cool[i]>0)a.cool[i]=max(0,a.cool[i]-dt)
   if(g.mode!=='Cruise'||g.meet?.active){if(a.active)cancel();return}
   if(!a.active){
     if(g.walking||a.failed){a.nearest=-1;return}
     let close=-1
     for(let i=0;i<events.length;i++){
       const e=events[i]
       if(a.cool[i]>0||(g.x-e.path[0])**2+(g.z-e.path[1])**2>14*14)continue
       close=i;break
     }
     if(close!==a.nearest){a.nearest=close;a.near=0}
     if(close>=0){
       a.near=g.v<2?a.near+dt:0
       if(a.near>1.4)select(close)
     }
     return
   }
   const e=a.event
   g.remain=hypot(g.goalX-g.x,g.goalZ-g.z)
   if(a.waiting){if(g.v<.8)return;a.waiting=false}
   if(a.gate===0){
     if(g.remain>17||g.walking)return
     a.gate=1;goal(g,a);g.notify?.('go');a.scoutTime=g.time;return
   }
   a.elapsed+=dt
   if(times(e)){
    record(g,a)
    if(a.id===2)raceRival(a)
    if(a.elapsed>e.gold*(a.id===2?1.37:2.35)){fail(a.id===2?'RIVAL WON':'TIME UP');return}
    if(g.remain<16&&!g.walking){
      if(a.gate*2+2>=e.path.length){finish(a.elapsed);return}
      a.lastGate=a.gate++;a.lastTime=a.elapsed;goal(g,a);g.notify?.('lap')
    }
   }else if(a.id===4){
    if(g.remain<13){
      if(g.v<110/3.6||g.walking)fail('UNDER 110 KM/H')
      else {crime(g,'SPEED CAMERA',1.3);finish(g.v*3.6)}
    }
   }else if(a.id===5){
    if(g.remain<126&&abs(g.slipAngle)>.105&&!g.hit&&!g.walking)a.points+=dt*abs(g.slipAngle)*g.v*13
    if(a.elapsed>=35){if(a.points>=150)finish(a.points);else fail('UNDER 150 PTS')}
   }else if(a.id===9){
    if(g.remain<14){
      a.active=false;a.heisting=true;g.job=0;prep(g);g.mode='Heist';g.heat=true
      tell(g,'SCOUTED   /   ACQUIRE THE TAKE')
    }
   }else if(e.kind==='Photo'){
    if(a.photoTaken)finish(a.elapsed)
   }else{
    a.hold=g.remain<14&&g.v<1.5?a.hold+dt:0
    if(a.hold>(a.id===3?3:4))finish(a.elapsed)
   }
 }
 function cycle(){
   if(g.meet?.active||g.mode==='Heist'&&g.phase===1)return
   for(let i=1;i<=events.length;i++){
    const k=(a.selected+i)%events.length
    if(select(k)){tell(g,'GPS   /   '+a.event.name.toUpperCase());break}
   }
 }
 function dispose(){
   if(a.panel){a.panel.onclose=a.panel.onclick=a.panel.onkeydown=null;a.panel.remove();a.panel=null}
 }
 Object.assign(a,{step,cancel,select,retry,fail,photo,heist,dispose,respray:()=>respray(g),menu:()=>show(g,a)})
 g.gpsNext=cycle
}
export function cityMap(c,s,g){
 const a=g.activity
 if(g.mode!=='Cruise'||g.meet?.active)return
 if(a.active){
  c.beginPath();c.moveTo(g.x,g.z)
  if(abs(g.x-round(g.x/132)*132)<abs(g.z-round(g.z/132)*132)){
   c.lineTo(round(g.x/132)*132,round(g.goalZ/132)*132);c.lineTo(g.goalX,round(g.goalZ/132)*132)
  }else{
   c.lineTo(round(g.goalX/132)*132,round(g.z/132)*132);c.lineTo(round(g.goalX/132)*132,g.goalZ)
  }
  c.lineTo(g.goalX,g.goalZ);c.strokeStyle='#5bfcff';c.lineWidth=2.8/s;c.stroke()
  c.fillStyle='#fff';c.beginPath();c.arc(g.goalX,g.goalZ,5/s,0,2*PI);c.fill()
 }else{
  for(let i=0;i<events.length;i++){
   if(a.cool[i]>0)continue
   const p=events[i].path
   c.fillStyle=i===9?'#ff5c44':i<3?'#fcba47':'#6edbff'
   c.fillRect(p[0]-2.4/s,p[1]-2.4/s,4.8/s,4.8/s)
  }
 }
}
export function cityHud(c,W,H,g,touch){
 const a=g.activity,p=g.patrol,stars=g.place
 const ambient=a.nearest>=0&&!a.active&&g.mode==='Cruise'&&!g.meet?.active
 if(g.garage||g.photo||!a.active&&!ambient&&!stars)return
 c.save()
 const small=W<530,w=min(W-28,small?276:324)
 const x=small?(W-w)*.5:14,top=small?84:H<470?70:105
 c.font='700 15px "Barlow Condensed",Arial';c.textAlign='left'
 let y=top
 if(a.active||ambient){
  const e=ambient?events[a.nearest]:a.event
  c.fillStyle='#030b18eb';c.fillRect(x,y,w,53);c.fillStyle='#60e9fa';c.fillRect(x,y,3,53)
  const time=a.elapsed.toFixed(1)+' s'
  const stat=ambient?'':a.waiting?'Accelerate':a.gate===0?'Start':a.id===5?round(a.points)+' pts · '+round(35-a.elapsed)+' s':a.hold>0?'Hold '+a.hold.toFixed(1)+' s':time
  c.fillText(e.name.toUpperCase()+'   /   '+(ambient?'Stop to join':stat),x+10,y+19,w-20)
  c.font='600 13px Barlow,Arial';c.fillStyle='#fff'
  const hint=ambient?e.tip:a.waiting?e.tip:a.gate===0?'Drive to the start':times(e)?'Gate '+min(a.gate,e.path.length/2-1)+' of '+(e.path.length/2-1):e.tip
  c.fillText(hint+(ambient?'':'  ·  '+round(g.remain)+' m'),x+10,y+40,w-20);y+=56
 }
 if(stars){
  c.fillStyle='#120f1bed';c.fillRect(x,y,w,35)
  c.font='700 14px "Barlow Condensed",Arial';c.fillStyle='#ff774e'
  const state=g.capture>.01?'Pinned '+round(g.capture*100)+'%':p.safe||p.state+(g.spotted?'':' '+max(0,g.escapeAfter-g.calm).toFixed(1)+' s')
  c.fillText('★★★★★'.slice(0,stars)+'   /   '+state+(p.projector?'   •   Searchlight':''),x+10,y+22,w-20)
  c.fillStyle='#ff6450';c.fillRect(x,y+32,w*(g.capture||min(1,g.calm/g.escapeAfter)),3)
 }
 c.restore()
}

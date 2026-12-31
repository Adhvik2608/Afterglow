import {relayMotion} from './relay-motion.js'
import {drawNames} from './convoy-labels.js'
import {shareCity} from './shared-city.js'
import {heightAt,grade} from './terrain.js'
import {routeHeight} from './infrastructure.js'
import * as T from 'three'
import {shell,vtx,frag,riderState} from './roam-cars.js'
import {missionMode,roster} from './sandbox.js'
import {cruiseStart,createRally,targetRally,travelToRally,rallyHUD,rallyMap} from './net-rally.js'
import {request} from './live-wire.js'
import {replicas,dropZone,crewStrip,callsigns,crewColours} from './net-crew.js'
import {PeerPool,ConvoyDecoder,encodePose,encodeFoot,encodeVehicleY} from './net-state.js'
import net from './netcode.json' with {type:'json'}

const R=net.convoy
// A queued upload can spend most of the last round trip before arriving.
// On short links leave the full server gate after the response. On slower
// links a conservative fraction of sustained travel covers the same gap.
export function nextConvoyPoll(elapsed,rtt){
 const travel=Math.min(elapsed,rtt||0)
 return Math.max(9,90-Math.max(0,travel-120)*.48,1000/R.sendHz-elapsed)
}
// Use the indicated level at a crossing, never the overhead deck by default.
function support(x,z,y){
  return routeHeight(x,z,y)??heightAt(x,z)
}
const mapTints=crewColours.map(colour=>'#'+colour.toString(16))
const modes=['Cruise','Heist','Meet','Drag','Drift']
const hints=[
 'Share traffic, pedestrians and shops across 25 districts. Follow the host or travel to the meeting point.',
 'Midnight Relay · 2–4 players. Scout the exchange, link the vault on foot, then deliver the cases together. Beat 45 s on the getaway for Gold. Each driver at the drop earns $8,500.',
 'Park along Neon Row. Share a code to invite drivers. Watch for other drivers and parked cars.',
 'Launch north on Docklands. Keep straight for 402 m. Reset to line up again.',
 'Hold Space through a fast turn. Score points for sideways distance. Compare totals with the room.'
]
const coastHint='Coast to coast · 2–4 players. Link the vault, race east to Ocean Drive, cross Mistral Hills and stop at Star Tide Pier. Gold in 6 min, Silver in 9 min. Each finisher earns $42,500.'
const panelHTML=`
<style>
#convoyPanel{width:min(480px,94vw);max-height:93dvh;padding:clamp(17px,4vmin,28px);border:1px solid #829dba55;border-top:3px solid var(--orange);
 background:linear-gradient(150deg,#152235,#080e18 70%);color:#f7fafc;border-radius:5px;box-shadow:0 24px 80px #0009}
#convoyPanel [hidden]{display:none!important}
#convoyPanel::backdrop{background:#030913b3}
#convoyPanel small{color:#ff8653;font:700 12px Barlow,sans-serif;letter-spacing:.18em}
#convoyPanel header{display:flex;align-items:center;justify-content:space-between;margin:6px 0 17px;font:italic 800 34px/1 var(--display);text-transform:uppercase}
#convoyPanel button{background:#1d2b40;min-height:42px;border-radius:3px;padding:0 12px;color:#fff;font:700 17px/1 var(--display);text-transform:uppercase}
#convoyPanel button:hover,#convoyPanel button[aria-pressed=true]{background:#324760;color:#ff9966}
#convoyPanel header button{font:500 27px/1 Barlow}
#convoyPanel button[data-main]{background:var(--orange);color:#100c08;width:100%;font-size:19px}
#convoyPanel button[data-main]:hover{background:#ff8440}
#convoyPanel button:disabled{opacity:.4;cursor:wait}
#convoyPanel nav{display:grid;grid-template-columns:repeat(5,1fr);gap:4px}
#convoyPanel nav button{padding:0 2px;font-size:clamp(12px,3.3vw,16px)}
#convoyPanel p{margin:12px 0;line-height:1.35;font-size:15px;color:#c4d1e3}
#convoyPanel input{flex:1;min-width:0;padding:8px;font:14px monospace;user-select:text;-webkit-user-select:text;background:#080e18;color:white;border-radius:3px;border:1px solid #8196b060}
#convoyPanel .roomRow{display:flex;gap:6px;margin:10px 0}
#convoyPanel .roomRow button{flex:1}#convoyPanel input+button{flex:none!important}
#convoyPanel .rallyPanel{padding:10px 12px 1px;margin:12px 0;border-left:3px solid #ffbe68;background:#18273b}
#convoyPanel .rallyPanel .roomRow{margin:8px 0}
#convoyPanel .rallyPanel strong{display:block;color:#ffcc87;font-size:14px}
#convoyPanel .rallyPanel button{background:#263b54;font-size:clamp(13px,3.9vw,16px);padding:0 6px;line-height:1.1}
#convoyPanel [role=status]{display:block;color:#77e9ff;font-size:14px;line-height:1.5}
#convoyPanel .convoyFoot{position:static;display:block;border-top:1px solid #b6ccfa22;margin-top:14px;padding-top:14px;color:#b3c0d4;font-size:13px}
#convoyPanel .convoyFoot button{display:block;width:100%;margin-top:12px}
</style>
<small><span data-label>VESPER BAY &nbsp; / &nbsp; 60 SEATS</span></small>
<header>Convoy <button data-action="close" aria-label="Close convoy panel">×</button></header>
<label class="roomRow" style="align-items:center">Driver name <input data-nick maxlength="20" aria-label="Driver name" placeholder="Use character name" autocomplete="off"></label>
<section data-panel="lobby">
<nav aria-label="Convoy type">${modes.map((m,i)=>'<button data-mode="'+i+'">'+m+'</button>').join('')}</nav>
<div data-heist-routes hidden role="group" aria-label="Host getaway route" class="roomRow">
<button data-route="relay" aria-pressed="true">Midnight Relay</button>
<button data-route="coast" aria-pressed="false">Coast to coast · 15.8 km</button>
</div>
<p data-guide></p>
<button data-action="create" data-main>Create convoy</button>
<div class="roomRow"><input aria-label="Convoy code" placeholder="Paste convoy code" maxlength="320" autocomplete="off" autocorrect="off" spellcheck="false"><button data-action="join">Join</button></div>
<button hidden data-action="resume">Resume private room</button>
</section>
<section data-panel="active" hidden>
<p data-info></p>
<div class="rallyPanel" hidden>
  <strong data-rally></strong>
  <div class="roomRow">
    <button data-action="pin">Set meeting point</button>
    <button data-action="guide">Show heading</button>
    <button data-action="travel">Travel to host</button>
  </div>
</div>
<div class="roomRow" data-share><input readonly aria-label="Private convoy invite link"><button data-action="copy">Copy link</button></div>
<button data-action="close" data-main>Back to drive</button>
<div class="roomRow" data-code><input readonly aria-label="Room code"><button data-action="code">Copy code</button></div>
<div class="roomRow"><button data-action="reset">Line up</button><button data-action="leave">Leave convoy</button></div>
</section>
<span role="status" aria-live="polite"></span>
<div class="convoyFoot">Private rooms last one hour. Anyone with a code can join. Share it only with trusted drivers. Leaving as host closes the room.
<button data-action="demo">Local benchmark · 60 cars</button>
</div>`

// The fallback shares one car silhouette and a motorcycle. Higher profiles instance by
// body family, sharing the paint program, shadow pass and marker geometry.
export function convoyFleet(scene,tier){
  const uniforms={day:{value:0},heat:{value:0},wing:{value:0},damage:{value:0}}
  const mat=new T.ShaderMaterial({side:T.DoubleSide,defines:{CONVOY:1},vertexShader:vtx,fragmentShader:frag,uniforms})
  const shapes=tier>0?['bridge','vintage','wedge','formula','bike','suv','van','pickup','sedan','coupe']:['bridge','bike']
  const aliases={arrow:'wedge',muscle:'sedan',hydraulic:'vintage',tuner:'coupe',dune:'pickup',atlantic:'vintage'}
  const fleet=[],groups=new Uint8Array(roster.length)
  for(let i=0;i<groups.length;i++)groups[i]=Math.max(0,shapes.indexOf(aliases[roster[i].shape]||roster[i].shape))
  const tilt=new T.Euler(),up=new T.Vector3(0,1,0),rot=new T.Quaternion(),m=new T.Matrix4(),s=new T.Vector3(),p=new T.Vector3(),rgb=new T.Color()
  const flat=new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),-Math.PI*.5)
  for(const shape of shapes){
    const geo=shell(2,shape)
    geo.setAttribute('axleState',new T.InstancedBufferAttribute(new Float32Array(R.capacity*3),3))
    geo.setAttribute('attitude',new T.InstancedBufferAttribute(new Float32Array(R.capacity*2),2))
    geo.setAttribute('bodyWear',new T.InstancedBufferAttribute(new Float32Array(R.capacity*4),4))
    geo.setAttribute('scratches',new T.InstancedBufferAttribute(new Float32Array(R.capacity*4),4))
    geo.setAttribute('state',new T.InstancedBufferAttribute(new Float32Array(R.capacity*2),2))
    const mesh=new T.InstancedMesh(geo,mat,R.capacity)
    mesh.setColorAt(0,rgb);fleet.push(mesh)
  }
  // Shared ground quads combine soft contact shadows, rear lamp streaks
  // and front pools. No dynamic lights or separate reflection draw.
  const shadow=new T.InstancedMesh(new T.PlaneGeometry(3.9,9),new T.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms:{rain:{value:0}},
    vertexShader:'varying vec2 loc;void main(){ loc=uv-.5;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.); }',
    fragmentShader:`
      varying vec2 loc;
      uniform float rain;
      void main(){
        vec2 q=abs(loc);
        float foot=1.-smoothstep(.19,.46,max(q.x,q.y*1.16));
        float lamp=max(0.,1.-abs(q.x-.174)*8.5);
        float streak=lamp*lamp*(1.-smoothstep(.22,.49,q.y))*smoothstep(.18,.26,q.y)*(.28+.65*rain);
        vec3 c=loc.y<0.?vec3(.96,.008,.018):vec3(.15,.44,.68);
        gl_FragColor=vec4(c*streak,max(.88*foot,streak));
        #include <colorspace_fragment>
      }`
  }),R.capacity)
  const pins=new T.InstancedMesh(new T.OctahedronGeometry(.19),new T.MeshBasicMaterial(),R.capacity)
  pins.setColorAt(0,rgb)
  const meshes=[...fleet,shadow,pins]
  let walkers=null,zone=null
  for(const mesh of meshes){
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);mesh.frustumCulled=false;mesh.visible=false;scene.add(mesh)
  }
  function draw(pool,g,q,demo){
    if(g.coop?.active&&!zone)zone=dropZone(scene,g.coop.route)
    if(zone)zone.update(g.coop,g.time)
    if(walkers)walkers.reset()
    let n=0,markers=0,remoteWalkers=0
    uniforms.day.value=g.day||0
    shadow.material.uniforms.rain.value=g.rain||0
    for(let i=0;i<fleet.length;i++)fleet[i].count=0
    const radius=q.level===0&&!demo?105:R.aoiMetres
    pool.reconcile(g.x,g.z,radius,q.level===0)
    for(let i=0;i<pool.list.length;i++){
      const car=pool.list[i]
      if(!pool.rendered[i])continue
      if(!demo)pins.setColorAt(markers,rgb.setHex(car.flags&8?0xffbe65:g.coop?.active?crewColours[i]:0x58fcff))
      if(car.walk){
        if(!(car.flags&8)){
          if(!walkers)walkers=replicas(scene,tier)
          walkers.draw(car,g)
        }
        pins.setMatrixAt(markers++,m.makeTranslation(car.wx,(car.floorY??heightAt(car.wx,car.wz))+car.wy+2.28,car.wz))
      }
      if((g.x-car.x)**2+(g.z-car.z)**2>radius**2){
        if(car.walk)remoteWalkers++
        continue
      }
      const model=car.id,group=groups[model]||0,body=fleet[group],index=body.count++
      const w=model===25?.35:1,h=model===24?1.64:model===22||model===23||model===30?1.3:model===20?.85:1
      const length=model===25?.52:model===24||model===23||model===30?1.13:1
      const deck=routeHeight(car.x,car.z,car.vehicleY),ground=deck??heightAt(car.x,car.z)
      const base=car.vehicleY??ground
      if(Math.abs(base-ground)<.4&&ground){
        const x=car.x,z=car.z,dx=Math.sin(car.a),dz=-Math.cos(car.a)
        const rise=deck===null?grade(x,z,dx,dz):(support(x+dx,z+dz,base)-support(x-dx,z-dz,base))*.5
        const bank=deck===null?grade(x,z,-dz,dx):(support(x-dz,z+dx,base)-support(x+dz,z-dx,base))*.5
        rot.setFromEuler(tilt.set(Math.atan(rise),-car.a,Math.atan(bank),'YXZ'))
      }else rot.setFromAxisAngle(up,-car.a)
      body.setMatrixAt(index,m.compose(p.set(car.x,base,car.z),rot,group?s.set(1,1,1):s.set(w,h,length)))
      body.setColorAt(index,rgb.setHex(car.rgb))
      body.geometry.attributes.state.setXY(index,car.flags&1,shapes[group]==='bike'?riderState(car.v,car.walk):0)
      const attrs=body.geometry.attributes,bike=shapes[group]==='bike'
      attrs.axleState.setXYZ(index,car.wheelPhase||0,car.walk?0:car.swivel||0,bike?-.793:1.446)
      attrs.attitude.setXY(index,car.walk?0:(car.lean||0)*(bike?-.043:.0039),car.walk?0:car.dive||0)
      for(let j=0;j<4;j++){
        attrs.bodyWear.array[index*4+j]=((car.wear>>>(j*8))&255)/255
        attrs.scratches.array[index*4+j]=((car.scars>>>(j*8))&255)/255
      }
      rot.multiply(flat)
      shadow.setMatrixAt(n,m.compose(p.set(car.x,ground+.027,car.z),rot,s.set(w,length,1)))
      if(!demo&&!car.walk)pins.setMatrixAt(markers++,m.makeTranslation(car.x,base+h*1.4+.62,car.z))
      n++
    }
    shadow.count=n;pins.count=markers
    if(markers)pins.instanceColor.needsUpdate=true
    if(walkers)q.instances+=walkers.finish()
    for(let i=0;i<meshes.length;i++){
      const mesh=meshes[i]
      mesh.visible=mesh.count>0
      if(!mesh.visible)continue
      mesh.instanceMatrix.needsUpdate=true
      if(i<fleet.length)mesh.geometry.attributes.attitude.needsUpdate=mesh.geometry.attributes.axleState.needsUpdate=mesh.geometry.attributes.bodyWear.needsUpdate=mesh.geometry.attributes.scratches.needsUpdate=mesh.instanceColor.needsUpdate=mesh.geometry.attributes.state.needsUpdate=true
    }
    q.instances+=n
    return n+remoteWalkers
  }
  function dispose(){
    for(const mesh of meshes){scene.remove(mesh);mesh.dispose();mesh.geometry.dispose()}
    walkers?.dispose();zone?.dispose()
    mat.dispose();shadow.material.dispose();pins.material.dispose()
  }
  return {draw,dispose}
}

export function meetWorld(scene,g){
  const peers=new PeerPool(),decoder=new ConvoyDecoder(),frame=new Array(R.fields.length).fill(0)
  const rally=createRally()
  const foot=new Array(R.onFoot.length).fill(0)
  const coop=g.coop={active:false,route:'relay',goalX:0,goalZ:31,title:'Scout the exchange',hint:'Stop two cars in the ring',stage:0,radius:15,count:1,ready:0,progress:0,paid:false}
  const storageKey='afterglow-live-seat-v1'
  let quick=false,arrive=false
  let invite='',savedRoom=null
  if(typeof location!=='undefined'){
    const params=new URLSearchParams(location.search)
    quick=params.get('go')==='1'
    try{g.netName=localStorage.getItem('vesper.driverName')?.slice(0,20)||''}catch{}
    const code=params.get('join')||''
    if(/^[a-f0-9]{32}$/.test(code))invite=code
    try{
      const record=JSON.parse(sessionStorage.getItem(storageKey))
      if(record?.expires>Date.now()&&Date.now()-record.time<R.reconnectGraceMs)savedRoom=record
    }catch{}
  }
  let getaway='relay',lateJoin=false
  let panel=null,seat=null,seq=0,closed=false,handle=0,busy=false,selected=0,demo=false
  let count=0,ping=0,best=0,score=0,run=0,leader=-1,failures=0,nonce=0
  let pendingSync=null,model=null,oldDensity=0,nearby=0,tier=0
  const motion=relayMotion(g,peers,()=>seat)
  const find=selector=>panel.querySelector(selector)
  function status(t){if(panel)find('[role=status]').textContent=t}
  function choose(index){
    selected=index
    const mode=seat?.kind||modes[selected]
    find('[data-label]').textContent='VESPER BAY    /    '+(mode==='Heist'?'2–4 CREW':'60 SEATS')
    find('[data-action=create]').textContent=mode==='Heist'?'Create co-op heist':'Create convoy'
    const tabs=panel.querySelectorAll('[data-mode]')
    for(let i=0;i<tabs.length;i++)tabs[i].setAttribute('aria-pressed',String(i===index))
    const joining=!!find('[data-panel=lobby] input').value.trim()
    find('[data-heist-routes]').hidden=mode!=='Heist'||!!seat||joining||demo
    for(const button of panel.querySelectorAll('[data-heist-routes] button')){
      button.setAttribute('aria-pressed',String(button.dataset.route===getaway))
      button.disabled=busy
    }
    find('[data-guide]').textContent=mode==='Heist'?joining?'Joining a crew uses the route chosen by the host.':getaway==='coast'?coastHint:hints[index]:hints[index]
  }
  function result(){
    if(demo)return '59 parked cars + your car. Press P for frame times and draw calls.'
    if(!seat)return (location.protocol==='file:'||location.hostname==='adhvik2608.github.io')?'Online rooms need the Afterglow server. Local benchmark is available here.':''
    if(failures)return 'Reconnecting… Local driving remains active.'
    if(coop.active)return count<2?'Waiting for a teammate · send the invite link':count+' / 4 players   ·   '+coop.title+'   ·   '+ping+' ms'
    const info=count+' / 60 drivers  ·  '+nearby+' nearby  ·  Server '+ping+' ms'
    return info+(g.shared?.link.active?'  ·  '+g.shared.link.summary:'  ·  Relay')+(g.shared?.stamp?'  ·  Shared streets':'')+(best?'  ·  Best '+format(best)+(leader===seat.seat?' (you)':''):'')
  }
  function format(n){return seat?.kind==='Drag'?(n*.001).toFixed(2)+' s':n+' pts'}
  function refreshRally(){
    const box=find('.rallyPanel')
    box.hidden=seat?.kind!=='Cruise'
    if(box.hidden)return
    const host=seat.seat===0,ready=rally.active&&performance.now()-rally.seen<3500
    const pin=find('[data-action=pin]'),travel=find('[data-action=travel]'),guide=find('[data-action=guide]')
    pin.hidden=!host;pin.disabled=!!rally.pending
    pin.textContent=rally.pending?'Updating…':rally.pinned?'Clear meeting point':'Set meeting point'
    travel.hidden=host&&!rally.pinned
    travel.disabled=!ready||!!g.room||g.mode!=='Cruise'
    travel.textContent=rally.pinned?'Travel to pin':'Travel to host'
    guide.hidden=host&&!rally.pinned
    guide.textContent=rally.guide?'Hide heading':'Show heading'
    guide.setAttribute('aria-pressed',String(rally.guide))
    find('[data-rally]').textContent=ready?rally.target+'   /   '+rally.where+'   ·   '+Math.round(Math.hypot(rally.x-g.x,rally.z-g.z))+' m':
      host?'Invite the crew to your current location':'Waiting for the host’s position…'
  }
  function show(){
    const active=!!seat||demo
    find('[data-panel=lobby]').hidden=active
    find('[data-panel=active]').hidden=!active
    find('.convoyFoot').hidden=active
    find('[data-share]').hidden=demo
    find('[data-code]').hidden=demo
    find('[data-code] input').value=seat?.code||''
    find('[data-share] input').value=seat?location.origin+location.pathname+'?join='+seat.code+'&mode='+seat.kind+'&go=1':''
    find('[data-action=resume]').hidden=!savedRoom||busy||Date.now()-savedRoom.time>=R.reconnectGraceMs
    find('[data-action=reset]').textContent=coop.active?'Regroup':'Line up'
    find('[data-panel=active] button[data-main]').textContent=coop.active?'Enter the city':'Back to drive' 
    find('[data-info]').textContent=demo?'Local meet · Neon Row':seat?seat.kind+'  /  '+(coop.active?callsigns[seat.seat]:seat.seat?'Driver '+(seat.seat+1):'Host')+'. '+(seat.route==='coast'?coastHint:hints[modes.indexOf(seat.kind)]):''
    find('[data-action=leave]').textContent=demo?'End test':seat?.seat===0?'Close room':'Leave convoy'
    const buttons=panel.querySelectorAll('[data-action=create],[data-action=join],[data-action=demo]')
    for(const b of buttons)b.disabled=busy||(b.dataset.action!=='demo'&&(location.protocol==='file:'||location.hostname==='adhvik2608.github.io'))
    choose(selected)
    refreshRally()
    status(busy?'Connecting…':result())
  }
  function menu(kind,direct=false){
    if(closed)return
    if(modes.includes(kind))selected=modes.indexOf(kind)
    if(!panel){
      panel=document.createElement('dialog')
      panel.id='convoyPanel';panel.setAttribute('aria-label','Online convoy');panel.innerHTML=panelHTML
      document.body.appendChild(panel)
      const name=find('[data-nick]')
      name.value=g.netName||''
      name.addEventListener('input',()=>{
        g.netName=name.value.replace(/[\x00-\x1f\u202a-\u202e\u2066-\u2069]/g,'').trim()
        try{localStorage.setItem('vesper.driverName',g.netName)}catch{}
      })
      panel.addEventListener('click',click)
      find('[data-panel=lobby] input').addEventListener('input',()=>choose(selected))
      panel.addEventListener('keydown',e=>{
        e.stopPropagation()
        if(e.code==='Enter'&&e.target===find('[data-panel=lobby] input')&&!seat&&!demo&&!busy)connect(false)
      })
      panel.addEventListener('close',()=>{g.netMenu=g.garage=false})
    }
    if(invite&&!seat){
      find('[data-panel=lobby] input').value=invite
      invite=''
    }
    if(direct){
      const resume=savedRoom?.code===find('[data-panel=lobby] input').value
      if(resume){show();find('[data-action=resume]').click()}
      else connect(direct===2,true)
      return
    }
    show();g.netMenu=g.garage=true
    if(!panel.open)panel.showModal()
  }
  async function click(e){
    const b=e.target.closest('button')
    if(!b)return
    if(b.dataset.mode!=null){if(!busy)choose(+b.dataset.mode);return}
    if(b.dataset.route){
      if(!busy&&!seat&&!demo&&modes[selected]==='Heist'){
        getaway=b.dataset.route==='coast'?'coast':'relay'
        choose(selected)
      }
      return
    }
    switch(b.dataset.action){
      case 'close':panel.close();break
      case 'create':case 'join':await connect(b.dataset.action==='create');break
      case 'demo':
        if(busy||demo||seat)return
        oldDensity=g.density;g.density=0;demo=true;peers.showMeet(roster)
        startLine();panel.close();break
      case 'reset':startLine();panel.close();break
      case 'pin':
        if(seat?.kind!=='Cruise'||seat.seat!==0||rally.pending)return
        rally.pending=rally.pinned?-1:1
        if(rally.pending===1)rally.guide=true
        refreshRally();break
      case 'guide':
        rally.guide=!rally.guide;refreshRally();break
      case 'travel':
        if(seat?.kind!=='Cruise')return
        if(travelToRally(g,rally,seat.seat,performance.now()))panel.close()
        else status('Return to open streets and wait for a fresh location.')
        break
      case 'resume':
        if(savedRoom&&!seat&&!busy&&Date.now()-savedRoom.time<R.reconnectGraceMs){
          seat=savedRoom;g.shared=shareCity(g,seat.seat,peers,seat);seq=(seat.seq||0)+48;failures=0;count=1
          startLine()
          if(Number.isFinite(seat.x)&&Number.isFinite(seat.z)&&Number.isFinite(seat.a)){
            g.x=seat.x;g.z=seat.z;g.a=seat.a
            g.groundY=g.vehicleY=support(g.x,g.z,Number.isFinite(seat.vehicleY)?seat.vehicleY:0)
            g.resetStreet?.()
          }
          coop.paid=!!seat.paid
          show();handle=setTimeout(tick,130)
        }
        break
      case 'code':case 'copy':
        if(!seat)return
        const input=find(b.dataset.action==='copy'?'[data-share] input':'[data-code] input')
        try{await navigator.clipboard.writeText(input.value);b.textContent='Copied'}
        catch{input.focus();input.select();b.textContent='Select & copy'}
        break
      case 'leave':leave();show();break
    }
  }
  function startLine(){
    if(scene&&!model)model=convoyFleet(scene,tier)
    const mode=seat?.kind
    if(mode==='Heist'){coop.active=true;coop.seat=seat.seat;coop.members=1<<seat.seat;coop.route=seat.route==='coast'?'coast':'relay'}
    missionMode(g,mode==='Drag'||mode==='Drift'?mode:'Cruise')
    if(mode==='Heist'&&coop.stage>=3){
      // Regroup at the previous gate, never at the live target.
      if(coop.route==='coast'&&coop.stage>=4){
        const gate=coop.stage
        g.x=(gate===4?2640:gate===5?-2640:-5346)+Math.floor(seat.seat/2)*6
        g.z=(gate===4?0:gate===5?-2640:-5148)+(seat.seat%2?-3.5:3.5)
        g.a=-Math.PI*.5
        g.resetStreet?.()
      }else{
        g.x=(coop.stage>=5?264:0)+(seat.seat%2?-3.5:3.5)
        g.z=(coop.stage===3?48:-132)+Math.floor(seat.seat/2)*6
        g.a=coop.stage===4?Math.PI*.5:0
      }
    }else if(seat&&mode==='Meet'){
      const row=seat.seat>>2,col=seat.seat%4
      g.x=col===0?-8:col===1?-4.5:col===2?4.5:8;g.z=76-row*6.1
    }else if(seat&&mode==='Drag')g.x=-264+(seat.seat%2?3:-3)
    else if(seat&&mode==='Cruise'){
      Object.assign(g,cruiseStart(seat.seat))
      g.vehicleY=g.groundY=support(g.x,g.z,0)
    }
    else if(seat){g.z+=Math.floor(seat.seat/2)*5.35;g.x+=seat.seat%2?-6.7:0}
    else if(demo)g.x=0
  }
  async function connect(host,direct=false){
    if(busy||seat||closed||demo)return
    let code=find('[data-panel=lobby] input').value.trim().toLowerCase()
    if(code.includes('?'))try{code=new URL(code).searchParams.get('join')||''}catch{}
    if(!host&&!/^[0-9a-f]{32}$/.test(code)){status('Paste a complete 32-character convoy code.');return}
    busy=true;show()
    const token=++nonce
    try{
      const room=await request(host?{action:'convoy.create',kind:modes[selected],route:modes[selected]==='Heist'?getaway:undefined}:{action:'convoy.join',code},9000)
      if(closed||nonce!==token){depart(room);return}
      seat=room;g.shared=shareCity(g,seat.seat,peers,seat);seq=0;count=1;failures=0
      lateJoin=!host&&seat.route==='coast' 
      // Starting a cruise in a remote district preserves the host's location.
      const spawnGuest=room.seat!==0&&Math.abs(g.x-3.6)<1&&Math.abs(g.z-87)<1
      if(room.kind==='Cruise'&&!spawnGuest&&g.mode==='Cruise'&&!g.activity?.active&&!g.place){
        if(scene)model=convoyFleet(scene,tier)
      }else startLine()
      find('[data-action=copy]').textContent='Copy link'
      find('[data-action=code]').textContent='Copy code'
      arrive=direct&&!host&&seat.kind==='Cruise'
      if(direct&&host){g.alert='CONVOY OPEN    /    F2 TO INVITE';g.alertTime=5}
      busy=false;show()
      if(direct)try{history.replaceState(null,'',find('[data-share] input').value)}catch{}
      remember();tick()
    }catch(e){if(!closed){busy=false;if(direct)menu();show();status(e.message)}}
  }
  function remember(){
    if(!seat)return
    try{
      const pose=g.walking?g.park:g
      sessionStorage.setItem(storageKey,JSON.stringify({...seat,x:pose.x,z:pose.z,a:pose.a,vehicleY:g.vehicleY,seq,time:Date.now(),paid:coop.paid}))
    }catch{}
  }
  async function tick(){
    const saved=seat
    if(!saved||closed)return
    const start=performance.now(),pin=rally.pending
    try{
      pendingSync=request({action:'convoy.sync',code:saved.code,seat:saved.seat,token:saved.token,
        codec:R.codec,levels:1,vehicleY:encodeVehicleY(g),base:decoder.base,frame:encodePose(frame,g,++seq),foot:encodeFoot(foot,g),paid:coop.paid,
        world:g.shared?.pack(),navigation:saved.kind==='Cruise'?1:0,pin},3200)
      const msg=await pendingSync
      if(saved!==seat||closed)return
      const now=performance.now()
      if(!decoder.apply(msg,peers,now))decoder.base=0
      else peers.walkers(msg.walk)
      g.shared?.receive(msg.world,now,now-start)
      if(saved.kind==='Cruise'){
        targetRally(rally,msg.rally,saved.seat===0,now)
        if(arrive&&rally.active){
          arrive=false
          if(Math.hypot(rally.x-g.x,rally.z-g.z)>36&&g.v<1)travelToRally(g,rally,saved.seat,now)
        }
        if(pin===rally.pending)rally.pending=0
        if(panel?.open&&(pin||seq%4===1||seq===2))refreshRally()
      }
      if(msg.job&&coop.active){
        if(coop.stage!==msg.job.stage)g.comms=msg.job.title+'. '+msg.job.hint
        Object.assign(coop,msg.job)
        coop.count=msg.count
        if(lateJoin){
          lateJoin=false
          if(coop.stage>=4)startLine()
        }
        if(coop.reward&&!coop.paid&&g.notify){
          g.notify('payday',coop.reward)
          coop.paid=true
          remember()
        }
      }
      if(seq%8===1)remember()
      failures=0
      count=msg.count;best=msg.best;leader=msg.leader;score=msg.score;run=msg.running
      ping=Math.round(ping?ping*.75+(now-start)*.25:now-start)
    }catch(e){
      if(saved!==seat||closed)return
      if(e.status===410||e.status===403||Date.now()>=saved.expires){
        leave(false);show();status(e.message);g.alert='CONVOY CLOSED';g.alertTime=3;return
      }
      failures++
    }
    if(panel?.open&&(!seq||seq%4===1||failures))status(result())
    handle=setTimeout(tick,failures?Math.min(3000,180*2**Math.min(5,failures)):nextConvoyPoll(performance.now()-start,ping))
  }
  function depart(room){
    fetch('/api/race',{method:'POST',keepalive:true,headers:{'Content-Type':'application/json'},
      body:JSON.stringify({action:'convoy.leave',code:room.code,seat:room.seat,token:room.token})}).catch(()=>{})
  }
  function leave(tell=true){
    if(seat&&!closed&&new URLSearchParams(location.search).get('join')===seat.code){
      try{history.replaceState(null,'',location.pathname)}catch{}
    }
    nonce++;clearTimeout(handle);g.shared?.dispose()
    // A faster leave request must not delete the seat under an in-flight
    // sync. Stop playback now and send the departure once that poll settles.
    if(seat&&tell){
      const room=seat,finish=()=>depart(room)
      if(pendingSync)pendingSync.then(finish,finish)
      else finish()
    }
    pendingSync=null
    if(demo&&g.density===0)g.density=oldDensity
    if(seat){
      try{sessionStorage.removeItem(storageKey)}catch{}
      savedRoom=null
    }
    rally.pending=0;rally.guide=true;targetRally(rally,null,false,0)
    lateJoin=false;getaway=coop.route='relay'
    coop.active=coop.paid=false;coop.elapsed=coop.link=coop.drivers=coop.members=coop.mask=0;coop.title='Scout the exchange';coop.hint='Stop two cars in the ring'
    coop.count=1;coop.goalX=coop.stage=coop.ready=coop.progress=0;coop.goalZ=31;coop.radius=15
    seat=null;demo=false;peers.reset();decoder.reset()
    if(model){model.dispose();model=null}
    best=score=run=count=ping=failures=nearby=0;leader=-1
  }
  function draw(t,q){
    tier=q?.level??0
    if(!seat&&!demo)return
    const now=performance.now();peers.sample(now)
    if(seat)motion.tick(now)
    if(model)nearby=model.draw(peers,g,q,demo)
    else{
      // The Canvas fallback receives the same interpolated poses, crew
      // state and invitations. It owns all geometry and camera projection.
      peers.reconcile(g.x,g.z,tier===0&&!demo?105:R.aoiMetres,tier===0)
      nearby=0
      for(let i=0;i<R.capacity;i++)nearby+=peers.rendered[i]
    }
  }
  function map(c,scale){
    if(!seat&&!demo)return
    c.fillStyle=demo?'#ffc093':'#54fafa'
    const w=(demo?2.5:5)/scale
    for(let i=0;i<R.capacity;i++){
      const p=peers.list[i]
      if(!demo)c.fillStyle=p.flags&8?'#ffbd68':coop.active&&i<4?mapTints[i]:'#54fafa'
      if(p.marker)c.fillRect((p.walk?p.wx:p.x)-w*.5,(p.walk?p.wz:p.z)-w*.5,w,w)
    }
    rallyMap(c,rally,scale)
  }
  function hud(c,W,H){
    if(!seat&&!demo||g.room)return
    if(seat)drawNames(c,g,W,H)
    if(coop.active){crewStrip(c,W,H,g,failures>0);return}
    c.save();c.font='700 13px "Barlow Condensed",sans-serif';c.textAlign='center'
    let line=demo?'LOCAL MEET   /   60 CARS':failures?'CONVOY   /   RECONNECTING':seat.kind.toUpperCase()+'   /   '+count+' OF 60'
    if(seat&&!failures&&W>560)line+=g.shared?.link.active?g.shared.link.turn?'   •   TURN':'   •   DIRECT':'   •   RELAY'
    if(seat&&run)line+='   /   '+format(run)
    else if(seat&&best)line+='   /   '+format(score)+'   •   BEST '+format(best)
    const w=c.measureText(line).width+20,y=H<470?62:W<620&&W<H?181:W<1050?105:21
    c.fillStyle='#041021dc';c.fillRect((W-w)*.5,y,w,23)
    c.fillStyle=demo?'#ffc093':'#66f8ff';c.fillText(line,W*.5,y+16)
    if(!failures)rallyHUD(c,rally,g,W,y+25)
    c.restore()
  }
  function exit(){remember()}
  function dispose(){
    motion.dispose();closed=true;g.netMenu=g.garage=false;leave();window.removeEventListener('pagehide',exit)
    if(panel){panel.close();panel.remove();panel=null}
    g.meet=null
  }
  window.addEventListener('pagehide',exit)
  g.meet={draw,hud,map,menu,dispose,peers,rally,quickHost(){menu('Cruise',2)},get active(){return demo||!!seat},get nearby(){return nearby}}
  if(invite)queueMicrotask(()=>menu(new URLSearchParams(location.search).get('mode'),quick))
  return g.meet
}

import {raceSuspension,raceRide,wake} from './race-chassis.js'
import {rushStep} from './rush.js'
import {steward} from './race-weekend.js'
import {contactPatch,wheelTorque} from './dynamics.js'
import {active,V,pt,yaw,bend,L,N,wrap,clamp,mix,seeded} from './circuit.js'
export * from './circuit.js'

export const stages=['','Finale','A real camera','Sparks','Spray','Reflections','Rain','Floodlights','Night','Sunset','A real track','Materials','Details','Real shapes','Textures','Light','3D','Pixel art','Wheels','Color','Base']
export const colors=[0xff4b0a,0x00e0df,0xffbd02,0x5672ff,0xf4f5f2,0xff2752,0x9df51b,0xac73ff]
export const drivers=['YOU','Y. KAI','E. FOX','T. PARK','O. SINHA','K. AOKI','N. VALE','A. CRUZ']
export const laps=3

// All distances are in metres. Cars have a longitudinal track coordinate and a
// signed lateral offset. The walls, tyre envelopes and cockpit use the same scale.
export const levels=['novice','racer','pro','elite','legend']
export const description={
 novice:'Early braking and plenty of passing room.',
 racer:'Quick launches and slipstream attacks.',
 pro:'Late braking and aggressive overtakes.',
 elite:'Tight defense and counterattacks on exit.',
 legend:'Qualifying pace. No easing off in the lead.'
}
export function tier(name){
 if(levels.includes(name))return name
 return name==='easy'?'novice':name==='high'?'legend':'pro'
}
const pace = {
 novice:{speed:66,grip:37,drive:17.3,braking:22.8,reaction:.164,lateral:5.9,launch:.54,defend:.08,pursuit:.00145,ease:.034,chase:.066,craft:0,spread:.97},
 racer:{speed:77,grip:48.4,drive:21,braking:29.7,reaction:.101,lateral:7.45,launch:.263,defend:.43,pursuit:.00113,ease:.022,chase:.048,craft:.24,spread:.88},
 pro:{speed:83.5,grip:55.5,drive:23.1,braking:33.4,reaction:.072,lateral:8.3,launch:.14,defend:.72,pursuit:.00087,ease:.012,chase:.029,craft:.49,spread:.8},
 elite:{speed:85.8,grip:57.9,drive:23.7,braking:35.2,reaction:.055,lateral:8.9,launch:.08,defend:.91,pursuit:.00036,ease:.003,chase:.012,craft:.78,spread:.62},
 legend:{speed:87,grip:59.93,drive:24.42,braking:36.85,reaction:.04,lateral:9.4,launch:.052,defend:1,pursuit:0,ease:0,chase:0,craft:1,spread:.42}
}
// Precompute speed envelopes from curvature. Work back from each apex to locate
// the braking point using v^2 = u^2 + 2as. A second pass covers the lap seam.
let envelopeRoute=null
const envelopes = new Map()
function reference(grip,braking){
  if(envelopeRoute!==active){envelopes.clear();envelopeRoute=active}
  const key=L+'|'+grip+'|'+braking
  if (envelopes.has(key)) return envelopes.get(key)
  const count=Math.ceil(L/3), dx=L/count
  const speed=new Float32Array(count), sign=new Int8Array(count)
  let next=100*100, dir=0
  for(let i=count*2-1;i>=0;i--){
    const j=i%count, k=bend(j*dx,12)
    let cap=clamp(grip/(Math.abs(k)+.00035),32*32,100*100)
    next+=2*braking*dx
    if(cap<=next){next=cap;dir=Math.sign(k)}
    speed[j]=Math.sqrt(next)
    sign[j]=dir
  }
  const item={speed,sign,rate:1/dx,count}
  envelopes.set(key,item)
  return item
}
function speedAt(ref,s){
  let f=wrap(s,L)*ref.rate,n=Math.floor(f)
  return mix(ref.speed[n],ref.speed[n+1===ref.count?0:n+1],f-n)
}
const delta=(s,t)=>{
  let gap=s-t
  if(gap>L*.5||gap< -L*.5)gap=wrap(gap+L*.5,L)-L*.5
  return gap
}

export function initRace(evo,p,difficulty='pro',city=false){
  if(!Object.hasOwn(pace,difficulty)) difficulty='pro'
  const spec=pace[difficulty]
  const rotorTemp=new Float32Array(4).fill(.28)
  return {
    chassis:raceSuspension(),draft:0,wake:0,manualGear:1,cut:0,tyreC:78,wear:0,driveFactor:1,stopFactor:1,city,evo,difficulty,route:active.id,drs:false,live:null,p:evo?20:p,s:0,x:-1.85,v:0,vx:0,turn:0,brake:0,throttle:0,
    boost:1,boosting:false,boostLock:false,slip:0,hit:0,shake:0,spark:0,sparkSide:0,
    time:-3.2,lapTime:0,lapStart:0,lastLap:0,bestLap:0,lap:1,place:8,finished:false,
    limit:100,corner:0,brakeHint:0,scrub:0,rotorTemp,onKerb:false,
    tourSteer:0,tourLine:0,
    advisory:[reference(52,29),reference(47,29)],
    target:[reference(spec.grip*1.112,spec.braking),reference(spec.grip,spec.braking)],
    grid:drivers.map((driver,i)=>({
      id:i,driver,s:i*8,x:i%2?1.85:-1.85,v:0,vx:0,turn:0,brake:0,
      offset:0,done:false,finish:null,boosting:false,slip:0,
      lane:i%2?1.85:-1.85,think:0,skill:[1,.936,.956,.973,.948,.993,.979,1][i],
      // Store projected traffic once per decision, then reuse it for all candidate lines.
      traffic:new Float64Array(7*6), count:0, mark:0, hold:0, defendX:0,
      switchback:0,exitLane:0,
      intent:[0,.58,.91,.75,.66,.98,.76,.86][i], ready:true,
      delay:spec.launch*(1.24-.055*i),reserve:1,pass:0,commit:0,prevV:0,
      rotorTemp:i?new Float32Array(4).fill(.28):rotorTemp,
    }))
  }
}

// Check both the route into a gap and the space available after the pass.
// Projection times are deliberately short: braking can change the order fast.
const lanes=[-5.8,-2.9,0,2.9,5.8]
function laneRisk(c,lane,spec){
  const dx=lane-c.x,rate=spec.lateral
  const x1=c.x+clamp(dx,-.26*rate,.26*rate)
  const x2=c.x+clamp(dx,-.62*rate,.62*rate)
  const t=c.traffic
  let score=0
  for(let k=0;k<c.count;k+=6){
    const gap=t[k],side=t[k+1],near=t[k+2],far=t[k+4]
    // Crossing the path of a car alongside is never a valid pass.
    if(Math.abs(gap)<6.8&&(c.x-side)*(lane-side)<0)score+=90
    if(near>-6.5&&near<12.5){
      const room=Math.abs(x1-t[k+3])
      if(room<2.62)score+=(2.62-room)*(near<6.5?14:3.2)
    }
    if(far>-6.8&&far<15.8){
      const room=Math.abs(x2-t[k+5])
      if(room<2.8)score+=(2.8-room)*(far<7?10:2.4)
    }
  }
  return score
}

function plan(g,c,spec){
  const d=c.s, k=bend(d+12,13), ahead=bend(d+49,18)
  const exit=bend(d+Math.max(60,c.v*1.18),17)
  // Vary the turn-in and apex according to how aggressively this driver attacks.
  const approach=bend(d+Math.min(25,8+c.v*.22),10)
  const inside=clamp(mix(k,approach,spec.craft)*(175+55*c.intent+162*spec.craft),-5.48,5.48)
  const setup=clamp(-ahead*91-exit*41,-3.35,3.35)
  let line=clamp(inside+setup*(1-Math.min(1,Math.abs(k)*68))*(1-.45*spec.craft),-5.45,5.45)
  const bias=(c.id%2?1:-1)*(.4+Math.sin(d*.017+c.id)*.42)*(1-.68*spec.craft)
  let pref=line+bias
  let leader=null,close=64,threat=null,behind=28
  let n=0
  const t=c.traffic
  for(let j=0;j<8;j++){
    const other=g.grid[j]
    if(other===c)continue
    const gap=delta(other.s,d)
    if(gap< -32||gap>65)continue
    const dv=other.v-c.v
    if(gap>0&&gap<close&&Math.abs(c.x-other.x)<2.72){
      close=gap;leader=other
    }else if(gap<0&&-gap<behind&&dv>-.7){
      behind=-gap;threat=other
    }
    if(gap>22&&gap+dv*.69>19||gap< -8&&gap+dv*.69< -8)continue
    t[n++]=gap;t[n++]=other.x
    t[n++]=gap+dv*.26;t[n++]=other.x+clamp(other.vx*.18,-1.05,1.05)
    t[n++]=gap+dv*.62;t[n++]=other.x+clamp(other.vx*.32,-1.85,1.85)
  }
  c.count=n
  const closing=leader?c.v-leader.v:0
  // If a defender covers the inside before the turn, carry momentum
  // around the outside, then aim for the exit once their rear is clear.
  if(spec.craft>.7&&leader&&close>9&&close<25&&c.switchback<=0&&
    Math.abs(ahead)>.009&&Math.abs(k)<.007&&ahead*leader.x>.017&&closing>-.3){
    c.switchback=clamp(48/Math.max(34,c.v)+.44,.78,1.5)
    c.exitLane=Math.sign(ahead)
  }
  const attackRange=14+spec.defend*4+c.intent*2+Math.max(0,closing)*.66
  if(leader&&close<attackRange&&closing> -1.65){
    // Look for the side with a clear escape route. Keep the current move
    // unless traffic blocks it. Prefer an inside line into a braking zone.
    let cost=Infinity,choice=0
    const center=leader.x+clamp(leader.vx*.16,-.67,.67)
    for(let side=-1;side<=1;side+=2){
      const x=center+side*3.04
      if(Math.abs(x)>6.38)continue
      const risk=laneRisk(c,x,spec)
      const value=risk+.35*Math.abs(x-c.x)+.31*Math.abs(x-line)
        +(c.pass&&c.pass!==side&&c.commit>0?5:0)
        -(ahead*side>.003?1.2*c.intent:0)
        +(c.switchback>.44&&side===c.exitLane?3.7:0)
      if(value<cost){cost=value;choice=side}
    }
    if(choice){
      c.pass=choice
      pref=clamp(center+choice*3.04,-6.15,6.15)
      c.commit=.36+.17*c.intent
    }
  }else if(c.commit>0){
    pref=c.lane
  }else{
    c.pass=0
    // Take one early defensive line per challenge. Do not follow a late
    // switch across the road or squeeze a car already alongside.
    if(!threat||behind>25)c.mark=0
    if(threat&&behind>9&&behind<23&&!c.mark&&Math.abs(threat.x-c.x)<4.2&&spec.defend>.2){
      c.mark=threat.id+1
      const dir=Math.abs(ahead)>.003?Math.sign(ahead):Math.sign(k)
      c.defendX=clamp(threat.x+dir*1.5,-4.8,4.8)
      c.hold=.46+spec.defend*.48
    }
    if(c.switchback>0&&c.switchback<=.44)pref=c.exitLane*3.9
    else if(c.hold>0&&behind>7)pref=mix(pref,c.defendX,spec.defend)
    else if(leader&&close>18&&close<30&&closing>0&&c.reserve<.74)
      pref=mix(pref,leader.x,.65*spec.defend)
  }
  let best=Infinity,choice=c.lane
  for(let i=-2;i<lanes.length;i++){
    const lane=i===-2?pref:i===-1?c.lane:lanes[i]
    const cost=Math.abs(pref-lane)+.29*Math.abs(c.lane-lane)+.1*Math.abs(c.x-lane)+laneRisk(c,lane,spec)
    if(cost<best){choice=lane;best=cost}
  }
  c.lane=choice
  c.think=spec.reaction*(.85+.04*c.id)
}

function driveRival(g,c,dt,spec,ref){
  if(g.time<c.delay)return
  c.think-=dt;c.commit-=dt;c.hold-=dt;c.switchback-=dt
  if(c.think<=0)plan(g,c,spec)
  const ahead=speedAt(ref,c.s+Math.max(3,c.v*spec.reaction*.6))
  const confidence=1-(1-c.skill)*spec.spread+(.012-.008*spec.craft)*Math.sin(c.id*13.7+g.time*.39)
  // A bounded response to race gaps keeps the field fighting, never teleporting.
  // Lap traffic is handled physically, independent of the full-race separation.
  const paceResponse=clamp((g.s-c.s)*(g.s>c.s?spec.pursuit:.00065),-spec.ease,spec.chase)
  let target=Math.min(ahead,spec.speed)*confidence*(1+paceResponse)
  let draft=0,challenged=false,blocked=false
  let vx=clamp((c.lane-c.x)*(2.6+.72*spec.craft),-spec.lateral,spec.lateral)
  for(let j=0;j<g.grid.length;j++){
    const other=g.grid[j]
    if(c===other)continue
    const gap=delta(other.s,c.s),dx=other.x-c.x,space=Math.abs(dx)
    if(gap< -7.3||gap>30)continue
    if(Math.abs(gap)<5.18&&space<2.85&&vx*dx>0){
      // Hold separation when two cars are running side-by-side.
      vx=Math.sign(dx)*Math.min(Math.abs(vx),Math.max(0,space-2.4)*4)
    }
    if(gap<=0){
      if(other.v>=c.v-.4)challenged=true
      continue
    }
    if(gap>5.2&&space<1.8&&gap<21)draft=1
    if(space<2.3){
      // The passing car can stay on the power if it will be clear by the
      // braking point. Retain a hard stopping margin for a blocked lane.
      const time=(gap-5.7)/Math.max(.1,c.v-other.v)
      const clearIn=Math.abs(c.lane-other.x)>2.8&&time>.25&&
        Math.abs(dx-clamp(c.lane-c.x,-spec.lateral*time*.72,spec.lateral*time*.72))>2.61
      if(clearIn&&gap>8.8)continue
      if(gap<15.5)blocked=true
      const room=Math.max(0,gap-5.95)
      const safe=Math.sqrt(other.v*other.v+2*38*room)
      target=Math.min(target,safe)
      if(gap<5.95)target=Math.min(target,Math.max(0,other.v-1.5))
    }
  }
  c.slip=draft
  if(draft&&!blocked&&inZone(c.s))target=Math.min(target+4,ahead)
  // Spend charge on clear exits and contested straights. Reserve enough
  // for one more pass, then release it on the final run to the line.
  const finish=L*laps-c.s
  const push=finish<c.v*(1.5+spec.craft)
  const open=push||speedAt(ref,c.s+c.v*.53)>c.v+5.2
  const fight=challenged||c.pass!==0||draft||c.hold>0||c.switchback>0
  // More experienced drivers carry a small reserve through the last
  // chicane and spend it on exit, rather than boosting into the brakes.
  const bank=spec.craft>=.7&&finish<390&&!push&&c.reserve<.20
  if(c.reserve>.22)c.ready=true
  if(c.reserve<.004)c.ready=false
  const deploy=fight||push||c.reserve>.73+(1-c.intent)*.22||c.boosting&&c.reserve>.47
  c.boosting=!bank&&!c.done&&!blocked&&spec.defend>.2&&c.v>47-22*spec.craft&&target>c.v-1.9&&open&&
    (c.ready||push&&c.reserve>.01)&&deploy
  if(c.done)target=Math.min(target,57)
  else if(c.boosting){
    target=Math.min(ahead*1.02,target+7.8*spec.defend)
    c.reserve=Math.max(0,c.reserve-dt*.34)
  }else c.reserve=Math.min(1,c.reserve+dt*(draft?.15:.033))
  let dv=clamp((target-c.v)*(4.1+1.3*spec.craft),-Math.max(32,spec.braking+2),Math.max(3,spec.drive*confidence-.201*c.v)+draft*1.45+(c.boosting?11:0))
  c.brake=clamp(-dv/22,0,1)
  c.v=clamp(c.v+dv*dt,0,94)
  const lowSpeed=clamp(.2+c.v*.24,.2,1)
  c.vx=mix(c.vx,vx*lowSpeed,1-Math.exp(-dt*12))
  c.turn=c.vx/spec.lateral
  c.x=clamp(c.x+dt*c.vx,-6.45,6.45)
  c.s+=dt*c.v*(1+clamp(c.x*bend(c.s)*.38,-.04,.04)-.018*Math.abs(c.turn))
}

function contact(g,closing,side,event){
  if(!(closing>1.25))return
  if(g.hit<=0){
    if(g.chassis)g.chassis.kick=-side*Math.min(.045,closing*.0028)
    g.shake=clamp(closing*.069,.08,.98)
    g.hit=clamp(.085+.025*closing,.12,.53)
    event('crash')
  }
  if(g.v>13){g.spark=clamp(.075+closing*.018,.09,.28);g.sparkSide=side}
}

function inZone(s){
  const list=active.zones
  if(!list.length)return false
  const lap=wrap(s,L)/L
  for(let i=0;i<list.length;i++)if(lap>list[i][0]&&lap<list[i][1])return true
  return false
}
function drivePlayer(g,dt,keys,settings,wet,event){
  g.drs=g.slip&&g.v>28&&inZone(g.s)
  const vertical=keys.has('KeyW')||keys.has('KeyS')?0:settings.touchY||0
  const cruise=settings.raceGas&&!keys.has('ArrowDown')&&!keys.has('KeyS')&&!keys.has('Space')&&vertical>=-.02&&!(settings.brake>.02)
  const throttle=cruise||keys.has('ArrowUp')||keys.has('KeyW')?1:clamp(Math.max(vertical,settings.throttle||0),0,1)
  const brake=keys.has('ArrowDown')||keys.has('KeyS')||keys.has('Space')?1:clamp(Math.max(-vertical,settings.brake||0),0,1)
  const keySteer=(keys.has('ArrowRight')||keys.has('KeyD')?1:0)-(keys.has('ArrowLeft')||keys.has('KeyA')?1:0)
  const steer=keySteer||clamp(settings.touchX||settings.steer||settings.mouse?.axis||0,-1,1)
  const boost=keys.has('ShiftLeft')||keys.has('ShiftRight')||keys.has('KeyX')
  if(!boost||g.boost>.15)g.boostLock=false
  g.boosting=boost&&!g.boostLock&&g.boost>0&&brake<.1
  g.boost=clamp(g.boost+dt*(g.boosting?-.31:g.slip?.146:.029),0,1)
  if(g.boost===0)g.boostLock=true
  g.brake=brake;g.throttle=g.boosting?1:throttle
  g.turn=mix(g.turn,steer,1-Math.exp(-dt*(wet?11:14)))
  const {s,x,v}=g
  const corner=g.corner=bend(s+4,12)
  // Aerodynamic load raises the lateral grip ceiling, with less hold in rain.
  const aero=Math.min(1.33,v*v/4900)
  g.draft+=(g.wake-g.draft)*(1-Math.exp(-dt*6))
  const grip=(1-g.chassis.loss)*((wet?39:44)+11.25*aero)*contactPatch(g,dt,wet,settings)*(g.stops&&wet!==(g.compound==='Wet')?(wet?.69:.85):1)
  // Share tire capacity between braking, drive and cornering. Aerodynamic
  // drag and coasting are external, so only wheel demand enters this split.
  const wheelDemand=g.throttle*(22.6-.235*v)+(g.boosting?16:0)
  const request=brake*g.stopFactor*(39+g.throttle*15)-g.driveFactor*wheelDemand
  const usage=clamp(request/grip,-.98,.98)
  const available=grip*Math.sqrt(1-usage*usage)
  const ratio=Math.abs(corner)*v*v/available
  const excess=Math.max(0,ratio-1)
  const ref=g.advisory[wet?1:0]
  g.limit=speedAt(ref,s+v*.23)
  g.brakeHint=v>g.limit+3&&v>40?ref.sign[Math.floor(wrap(s+v*.23,L)*ref.rate)]:0
  const off=Math.abs(x)>(active.info?active.trackWidth/2:6.97)
  const power=wheelTorque(g,settings,v,dt)*g.driveFactor*(g.throttle*(22.6-.235*v+g.draft*3.45)+(g.boosting?16:0)+(g.drs?4.3:0))
  const coast=(1-g.throttle)*(4+.037*v)
  const cornerLoss=excess*(settings.assist==='full'?44:32)+excess*excess*42
  const drag=coast+g.stopFactor*brake*(39+g.throttle*15)+cornerLoss+(off?13:0)
  g.v=clamp(v+dt*(power-drag),0,g.boosting?97:Math.max(g.drs?90:83,v-9*dt))
  const assist=settings.stm===false?1.08:settings.assist==='full'?.39:settings.assist==='off'?1:.79
  // Saturating tyre lateral response with understeer above the grip peak.
  const slip=ratio*.55, lateral=slip/(1+slip*slip)
  const slide=Math.sign(corner)*assist*(lateral*5.8+excess*14.5)
  g.scrub=clamp(excess*.91+Math.abs(g.vx)*.028+Math.abs(g.turn)*.19+(off?.34:0),0,1)
  const steerRate=clamp(4.35+.09*v,4,11.8)*Math.min(1,v*.17)
  const desired=clamp(g.turn*steerRate-slide,-16,16)
  const prevXSpeed=g.vx
  const command=(desired-g.vx)*(1-Math.exp(-dt*(wet?9:12)))
  // There is less lateral force left during trail braking on a wet apex.
  const lateralStep=dt*available*(off?.71:1)
  g.vx+=clamp(command,-lateralStep,lateralStep)
  g.x+=dt*g.vx
  raceRide(g.chassis,dt,s,g.x,v,(g.v-v)/dt,(g.vx-prevXSpeed)/dt+corner*v*v,active.info?active.trackWidth/2:6.97)
  g.roadShock=g.chassis.impact
  const shortcut=clamp(x*corner*.39,-.046,.046)
  g.s+=dt*g.v*(1+shortcut-.017*Math.abs(g.turn))
  g.hit=Math.max(0,g.hit-dt)
  g.shake=Math.max(0,g.shake-dt*2.7)
  g.spark=Math.max(0,g.spark-dt)
  g.onKerb=Math.abs(g.x)>6.93&&Math.abs(g.x)<7.85
  if(g.onKerb&&g.v>37&&wrap(g.s,4)<1.02){
    g.spark=.092;g.sparkSide=Math.sign(g.x);g.shake=Math.max(g.shake,.11)
  }
  if(Math.abs(g.x)>8.2){
    const side=Math.sign(g.x),into=Math.max(0,g.vx*side)
    contact(g,into,side,event)
    g.v=Math.max(0,g.v-into*.46)
    g.x=side*8.17
    if(into>0)g.vx= -side*into*.21
  }
  const player=g.grid[0]
  player.x=g.x;player.s=g.s;player.v=g.v;player.vx=g.vx
  player.turn=g.turn;player.brake=g.brake;player.boosting=g.boosting
}

function separate(g,event){
  const grid=g.grid
  g.slip=0;g.wake=0
  // Resolve side contacts horizontally and nose contacts along the course. Do
  // this after all drivers have advanced so ordering never decides an overtake.
  for(let pass=0;pass<2;pass++){
    for(let i=0;i<grid.length;i++){
      const a=grid[i]
      for(let j=i+1;j<grid.length;j++){
        const b=grid[j],gap=delta(b.s,a.s),dz=Math.abs(gap)
        const dx=b.x-a.x,space=Math.abs(dx),side=dx>0?1:-1
        if(!i&&!pass){
          if(gap>4&&gap<34)g.wake=Math.max(g.wake,wake(gap,space,Math.min(a.v,b.v)))
          if(gap>5.28&&gap<23&&space<2.22)g.slip=1
          if(dz<2.8&&space<2.78&&g.v>30&&Math.abs(a.v-b.v)>1.8){
            g.spark=.16;g.sparkSide=side
          }
        }
        // Remote humans are non-contact so a delayed packet cannot punt
        // a player off the road. Drafting and position changes still count.
        if(g.live&&(a.done||b.done||i===1||j===1||!g.live.host&&!g.live.ended&&i>0))continue
        if(dz>=5.25||space>=2.12)continue
        // Equal-mass impulse along the shallowest overlap. Separate
        // resting pairs without inventing a crash or damping both cars.
        if(5.25-dz<2.12-space){
          const rear=gap>0?a:b,front=gap>0?b:a
          const closing=Math.max(0,rear.v-front.v)
          if(!i&&!pass)contact(g,closing,side,event)
          // A driver waiting on the grid or in a pit box has auto hold.
          const held=front.v<.05&&front===grid[0]&&!g.throttle
          const impulse=Math.min(rear.v,closing*(held?1:.56))
          rear.v-=impulse;if(!held)front.v+=impulse
          rear.s-=5.25-dz
        }else{
          const n=(2.13-space)*side
          a.x-=n*.5;b.x+=n*.5
          const closing=Math.max(0,(a.vx-b.vx)*side)
          if(!i&&!pass)contact(g,closing,side,event)
          a.vx-=side*closing*.58;b.vx+=side*closing*.58
        }
      }
    }
  }
  for(let i=1;i<grid.length;i++)grid[i].x=clamp(grid[i].x,-7.6,7.6)
  const a=grid[0]
  g.v=a.v;g.s=Math.max(0,a.s);g.vx=a.vx;g.x=clamp(a.x,-8.2,8.2)
  a.s=g.s;a.x=g.x
}

// Wheel order is FL, FR, RL, RR. Friction energy follows the loss of kinetic
// energy under braking. The front axle takes more of the load under deceleration.
function updateThermals(c,dt,wet){
  const rotors=c.rotorTemp
  const work=Math.max(0,c.prevV*c.prevV-c.v*c.v)*.00018*c.brake
  const load=clamp(c.turn*c.v*.0015,-.112,.112)
  const cooling=dt*(.084+.0014*c.v+(wet?.038:0))
  for(let w=0;w<4;w++){
    const gain=work*(w<2?1.17:.83)*(w%2?1-load:1+load)
    rotors[w]=clamp(rotors[w]+gain-(rotors[w]-.075)*cooling,0,1)
  }
  c.prevV=c.v
}

const noContact=()=>{}
export function coastGrid(g,dt){
  const ref=g.target[g.p<=6?1:0]
  g.live.update(dt)
  if(!g.live.host)return
  const time=g.time
  g.time=g.live.elapsed
  for(let i=2;i<8;i++){
    const c=g.grid[i]
    if(c.done)continue
    driveRival(g,c,dt,pace[g.difficulty],ref)
    if(c.s>=(g.rush?L:L*laps)){c.done=true;c.finish=g.time}
  }
  separate(g,noContact)
  g.time=time
}
export function advance(g,dt,keys,settings,event){
  if(g.finished)return
  const t0=g.time
  g.time+=dt
  if(t0<0){
    if(Math.ceil(-g.time)!==Math.ceil(-t0))event(g.time>=0?'go':'tick')
    if(g.time<=0)return
    dt=g.time
  }
  const wet=g.p<=6, spec=pace[g.difficulty],ref=g.target[wet?1:0]
  steward(g,dt)
  if(g.pitTime>0){
    g.grid[0].v=g.v=g.vx=g.turn=g.throttle=0;g.grid[0].brake=g.brake=1;g.boosting=false
  }else drivePlayer(g,dt,keys,settings,wet,event)
  if(g.live&&!g.live.ended)g.live.update(dt)
  if(!g.live||g.live.host||g.live.ended)for(let i=g.live?2:1;i<8;i++)driveRival(g,g.grid[i],dt,spec,ref)
  separate(g,event)
  if(g.rush)rushStep(g,event)
  const finishLine=g.rush?L:L*laps
  for(let i=0;i<g.grid.length;i++){
    const c=g.grid[i]
    if(c.remote)continue
    updateThermals(c,dt,wet)
    if(!c.done&&c.s>=finishLine){
      c.done=true
      c.finish=g.time-clamp((c.s-finishLine)/Math.max(.1,c.v),0,dt)
    }
  }
  g.place=1
  for(let i=1;i<g.grid.length;i++){
    const c=g.grid[i]
    if(g.grid[0].done?c.done&&c.finish<g.grid[0].finish:c.done||c.s>g.s)g.place++
  }
  g.lapTime=g.time-g.lapStart
  if(g.s>=g.lap*L){
    const crossed=g.time-clamp((g.s-g.lap*L)/Math.max(.1,g.v),0,dt)
    g.lastLap=crossed-g.lapStart;g.lapStart=crossed
    g.bestLap=g.bestLap?Math.min(g.lastLap,g.bestLap):g.lastLap
    if(g.rush||g.lap===laps||g.qualifying){g.time=crossed;g.finished=true;event('finish');return}
    g.lap++;event('lap')
  }
  if(g.evo){
    let p=20-Math.min(19,Math.floor(g.s*19.5/(laps*L*.94)))
    if(g.p!==p){g.p=p;event('stage')}
  }
}

// The tour uses the same five controls and physics as a human. Its key set can
// be allocated once on boot and reused without creating new JS Set entries.
const mask={KeyW:1, KeyS:2, KeyD:4, KeyA:8, ShiftLeft:16}
class TourControls {
  constructor(){this.flags=0}
  has(k){return !!(this.flags&mask[k])}
  add(k){this.flags|=mask[k];return this}
  delete(k){this.flags&=~mask[k]}
  clear(){this.flags=0}
}
export function tourControls(){return new TourControls()}
function hold(keys,k,on){
  if(on)keys.add(k)
  else keys.delete(k)
}
export function tourInput(g,keys){
  const s=g.s,v=g.v
  const k=bend(s+17),future=bend(s+50)
  let line=clamp(k*189-future*62,-3.85,3.85)
  let best=Infinity
  // Project candidate passing gaps before committing to a side.
  for(let i=-2;i<lanes.length;i++){
    const x=i===-2?line:i===-1?g.tourLine:lanes[i]
    let cost=.44*Math.abs(x-line)+.43*Math.abs(g.tourLine-x)+.14*Math.abs(g.x-x)
    for(let j=1;j<8;j++){
      const c=g.grid[j],d=delta(c.s,s)
      if(d< -7||d>32)continue
      const ahead=d+.52*(c.v-v)
      if(ahead< -6||ahead>15)continue
      const dx=Math.abs(c.x+clamp(c.vx*.18,-1.2,1.2)-x)
      if(dx<2.75)cost+=(2.75-dx)*6
      if(Math.abs(d)<6&&(g.x-c.x)*(x-c.x)<0)cost+=32
    }
    if(cost<best){best=cost;g.tourSteer=x}
  }
  g.tourLine=g.tourSteer
  const error=g.tourLine-g.x-g.vx*.135-g.turn*.62
  hold(keys,'KeyD',error>.42)
  hold(keys,'KeyA',error<-.42)
  const braking=v>g.limit*1.135+3
  hold(keys,'KeyW',!braking)
  hold(keys,'KeyS',braking)
  hold(keys,'ShiftLeft',!braking&&g.limit>91&&v>31&&Math.abs(g.x)<5)
}

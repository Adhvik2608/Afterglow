import {resetChassis} from './tire-forces.js'
import {LIMIT,theme} from './districts.js'
// Arcade pursuit director. All interceptors, search and hazard slots are
// reserved at boot. The five original getaway jobs use the same director.
const {abs,min,max,sin,cos,round,floor}=Math
const bound=(v,l,h)=>min(h,max(l,v))
export function initPatrol(g){
 g.patrol={cap:5,state:'Clear',reason:'',offence:0,cool:0,clear:0,elapsed:0,blocked:false,
   helicopter:false,hx:0,hz:0,searchX:0,searchZ:0,projector:false,
   barrier:false,spike:false,vertical:true,bx:0,bz:0,delay:0,expires:0,next:4,
   safe:'',fault:0,puncture:0,seenX:0,seenZ:0}
}
function say(g,line,seconds=2.5){
 g.alert=g.comms=line;g.alertTime=seconds
}
function release(g){
 const p=g.patrol
 g.place=g.capture=g.siren=g.calm=p.offence=p.elapsed=p.clear=p.fault=0
 p.helicopter=p.projector=p.spike=p.barrier=g.spotted=false;p.puncture=0
 p.state='Clear';p.cool=8;p.next=5
 for(let i=0;i<5;i++)g.cops[i].alive=false
}
export function respray(g){
 const p=g.patrol
 if(!g.place||p.state==='Visual'||g.mode==='Heist'&&g.phase===1&&g.spotted)return false
 if(g.mode==='Heist'&&g.phase===1)g.phase=2
 release(g);say(g,'NEW PAINT   /   SEARCH CANCELLED')
 return true
}
export function crime(g,kind,points){
 if(!g.heat||g.mode!=='Cruise'||g.meet?.active||g.coop?.active||g.activity?.quiet||g.patrol.cool>0)return
 g.patrol.offence=min(6,g.patrol.offence+points)
 g.patrol.reason=kind
}
function setupBarrier(g,p){
 const vertical=abs(cos(g.a))>=abs(sin(g.a))
 const side=vertical?-Math.sign(cos(g.a)):Math.sign(sin(g.a))
 const road=round((vertical?g.x:g.z)/132)*132
 const ahead=(vertical?g.z:g.x)+side*max(107,min(210,g.v*3.3))
 if(abs(road)>=LIMIT||abs(ahead)>LIMIT-7||abs(ahead-round(ahead/132)*132)<21)return
 const lane=road+(vertical?-side:side)*4.7
 p.bx=vertical?lane:ahead;p.bz=vertical?ahead:lane
 p.vertical=vertical;p.delay=1.8;p.expires=10;p.barrier=true
 p.spike=g.place>=4;p.blocked=false
 say(g,p.spike?'SPIKES AHEAD   /   SWITCH LANES':'ROADBLOCK   /   MOVE ACROSS',2.4)
}
function hazards(g,p,dt,high){
 if(p.puncture>0){p.puncture-=dt;g.speed*=max(0,1-dt*.34)}
 if(p.barrier){
  p.delay-=dt;p.expires-=dt
  const longitudinal=abs(p.vertical?g.z-p.bz:g.x-p.bx)
  const lateral=abs(p.vertical?g.x-p.bx:g.z-p.bz)
  if(!g.walking&&p.delay<0&&longitudinal<2.9&&lateral<4.7&&!p.blocked){
   p.blocked=true;g.speed*=p.spike?.68:.43;g.spark=.2;g.shake=.71;g.damage=min(1,g.damage+.06)
   if(p.spike)p.puncture=3
   g.notify('crash');say(g,p.spike?'TYRES HIT   /   GRIP RETURNS IN 3 S':'BARRIER HIT')
  }
  if(p.expires<=0||p.blocked)p.barrier=false
 }else if(g.place>=3&&g.v>12&&g.spotted&&p.elapsed>p.next){
  setupBarrier(g,p);p.next=p.elapsed+(p.barrier?12:1)
 }
 p.helicopter=high&&g.place>=4
 p.projector=false
 if(p.helicopter){
  const a=g.time*.54
  p.hx=p.seenX+cos(a)*31;p.hz=p.seenZ+sin(a)*31
  p.searchX=p.seenX+sin(a*2.3)*19;p.searchZ=p.seenZ+cos(a*2.1)*19
  p.projector=(p.searchX-g.x)**2+(p.searchZ-g.z)**2<9*9
 }
}
export function patrolStep(g,dt,spawn,move,reset){
 const p=g.patrol,job=g.mode==='Heist'&&g.phase===1
 const disabled=g.meet?.active||g.coop?.active||g.activity?.quiet||!job&&(!g.heat||g.mode!=='Cruise')
 p.cool=max(0,p.cool-dt)
 if(disabled){
  if(g.place||p.state!=='Clear'||p.offence)release(g)
  return
 }
 const ox=g.x-round(g.x/132)*132,oz=g.z-round(g.z/132)*132
 const ns=abs(ox)<abs(oz)
 const wrong=ns?ox*cos(g.a)<-1.5:oz*sin(g.a)<-1.5
 p.safe=abs(g.x)<395&&abs(g.z-132)<4?'Rail tunnel':abs(g.x-3.6)<10&&abs(g.z-87)<11&&g.v<3?'Garage':''
 if(!job&&!g.walking&&p.cool<=0){
   if((g.x< -250&&g.z>310&&abs(g.x)<405&&g.z<405)||(theme(g.x,g.z)==='port'&&abs(ox)<8&&round(g.x/132)%6===0&&abs(oz)>16))crime(g,'RESTRICTED PORT',dt*1.6)
   else if(g.v>24&&wrong)crime(g,'WRONG WAY',dt*.96)
   else if(g.v>40)crime(g,'SPEEDING',dt*.94)
   else if(p.offence<1)p.offence=max(0,p.offence-.08*dt)
   if(!g.place&&p.offence>=1)say(g,'PATROL   /   '+p.reason)
 }
 if(!job&&!g.place&&p.offence<1)return
 const pressure=bound(g.cpuPressure|0,0,3)
 const high=g.qualityLevel!==0&&pressure<2
 const cap=p.cap=min(g.qualityLevel===0?3:5,5-pressure)
 const base=job?1+min(2,g.job%5)+floor(g.grade/3):max(1,floor(p.offence))
 const heat=bound(base+floor(p.elapsed/(15-g.grade)),1,5)
 if(!g.place){p.seenX=g.x;p.seenZ=g.z;p.elapsed=p.clear=0;p.next=4;p.state='Visual'}
 p.elapsed+=dt
 while(g.place<heat&&g.calm<.05){
  const i=g.place++
  if(i>=cap)continue
  const c=g.cops[i]
  spawn(g,c,i)
  c.role=i===1||i===3?'Interceptor':i===2?'Flank':'Patrol'
 }
 // Lower the physical vehicle cap independently of the displayed alert level.
 g.spotted=false;g.closest=500
 for(let i=0;i<5;i++){
  const car=g.cops[i]
  if(i>=cap){car.alive=false;continue}
  if(!car.alive&&i<g.place&&g.calm<.05)spawn(g,car,i)
  if(car.alive)move(car,g,dt)
 }
 if(g.spotted){p.seenX=g.x;p.seenZ=g.z}
 hazards(g,p,dt,high)
 if(p.projector)g.spotted=true
 if(p.safe&&g.closest>10)g.spotted=false
 g.siren=bound(1-g.closest/175,.055,1)
 const stuck=g.closest<7.7&&g.v<6
 g.capture=bound(g.capture+dt*(stuck?1/(3.3-g.grade*.21):-.73),0,1)
 g.calm=g.spotted?max(0,g.calm-1.7*dt):g.calm+dt*(p.safe?3.5:1)
 p.state=g.spotted?'Visual':g.calm<1.3?'Lost visual':'Searching'
 if(g.capture>=1){
   g.airborne=false;g.verticalV=g.roadPitch=g.roadBank=0;resetChassis(g)
   release(g);g.speed=g.v=g.slide=g.turn=g.hit=0;g.boost=1;g.a=0;g.x=3.6;g.z=87;g.walking=false;g.exit=0
   g.resetStreet?.()
   if(job)reset(g)
   else g.activity?.fail('Busted')
   say(g,job?'BUSTED   /   CARGO SEIZED':'BUSTED   /   RETURNED TO GARAGE',3.4);g.notify('crash')
 }else if(g.calm>g.escapeAfter){
   release(g)
   if(job)g.phase=2
   say(g,job?'CLEAR   /   DELIVER THE TAKE':'CLEAR   /   PATROL STOOD DOWN',2.35);g.notify('lap')
 }
}

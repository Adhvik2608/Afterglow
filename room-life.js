// Time is shared with the pedestrians outside. Every stage is sampled from
// an absolute clock so pausing or revisiting a door cannot duplicate a visitor.
import {visitAt,visitSlots} from './visits.js'
import {roomResponse} from './room-response.js'
const {PI,sin,cos,abs,min,max,atan2,hypot,floor}=Math
const uniforms=[0x648375,0x446b5e,0xda8667,0x355487,0x357d7b]
const clamp=x=>min(1,max(0,x))
const ease=x=>clamp(x)**2*(3-2*clamp(x))

// [fraction, x, z, optional stopped heading, activity]. Two separate lanes
// keep the outgoing customer clear as the next customer reaches the till.
const first=[
 [0,.32,4.47],[.052,.77,3.42],[.223,.77,-1.24,0,'order'],
 [.497,.77,-1.24],[.554,-.16,-.96],[.635,-.26,.92,-PI/2,'browse'],
 [.779,-.26,.92],[.922,-.36,3.42],[1,-.34,4.47]
]
const second=[
 [0,.32,4.47],[.052,.77,3.42],[.18,.77,-.15,0,'queue'],
 [.289,.77,-.15],[.354,.77,-1.24,0,'order'],[.625,.77,-1.24],
 [.68,-.18,-.96],[.924,-.36,3.41],[1,-.34,4.47]
]
const wing=[
 [0,.32,4.47],[.052,1.25,3.92],[.119,2.7,3.92],[.338,2.7,9.31,PI,'browse'],
 [.624,2.7,9.31],[.852,2.7,3.92],[.949,.62,3.92],[1,-.34,4.47]
]
const resident=[
 [0,.32,4.47],[.085,.62,2.04],[.21,4.18,1.61,PI/2,'browse'],
 [.67,4.18,1.61],[.806,.58,1.93],[.949,.31,3.57],[1,-.34,4.47]
]
const wardrobe=[
 [0,.32,4.47],[.069,-.42,2.94],[.277,-.42,-3.51,0,'browse'],
 [.648,-.42,-3.51],[.927,-.42,2.94],[1,-.34,4.47]
]
// Return to an aisle on every second visit, facing the local stock.
function aisle(place){
 const k=place.kind,lux=place.id<10000&&place.id%3===1
 const x=k===1?-1.98:k===2?-3.87:k===3?lux?1.28:-2.6:lux?1.88:-3.68
 const z=k===1?.1:k===2?1.03:k===3?lux?.88:-.61:lux?2.04:3.39
 const a=k===2||k===4&&!lux?0:lux&&k>=3?PI/2:-PI/2
 const entryX=k===2||k===4&&!lux?-1.48:x
 return [[0,-.33,4.47],[.07,entryX,3.46],[.21,entryX,z],[.319,x,z,a,'browse'],
  [.644,x,z],[.766,entryX,z],[.922,entryX,3.46],[1,-.34,4.47]]
}
function facing(start,end){
 const dx=end[1]-start[1],dz=end[2]-start[2]
 return dx||dz?atan2(dx,-dz):start[3]||0
}
function follow(p,path){
 let i=0
 const t=p.indoors
 while(i+2<path.length&&path[i+1][0]<=t)i++
 const a=path[i],b=path[i+1],duration=b[0]-a[0],v=(t-a[0])/duration
 // Ease into and out of stationary waypoints without changing the absolute
 // appointment at the register or the handoff to the outdoor pedestrian.
 const start=i&&path[i-1][4] ? .14 : 0,stop=b[4] ? .14 : 0
 const u=(v<start?v*v/(2*start):v>1-stop?1-(start+stop)*.5-(1-v)**2/(2*stop):v-start*.5)/(1-(start+stop)*.5)
 const x=b[1]-a[1],z=b[2]-a[2]
 p.x=a[1]+u*x;p.z=a[2]+u*z
 const base=facing(a,b)
 const turn=i+2<path.length?facing(b,path[i+2])-base:0
 p.angle=base+atan2(sin(turn),cos(turn))*ease(1-(b[0]-t)/.021)
 p.speed=min(2.1,hypot(x,z)/duration/18)
 p.action=a[4]||'walk'
}
function outfit(p,place,seed,staff){
 p.actorId=seed;p.slim=!!(seed&1);p.haircut=seed%4;p.hat=false
 p.style=staff?place.kind===3?0:1:seed%3
 p.hair=seed%3?0x27191b:0x77462a;p.skin=[0xb77d58,0xd7996a,0x955137,0x623624][(seed>>1)%4]
 p.jacket=staff?uniforms[place.kind]:[0x8e5b47,0x9175a4,0xae864b,0x468b92][seed%4]
 p.stature=1;p.inside=true;p.carry=0;p.speed=0;p.wave=0;p.talk=0;p.seat=0
}
function local(p,place,t,seed){
 const k=place.kind,lux=place.id<10000&&place.id%3===1
 outfit(p,place,seed+13,false)
 p.action='sit';p.look=.34*sin(t*.69)
 if(!k){p.x=-3.04;p.z=-.89;p.angle=PI;p.seat=.66}
 else if(k===1){p.x=-2.91;p.z=.09;p.angle=-PI/2;p.seat=.535}
 else if(k===2){p.x=-3.68;p.z=3.01;p.angle=PI;p.seat=.66}
 else if(k===4&&lux){p.x=4.36;p.z=1.32;p.angle=-PI/2;p.seat=.66}
 else{
   const s=t*.66+place.id
   p.action='stock';p.speed=abs(.39*cos(s))
   if(k===4){p.x=-3.68+.59*sin(s);p.z=.77;p.angle=0}
   else if(lux){p.x=-2.64+.59*sin(s);p.z=3.03;p.angle=0}
   else{p.x=3.6;p.z=1+.59*sin(s);p.angle=PI/2}
 }
}
export function roomLife(){
 // At most two visitor slots overlap. No actors or routes allocated per tick.
 const crew=Array.from({length:visitSlots+3},()=>({}))
 const response=roomResponse(crew)
 const [clerk,regular,assistant]=crew
 crew.forEach((p,i)=>p.role=['clerk','regular','assistant'][i]||'visitor')
 let place,browse,seed,opening=0
 function enter(a,incident,now){
   place=a;seed=(Number(a.id)>>>0)%901
   browse=aisle(a)
   response.enter(a,incident,now)
   for(const p of crew){p.until=0;p.rendered=true}
 }
 function update(clock,time,rx,rz,wait,legal,peers){
   const k=place.kind
   const shift=floor((clock+seed%90)/180)
   const offset=(clock+seed%90)%180
   const tick=clock+seed*.29
   let order=0
   opening=0
   for(let i=0;i<visitSlots;i++){
     const p=visitAt(place,clock,i,crew[i+3])
     if(!place.outdoor)opening=max(opening,p.opening)
     if(place.outdoor)p.inside=false
     if(!p.inside)continue
     const route=i===2?(k&&p.cycle%2?browse:wing):!k?i?wardrobe:resident:i?second:first
     follow(p,route)
     p.purchase=k&&i<2&&p.indoors>(i?.636:.51)
     p.carry=p.purchase?1:0
     p.seat=0;p.wave=0;p.look=.19*sin(tick*1.13+i);p.talk=0
     if(p.action==='order'){order=1;p.talk=.57}
   }
   local(regular,place,tick,seed)
   outfit(clerk,place,seed+shift*7,true)
   outfit(assistant,place,seed+shift*7+5,true)
   clerk.inside=assistant.inside=!!k
   if(k){
     // Staff rotate between the till and the work surface. At changeover
     // they step back into the staff doorway as the next shift takes over.
     const phase=tick%14
     const work=ease((phase-4)/1.35)-ease((phase-10)/1.35)
     const retreat=1-ease(min(offset,180-offset)/1.18)
     clerk.x=.94+1.14*work;clerk.z=-3.50-.94*retreat
     clerk.angle=PI+PI*retreat;clerk.speed=.88*abs(sin(PI*work))+.8*abs(sin(PI*retreat))
     clerk.look=max(-.6,min(.6,(rx-clerk.x)*.17))
     clerk.wave=time<2?.67*sin(time*PI/2):0;clerk.talk=wait?1:order*.56
     clerk.action=work>.88?'till':'serve'
     const phase2=tick*.47
     assistant.x=4.32;assistant.z=8.19+.98*sin(phase2)
     assistant.speed=.46*abs(cos(phase2));assistant.angle=PI+.55*sin(phase2)
     assistant.look=.34*sin(phase2+.6);assistant.action='stock'
   }
   if(!k&&place.type&&place.type!=='home'){
     clerk.inside=true;clerk.x=1.31;clerk.z=-2.63+.49*sin(tick*.83)
     clerk.angle=-PI/2+.25*cos(tick*.83);clerk.speed=.4*abs(cos(tick*.83))
     clerk.look=.24*cos(tick*.75);clerk.action='serve'
   }
   for(const p of crew)if(p.inside&&p.until>time){
     p.wave=.84*ease((p.until-time)*2)
     p.talk=1
     p.look=max(-.62,min(.62,(p.x-rx)*cos(p.angle)*.41+(p.z-rz)*sin(p.angle)*.41))
   }
   response.update(time,rx,rz,wait,legal,peers)
   return opening
 }
 return {crew,enter,update}
}

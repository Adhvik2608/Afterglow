// The line provides steering targets only. The rendered opponent is the
// actual rigid body and keeps its position, slide and yaw across contacts.
import {moveContact} from './impacts.js'
const {sin,cos,hypot,atan2,abs,min,max,sqrt}=Math
const clamp=(x,a,b)=>min(b,max(a,x))
const wrap=x=>atan2(sin(x),cos(x))
function sprintLine(path){
 const line=[]
 for(let j=0;j<path.length;j+=2){
   const prev=line.at(-1),x=path[j],z=path[j+1]
   line.push({x,z,s:prev?prev.s+hypot(x-prev.x,z-prev.z):0})
 }
 return line
}
function sample(c,s,out){
 const r=c.line
 let lo=0,hi=r.length-1
 while(lo+1<hi){
   const k=(lo+hi)>>1
   if(r[k].s<s)lo=k
   else hi=k
 }
 const p=r[lo],q=r[hi],u=(s-p.s)/max(.001,q.s-p.s)
 const a=atan2(q.x-p.x,p.z-q.z)
 out.x=p.x+u*(q.x-p.x)+c.lane*cos(a)
 out.z=p.z+u*(q.z-p.z)+c.lane*sin(a)
 out.a=a
 return out
}
export function gridRival(a){
 const c=a.rival,r=c.line=a.event.line||sprintLine(a.event.path)
 c.id=-1;c.mass=1480;c.rival=true;c.lane=a.event.line?0:2.9
 c.length=r.at(-1).s;c.pace=c.length/(a.event.gold*1.37)
 c.distance=min(c.length,c.pace*a.elapsed)
 c.slide=c.yawRate=c.stunned=c.hazards=c.brake=c.accel=c.bank=c.dive=0
 c.v=a.elapsed?c.pace:0
 c.visible=true;c.finished=false
 sample(c,c.distance,c)
 c.oldX=c.x;c.oldZ=c.z
 c.ref={x:c.x,z:c.z,a:c.a};c.target={};c.preview={}
}
function advance(c,dt,wet){
 const ref=c.ref
 // Project real motion (including contact corrections) onto this leg.
 // Never use a global nearest point, which skips gates at a crossing.
 const gain=(c.x-ref.x)*sin(ref.a)-(c.z-ref.z)*cos(ref.a)
 c.distance=clamp(c.distance+gain,0,c.length)
 sample(c,c.distance,ref)
 const v=abs(c.v),lead=clamp(5+v*.46,5,22)
 const p=sample(c,c.distance+lead,c.target)
 const far=sample(c,c.distance+lead+v*.85,c.preview)
 const err=wrap(atan2(p.x-c.x,c.z-p.z)-c.a)
 const curve=abs(wrap(far.a-ref.a))
 const grip=1-.23*wet
 const straight=c.pace*1.1
 const desired=min(straight,sqrt(11*grip*(lead+v*.85)/max(.01,curve)),straight/(1+1.45*err*err))
 const stunned=c.stunned>.55&&abs(c.yawRate)+abs(c.slide)>.4
 const accel=stunned?-Math.sign(c.v)*min(5,v/dt):clamp(2.3*(desired-c.v),-11*grip,8.9*grip)
 c.accel+=clamp(accel-c.accel,-42*dt,30*dt)
 c.brake=+(c.accel<-.5)
 const yawLimit=min(1.75,14*grip/max(3,v))
 const steer=stunned?0:clamp(err*3.7,-yawLimit,yawLimit)
 c.bank+=(clamp(steer*c.v*.005,-.11,.11)-c.bank)*min(1,8*dt)
 c.dive+=(clamp(c.accel*.004,-.06,.05)-c.dive)*min(1,9*dt)
 const d=(c.v+dt*.5*c.accel)*dt,a=c.a+steer*dt*.5
 c.x+=sin(a)*d;c.z-=cos(a)*d;c.v+=dt*c.accel;c.a+=steer*dt
 moveContact(c,dt)
 c.stunned=max(0,c.stunned-dt);c.hazards=max(0,c.hazards-dt)
 c.finished=c.distance>=c.length-.1&&hypot(c.x-ref.x,c.z-ref.z)<10
}
export function driveRival(a,dt,wet=0){
 const c=a.rival
 if(!c.visible)gridRival(a)
 c.oldX=c.x;c.oldZ=c.z
 const n=max(1,Math.ceil(dt*60))
 for(let i=0;i<n&&!c.finished;i++)advance(c,dt/n,wet)
}
// Each display car has a set parking brake. Both renderers and the contact
// solver read the same transforms.
const parked=(x,z,a,color)=>({x,z,a,color,oldX:x,oldZ:z,v:0,slide:0,yawRate:0,fixed:true,mass:1650})
const stranded=[parked(139,202,0,0xffb814)],meet=[]
for(let j=-2;j<=2;j++)meet.push(parked(271,326+j*6.3,-.31,0x20deff+j*23056),parked(257,326+j*6.3,.31,0xf67e48+j*918))
const empty=[]
export function eventCars(a){
 return !a?.active?empty:a.id===3?stranded:a.id===8?meet:empty
}

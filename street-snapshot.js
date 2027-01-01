import {prepareDriver} from './street-driver.js'
import {deckPose} from './traffic-roads.js'
import {resetAttention} from './pedestrian-awareness.js'

// Six signed 32-bit integers per slot. The first two are always centimetres.
// Roster order is identity: car body, paint, driver profile, walking partners,
// complexion, hair and fabric colours are seeded by slot on every client.
// Include every active slot even if the host's camera cannot see it.
const {min,max,round,abs,sin,cos,PI}=Math
const stride=6,tau=2*PI,wheel=tau*.369
const gaits=['Walk','Jog','Wait','Chat','Wave','Cross','Phone','Flee']
const clamp=(n,l,h)=>max(l,min(h,n))
const cm=n=>clamp(round(100*n),-2200000,2200000)|0
const q=(n,scale,cap)=>clamp(round(n*scale),0,cap)|0
const signed=(n,scale,half)=>clamp(round(n*scale),-half,half-1)&(2*half-1)
const angle=n=>round(n*4096/tau)&4095
const tri=n=>n<0?2:n>0?1:0
const direction=n=>n&2?-1:n&1?1:0
const level=n=>q(n,63,63)
const grid=n=>132*round(n/132)
export function packStreet(g){
 const cars=[],people=[]
 for(let i=0,n=min(60,g.count,g.traffic.length);i<n;i++){
   const c=g.traffic[i]
   // Heading, longitudinal velocity, steering. Wheel rotation is periodic.
   const motion=angle(c.a)|signed(c.v,32,2048)<<12|signed(c.steering,200,128)<<24
   const body=(round(c.odometer*256/wheel)&255)|signed(c.dive,1600,64)<<8|
     signed(c.tilt,840,512)<<15|+(c.brake>0)<<25|tri(c.indicator)<<26|
     +!!c.corner<<28|+!!c.committed<<29|+!!c.redWait<<30|+!!c.yielding<<31
   const route=q(50+c.nx/132,1,100)|q(50+c.nz/132,1,100)<<7|(c.dir&3)<<14|
     tri(c.turnIntent)<<16|level(c.pass)<<18|+!!c.change<<24|q(c.hold,8,31)<<25|+!!c.blocked<<30|+!!c.express<<31
   const impact=signed(c.slide,16,1024)|signed(c.yawRate,16,64)<<11|
     q(c.hazards,16,127)<<18|q(c.stunned,20,127)<<25
   cars.push(cm(c.x),cm(c.z),motion,body,route,impact)
 }
 for(let i=0,n=min(48,g.walkers,g.crowd.length);i<n;i++){
   const p=g.crowd[i]
   const motion=angle(p.angle)|q(p.speed,64,511)<<12|signed(p.look,128,128)<<21|max(0,gaits.indexOf(p.gait))<<29
   // A canopy tilts on the half-phase, hence the full 4π period.
   const posture=(round(p.phase*1024/tau)&2047)|signed(p.offset,72,128)<<11|
     +!!p.axis<<19|+(p.dir<0)<<20|+(p.side<0)<<21|+!!p.cross<<22|+!!p.wait<<23|
     +!!p.social<<24|+!!p.pause<<25|+!!p.browse<<26|+!!p.umbrella<<27|(p.carry&3)<<28|
     +!!p.hat<<30|+!!p.slim<<31
   const gesture=level(p.startle)|level(p.brace)<<6|level(p.wave)<<12|level(p.talk)<<18|level(p.phone)<<24|q(p.sit,3,3)<<30
   const attention=signed(p.turn,36,128)|q(p.panic,32,63)<<8|q(p.retreat,24,63)<<14|
     q(p.recover,12,31)<<20|q(p.notice,14,63)<<25|+(p.gate>0)<<31
   people.push(cm(p.x),cm(p.z),motion,posture,gesture,attention)
 }
 return {cars,people}
}

function valid(row,limit){
 if(!Array.isArray(row)||row.length>limit*stride||row.length%stride)return false
 for(let i=0;i<row.length;i++){
   const n=row[i]
   if(n!==(n|0)||i%stride<2&&abs(n)>(i%stride?1000000:2200000))return false
 }
 return true
}
function decodeCar(c,row,k){
 c.errorX=c.errorZ=c.errorA=0
 c.x=row[k]/100;c.z=row[k+1]/100
 const m=row[k+2],b=row[k+3],r=row[k+4],h=row[k+5]
 c.a=(m&4095)*tau/4096;c.v=(m<<8>>20)/32;c.steering=(m>>24)/200
 c.odometer=(b&255)*wheel/256;c.dive=(b<<17>>25)/1600;c.tilt=(b<<7>>22)/840
 c.brake=(b>>>25)&1;c.indicator=direction(b>>>26);c.corner=!!(b&1<<28)
 c.committed=!!(b&1<<29);c.redWait=!!(b&1<<30);c.yielding=b<0
 c.nx=(min(100,r&127)-50)*132;c.nz=(min(100,(r>>>7)&127)-50)*132
 c.dir=(r>>>14)&3;c.turnIntent=direction(r>>>16);c.pass=((r>>>18)&63)/63
 c.change=(r>>>24)&1;c.hold=((r>>>25)&31)/8;c.blocked=!!(r&1<<30)
 c.express=r<0
 c.slide=(h<<21>>21)/16;c.yawRate=(h<<14>>25)/16
 c.hazards=((h>>>18)&127)/16;c.stunned=(h>>>25)/20
}
function decodeWalker(p,row,k){
 p.errorX=p.errorZ=p.errorA=0
 p.x=row[k]/100;p.z=row[k+1]/100
 const m=row[k+2],b=row[k+3],s=row[k+4],a=row[k+5]
 p.angle=(m&4095)*tau/4096;p.speed=((m>>>12)&511)/64;p.look=(m<<3>>24)/128;p.gait=gaits[m>>>29]
 p.phase=(b&2047)*tau/1024;p.offset=(b<<13>>24)/72
 p.axis=!!(b&1<<19);p.dir=b&1<<20?-1:1;p.side=b&1<<21?-1:1
 p.cross=!!(b&1<<22);p.wait=!!(b&1<<23);p.social=!!(b&1<<24);p.pause=(b>>>25)&1
 p.browse=!!(b&1<<26);p.umbrella=!!(b&1<<27);p.carry=(b>>>28)&3;p.hat=!!(b&1<<30);p.slim=b<0
 p.startle=(s&63)/63;p.brace=((s>>>6)&63)/63;p.wave=((s>>>12)&63)/63
 p.talk=((s>>>18)&63)/63;p.phone=((s>>>24)&63)/63
 p.sit=(s>>>30)/3
 p.turn=(a<<24>>24)/36;p.panic=((a>>>8)&63)/32;p.retreat=((a>>>14)&63)/24
 p.recover=((a>>>20)&31)/12;p.notice=((a>>>25)&63)/14;p.gate=a<0?.24:0
}
const mix=(a,b,t)=>a+(b-a)*t
function cycle(a,b,t,period=tau,advance=0){
 const d=b-a
 return a+(d+round((advance-d)/period)*period)*t
}
function discontinuity(a,b,limit){
 return !a||(a.x-b.x)**2+(a.z-b.z)**2>limit*limit
}
// For sparse updates carry the position error forward and release it smoothly.
// Reuse each decoded slot. The received coordinates stay untouched so a new
// prediction never compounds a previous correction.
function reconcile(actor,b,x,z,old,heading,fresh,weight){
 if(fresh){
   b.errorX=x-actor.x;b.errorZ=z-actor.z
   b.errorA=cycle(heading,old,1)-heading
 }
 actor.x+=b.errorX*weight;actor.z+=b.errorZ*weight
 return heading+b.errorA*weight
}
function car(g,i,a,b,t,span,extra,reset,fresh,weight){
 const c=g.traffic[i],x=c.x,z=c.z,old=c.a
 if(discontinuity(a,b,2.2+span*(8+max(abs(b.v)+abs(b.slide),a?abs(a.v)+abs(a.slide):0)))){
   a=b;reset=true
 }
 const r=t<.5?a:b
 if(reset||!c.alive||!c.mass){
   c.id=i
   prepareDriver(c,g)
   c.timer=c.react=c.tag=c.lag=0;c.inView=false
 }
 c.alive=true
 c.x=mix(a.x,b.x,t);c.z=mix(a.z,b.z,t);c.a=cycle(a.a,b.a,t)
 c.v=mix(a.v,b.v,t);c.slide=mix(a.slide,b.slide,t);c.yawRate=mix(a.yawRate,b.yawRate,t)
 c.dive=mix(a.dive,b.dive,t);c.tilt=mix(a.tilt,b.tilt,t);c.steering=mix(a.steering,b.steering,t)
 c.odometer=cycle(a.odometer,b.odometer,t,wheel,a===b?0:(a.v+b.v)*.5*span)
 c.brake=r.brake;c.indicator=r.indicator;c.hazards=r.hazards;c.stunned=r.stunned
 c.dir=r.dir;c.nx=r.nx;c.nz=r.nz;c.turnIntent=r.turnIntent
 c.committed=r.committed;c.corner=r.corner;c.redWait=r.redWait;c.yielding=r.yielding;c.blocked=r.blocked
 c.pass=mix(a.pass,b.pass,t);c.hold=r.hold;c.change=r.change;c.rack=c.steering
 c.accel=clamp(c.dive/.0035,-9,4);c.desired=c.v;c.caution=c.hazards?c.hazards+1:0
 const normal=!c.stunned&&abs(c.slide)<3&&abs(c.yawRate)<.6
 if(!normal)extra=min(.25,extra)
 if(extra>.25&&c.brake&&c.v>0&&c.accel<-.5){
   // Limit distance to the braking curve without ever reversing a queue.
   const time=min(extra,-c.v/c.accel)
   extra=time+.5*time*time*c.accel/c.v
 }
 if(extra){
   const yawLimit=min(1.44,6.4/max(2,abs(c.v)))
   const delta=(c.yawRate+(c.stunned?0:clamp(c.v*Math.tan(c.steering)/2.76,-yawLimit,yawLimit)))*extra
   const mid=c.a+.5*delta
   c.x+=(sin(mid)*c.v+cos(mid)*c.slide)*extra
   c.z+=(sin(mid)*c.slide-cos(mid)*c.v)*extra
   c.a+=delta;c.odometer+=extra*c.v
 }
 if(weight&&!reset&&normal&&abs(c.v)>.08)c.a=reconcile(c,b,x,z,old,c.a,fresh,weight)
 c.express=r.express;c.arcS=undefined;deckPose(c)
}
function walker(g,i,a,b,t,span,extra,reset,fresh,weight){
 const p=g.crowd[i],x=p.x,z=p.z,old=p.angle
 if(discontinuity(a,b,.9+span*6)||a.axis!==b.axis||a.side!==b.side){
   a=b;reset=true
 }
 const r=t<.5?a:b
 if(reset||!p.active){
   resetAttention(p)
   p.lag=p.chatUntil=p.cool=p.lookTime=p.avoid=p.passing=0;p.follow=1
 }
 p.active=true
 p.x=mix(a.x,b.x,t);p.z=mix(a.z,b.z,t);p.angle=cycle(a.angle,b.angle,t)
 p.speed=mix(a.speed,b.speed,t);p.look=mix(a.look,b.look,t);p.turn=mix(a.turn,b.turn,t)
 p.phase=cycle(a.phase,b.phase,t,2*tau)+extra*min(11,p.speed*3.1)
 p.startle=mix(a.startle,b.startle,t);p.brace=mix(a.brace,b.brace,t)
 p.wave=mix(a.wave,b.wave,t);p.talk=mix(a.talk,b.talk,t);p.phone=mix(a.phone,b.phone,t)
 p.sit=mix(a.sit,b.sit,t);p.stop=null
 p.panic=r.panic;p.retreat=r.retreat;p.recover=r.recover;p.notice=r.notice;p.gate=r.gate
 p.gait=r.gait;p.wait=r.wait;p.social=r.social;p.pause=r.pause;p.browse=r.browse;p.cross=r.cross
 if(p.sit>.25)p.gait='Sit'
 p.umbrella=r.umbrella;p.carry=r.carry;p.hat=r.hat;p.slim=r.slim
 p.axis=r.axis;p.side=r.side;p.dir=r.dir;p.offset=mix(a.offset,b.offset,t)
 if(extra&&!p.wait){
   const d=p.dir*p.speed*extra
   if(p.axis)p.z+=d
   else p.x+=d
 }
 if(weight&&!reset&&!p.wait&&p.speed>.04)p.angle=reconcile(p,b,x,z,old,p.angle,fresh,weight)
 // A glance can face across the street. Preserve the pavement axis and
 // crossing node separately so a newly elected driver keeps the same route.
 p.u=p.axis?p.z:p.x;p.line=grid(p.axis?p.x:p.z)+p.side*12.92
 p.target=grid(p.u);p.foot=clamp((abs(p.u-p.target)-10.3)*1.25,0,1)*.157
 if(p.notice){p.watchX=p.x+8*sin(p.angle-p.look);p.watchZ=p.z-8*cos(p.angle-p.look)}
}

// Keep the same 125 ms display buffer. A lost fast poll gets at most 250 ms
// of prediction. Sustained slow polling gets a bounded extra polling interval.
// The server and performance.now() clocks have unrelated origins.
export function streetPlayback(g){
 const frames=Array.from({length:4},()=>({cars:[],people:[],stamp:0,count:0,walkers:0}))
 let head=0,size=0,cursor=0,arrival=0,advanced=0,slow=0,cadence=0
 function clear(){
   size=0;advanced=slow=cadence=0
   // Leave the last applied roster usable by an incoming authority.
   if(g.trafficAI)g.trafficAI.seeded=false
 }
 function paint(reset,fresh){
   let b=frames[head],a=b
   for(let i=1;i<size;i++){
     a=frames[(head-i+4)%4]
     if(a.stamp<=cursor)break
     b=a
   }
   const span=(b.stamp-a.stamp)*.001
   const t=span?clamp((cursor-a.stamp)*.001/span,0,1):1
   const sparse=slow>=2&&b===frames[head]
   const extra=sparse?clamp((cursor-b.stamp-b.debt)*.001,0,b.limit):clamp((cursor-b.stamp)*.001,0,.25)
   const u=sparse?clamp(advanced/min(600,cadence*.84),0,1):1
   const weight=1-u*u*(3-2*u)
   g.count=b.count;g.walkers=b.walkers
   for(let i=0;i<b.count;i++)car(g,i,i<a.count?a.cars[i]:null,b.cars[i],t,span,extra,reset,fresh,weight)
   for(let i=b.count;i<g.traffic.length;i++)g.traffic[i].alive=false
   for(let i=0;i<b.walkers;i++)walker(g,i,i<a.walkers?a.people[i]:null,b.people[i],t,span,extra,reset,fresh,weight)
   for(let i=b.walkers;i<g.crowd.length;i++)g.crowd[i].active=false
   g.crowdX=g.x;g.crowdZ=g.z
 }
 function receive(snapshot,stamp,now,age=0){
   if(!Number.isSafeInteger(stamp)||!Number.isFinite(now)||!Number.isFinite(age)||
     size&&stamp<=frames[head].stamp||!valid(snapshot?.cars,60)||!valid(snapshot?.people,48))return false
   const target=stamp+clamp(age,0,5000)-125
   // Account for any time spent waiting outside the game loop. Slew small
   // clock errors to avoid moving backwards when the network delay jitters.
   cursor+=max(0,now-arrival-advanced)
   const gap=now-arrival
   if(!size||gap>1550||stamp-frames[head].stamp>1800||abs(target-cursor)>900){
     clear();cursor=target
     if(age>450)slow=1
   }else{
     cursor+=clamp((target-cursor)*.12,-4,8)
     slow=clamp(slow+(gap>380?1:-1),0,3)
     cadence=cadence?mix(cadence,gap,.36):gap
   }
   arrival=now;advanced=0
   head=(head+1)%4;size=min(4,size+1)
   const f=frames[head]
   f.stamp=stamp
   // A very old snapshot must leave room for motion during the next poll.
   // Pay back no more than 550 ms of age and never predict beyond 1.55 s.
   f.debt=max(0,cursor-stamp-550)
   f.limit=clamp((cursor-stamp-f.debt+max(gap,cadence)+110)*.001,.25,1.55)
   f.count=min(g.traffic.length,snapshot.cars.length/stride)
   f.walkers=min(g.crowd.length,snapshot.people.length/stride)
   for(let i=0;i<f.count;i++)decodeCar(f.cars[i]??={},snapshot.cars,i*stride)
   for(let i=0;i<f.walkers;i++)decodeWalker(f.people[i]??={},snapshot.people,i*stride)
   paint(size===1,true)
   return true
 }
 function step(dt){
   if(!size)return false
   const ms=Number.isFinite(dt)?clamp(dt,0,10)*1000:0
   cursor+=ms;advanced+=ms
   paint(false)
   return true
 }
 return {receive,step,clear}
}

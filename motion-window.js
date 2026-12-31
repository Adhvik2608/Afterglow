// Put WebRTC and server samples on the same sender-relative timeline.
// Offset tracks the fastest path and is independent of device clock skew.
const {sin,cos,min,max,abs,exp,hypot,atan2}=Math
const wrap=a=>atan2(sin(a),cos(a))
const clamp=(x,a,b)=>max(a,min(b,x))
const capacity=18
export function pushMotion(p,stamp,now,x,z,y,a,v,side,turn,lift,fast,rtt){
 const h=p.motion??={rows:Array.from({length:capacity},()=>({})),index:0,count:0,last:-1,received:0}
 if(stamp<=h.last)return false
 const transit=now-stamp,gap=stamp-h.last
 const prev=h.rows[h.index],first=!h.count
 // Compare the jump with the distance possible during the missing interval.
 const warp=!first&&hypot(x-prev.x,z-prev.z)>max(15,5+min(1.8,gap*.001)*(max(abs(prev.v),abs(v))+27))
 if(first||warp||gap>3200){
   h.count=0;h.offset=transit;h.buffer=fast?38:118;h.interval=fast?34:125
   h.confidence=0;h.lead=0;h.jitter=0;h.render=now;h.cursor=stamp-h.buffer
   h.cut=!first;h.hideUntil=h.cut?now+100:0
 }else{
   // Spend less time buffering only while the last two measured
   // poses agree with a straight, constant-speed projection.
   const error=hypot(x-prev.x-prev.dx*gap*.001,z-prev.z-prev.dz*gap*.001)
   const stable=gap<480&&abs(v)>3&&abs(turn)<.18&&abs(v-prev.v)<1.25&&error<.65
   h.confidence=stable?min(1,h.confidence+gap/620):0
   h.jitter+=(min(210,abs(transit-h.prevTransit))-h.jitter)*.14
   h.interval+=(min(420,gap)-h.interval)*.16
   h.offset=min(transit,h.offset+min(12,gap*.025))
 }
 // Recover a fraction of the measured fallback delay without following
 // individual latency spikes. Decelerate the playback clock on RTC recovery.
 if(fast)h.lead=0
 else if(Number.isFinite(rtt))h.lead+=(clamp((.45+.13*h.confidence)*(rtt-60),0,125+64*h.confidence)-h.lead)*.14
 h.prevTransit=transit;h.last=stamp;h.arrival=now;h.fast=fast
 h.index=(h.index+1)%capacity;h.count=min(capacity,h.count+1)
 const r=h.rows[h.index]
 // Estimate deceleration from consecutive sender timestamps. Never carry
 // a collision, direction reversal or an old session across a packet gap.
 const decel=(abs(v)-abs(prev.v))*1000/gap
 r.braking=!first&&!warp&&gap>=12&&gap<340&&v*prev.v>0&&decel< -1&&decel> -32?decel:0
 r.t=stamp;r.x=x;r.z=z;r.y=y;r.a=a;r.v=v;r.side=side;r.turn=turn;r.lift=lift
 r.dx=sin(a)*v+cos(a)*side;r.dz=-cos(a)*v+sin(a)*side
 h.received++
 return true
}
function cubic(a,b,v,w,t,dt){
 // Shape-preserving Hermite tangents cannot overshoot a stopped car.
 const s=(b-a)/dt
 if(abs(s)<1e-6)return a
 v=clamp(v/s,0,2)*s;w=clamp(w/s,0,2)*s
 return a+(b-a)*t*t*(3-2*t)+dt*t*(1-t)*(v*(1-t)-w*t)
}
export function playMotion(p,now){
 const h=p.motion,dt=clamp((now-h.render)*.001,0,.075)
 if(dt<=0)return
 h.render=now
 const target=clamp(.8*h.interval+1.5*h.jitter,h.fast?28:75,h.fast?99:215)-h.confidence*(h.fast?14:54)
 h.buffer+=(target-h.buffer)*(1-exp(-dt*3.7))
 const goal=now-h.offset-h.buffer+h.lead
 const phase=goal-h.cursor-1000*dt
 h.cursor+=1000*dt*clamp(1+phase*.0028,.79,1.21)
 if(phase>650)h.cursor=goal
 let b=h.rows[h.index],a=b
 for(let i=1;i<h.count&&a.t>h.cursor;i++){
   b=a;a=h.rows[(h.index+capacity-i)%capacity]
 }
 let x,z,y,angle
 if(a.t<h.cursor&&a!==b){
   const length=(b.t-a.t)*.001,k=(h.cursor-a.t)/(b.t-a.t)
   x=cubic(a.x,b.x,a.dx,b.dx,k,length);z=cubic(a.z,b.z,a.dz,b.dz,k,length)
   y=a.y+(b.y-a.y)*k;angle=a.a+wrap(b.a-a.a)*k
 }else{
   const over=max(0,h.cursor-a.t)*.001
   const cap=h.fast?.12:clamp(h.interval*.0013,.18,.42)
   const t=over<=cap?over:cap+.14*(1-exp(-(over-cap)/.14))
   const coast=a.braking?min(t,abs(a.v)/-a.braking):t
   const distance=coast*(a.v+.5*Math.sign(a.v)*a.braking*coast)
   const da=clamp(a.turn*t,-.56,.56),s=sin(a.a+.5*da),c=cos(a.a+.5*da)
   x=a.x+s*distance+t*c*a.side;z=a.z+t*s*a.side-c*distance
   angle=a.a+da;y=a.y+a.lift*min(.13,t)
 }
 if(h.cut){
   if(now<h.hideUntil)return
   h.cut=false;p.x=x;p.z=z;p.a=angle;p.vehicleY=y;return
 }
 // Bound correction speed independently of packet arrival cadence.
 const dx=x-p.x,dz=z-p.z,d=hypot(dx,dz),speed=hypot(a.v,a.side)
 const closing=clamp((d-.06)*3,0,11)
 const step=min(1,dt*(1.18*speed+closing+2.8)/max(.0001,d))
 let sx=dx*step,sz=dz*step
 if(speed>3&&d<9&&(sx*a.dx+sz*a.dz)<0){
   const against=(sx*a.dx+sz*a.dz)/(speed*speed)
   sx-=a.dx*against;sz-=a.dz*against
 }
 // Animate only distance displayed, including reverse. A held network
 // frame must not spin a parked car's wheels or jump its suspension.
 const travel=sx*sin(p.a)-sz*cos(p.a)
 p.wheelPhase=((p.wheelPhase||0)-travel/.369)%(Math.PI*2)
 const steer=clamp(Math.atan2(a.turn*2.85*Math.sign(a.v),max(3,abs(a.v))),-.54,.54)
 const blend=1-exp(-dt*13)
 p.swivel=(p.swivel||0)+(steer-(p.swivel||0))*blend
 const lean=clamp(a.v*a.turn,-10,10)
 p.lean=(p.lean||0)+(lean-(p.lean||0))*blend
 const dive=clamp(-a.braking*.002,0,.034)
 p.dive=(p.dive||0)+(dive-(p.dive||0))*blend
 p.x+=sx;p.z+=sz
 p.a+=clamp(wrap(angle-p.a),-dt*5.4,dt*5.4)
 if(Number.isFinite(y))p.vehicleY=(p.vehicleY??y)+clamp(y-(p.vehicleY??y),-dt*32,dt*32)
 h.error=d;h.delay=now-h.offset-h.cursor
}

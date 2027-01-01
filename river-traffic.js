// Aurora Reach uses distance along each surveyed centreline. The car and
// pedestrian identities are the normal city slots, including network IDs.
import {riverRoads,riverJunctions,riverSample,riverSignal,reachIndex} from './river-plan.js'
import {prepareDriver} from './street-driver.js'
import {resetAttention} from './pedestrian-awareness.js'
import {resetActivity,noticeStunt,runner} from './street-activities.js'
const {sin,cos,exp,atan2,sqrt,hypot,abs,min,max,round,PI}=Math
const clamp=(x,lo,hi)=>min(hi,max(lo,x))
const angle=a=>atan2(sin(a),cos(a))
// Keep room for the protruding front corner at the most oblique crossing.
const stopLine=4.35
const cars=[60,48,32,18],walkers=[48,32,18,10]
const cache=new WeakMap(),roads=riverRoads()
const routes=roads.map(road=>({road,lights:[]}))
for(const j of riverJunctions()){
 for(const along of [true,false]){
   const r=routes[along?j.road:j.cross],other=roads[along?j.cross:j.road]
   const s=along?j.s:j.t,t=along?j.t:j.s
   const delta=riverSample(r.road,s).a-riverSample(other,t).a
   // The crossing gets longer on diagonal approaches. Project the stripe
   // and the lane centre onto the common tangent at this junction.
   r.lights.push({j,along,s,radius:(other.width*.5+1.7)/abs(sin(delta)),skew:cos(delta)/sin(delta)})
 }
}
for(const r of routes)r.lights.sort((a,b)=>a.s-b.s)
function routeSlot(){return {r:null,s:0,d:1,lane:0,heading:0,bend:0,x:0,z:0,a:0,y:0,skid:0,turn:0}}
function allocate(g){
 const q={x:Infinity,z:Infinity,near:[],cars:Array.from(g.traffic,routeSlot),walk:Array.from(g.crowd,routeSlot)}
 cache.set(g,q)
 return q
}
export function resetRiverTraffic(g){
 cache.delete(g)
 for(const p of g.crowd)p.floor=undefined
}
// Refresh route choices after several metres of player movement. Retain
// in-view actors on their previous path when the player turns a corner.
function locate(q,g){
 const moved=hypot(q.x-g.x,q.z-g.z)
 if(moved<9)return
 q.x=g.x;q.z=g.z;q.near.length=0
 if(moved>245){
   for(const a of q.cars)a.r=null
   for(const a of q.walk)a.r=null
 }
 for(const r of routes){
   const road=r.road,p=road.points
   const along=road.along,key=along?'z':'x',v=g[key]
   if(v<p[0][key]-240||v>p[p.length-1][key]+240)continue
   const i=clamp(round((p.length-1)*(v-p[0][key])/(p[p.length-1][key]-p[0][key])),0,p.length-1)
   if(abs(p[i][along?'x':'z']-g[along?'x':'z'])>460)continue
   let best=240**2,s=0
   for(let k=max(0,i-26);k<=min(p.length-1,i+26);k++){
     const d=(p[k].x-g.x)**2+(p[k].z-g.z)**2
     if(d<best){best=d;s=p[k].s}
   }
   if(best<240**2)q.near.push({r,s,best})
 }
 q.near.sort((a,b)=>a.best-b.best)
}
// Smooth adjacent segment tangents so a vehicle on an offset lane turns
// continuously across the sampled points instead of snapping at each seam.
const prev={},next={}
function project(a,out){
 const road=a.r.road
 riverSample(road,a.s,0,a)
 riverSample(road,a.s-4.6,0,prev);riverSample(road,a.s+4.6,0,next)
 const h=atan2(next.x-prev.x,prev.z-next.z),w=a.lane+a.skid
 a.heading=h+(a.d<0?PI:0)-a.turn
 a.bend=angle(next.a-prev.a)/9.2
 a.lastX=out.x=a.x+cos(h)*w;a.lastZ=out.z=a.z+sin(h)*w
}
function lightAt(a,margin){
 for(const l of a.r.lights){
   const gap=(l.s-a.s-l.skew*a.lane)*a.d
   if(gap>=l.radius+margin-.1&&gap<l.radius+margin+68)return l
 }
}
function place(q,g,i,foot,initial){
 const slots=foot?q.walk:q.cars,a=slots[i],actor=foot?g.crowd[i]:g.traffic[i]
 const pick=q.near[i%4<2?0:(1+(i>>2)%max(1,q.near.length-1))%q.near.length],r=a.r=pick.r
 const road=r.road,h=riverSample(road,pick.s,0,next).a
 const facing=cos(g.a-h)>0?1:-1
 const d=a.d=(i&1?-1:1)*facing
 const sidewalk=road.width*.5+1.02
 a.lane=foot?(i%4<2?1:-1)*(sidewalk+.29*d):d*min(4.15,road.width*.24)
 a.skid=a.turn=0
 const sign=(initial?(i%4<2?1:-1)*facing:-d)
 const span=foot?149:393,gap=foot?2.8:10.5,edge=foot?8:27
 let best=-1,candidate=pick.s
 for(let k=0;k<48;k++){
   const range=initial&&k<12?edge+(i*(foot?37:43)+k*17)%(span-edge):span+(foot?24:42)-(i*7+k*13)%(foot?47:205)
   let s=pick.s+sign*range*(k<25?1:-1)
   if(s<9||s>road.length-9)s=2*pick.s-s
   if(s<9||s>road.length-9)continue
   let space=gap
   for(const l of r.lights)space=min(space,abs(s-l.s+a.lane*l.skew)-l.radius-1)
   if(space<=0)continue
   for(let j=0;j<slots.length;j++){
     const b=slots[j]
     if(j!==i&&b.r===r&&a.lane*b.lane>0)space=min(space,abs(s-b.s))
   }
   if(space>best){best=space;candidate=s}
   if(space>=gap)break
 }
 a.s=candidate
 project(a,actor)
 actor.angle=a.heading
 if(foot){
   resetAttention(actor);resetActivity(actor)
   actor.neighborhood=reachIndex(actor.x,actor.z)
   const belt=actor.neighborhood/5|0
   actor.carry=belt===2&&i%3===0?2:belt===4&&i%2?1:i%4
   actor.hat=belt===0||belt===4&&i%3===1
   actor.style=(actor.neighborhood+i)%3
   actor.speed=actor.turn=actor.look=actor.phone=actor.wave=actor.talk=actor.panic=0
   actor.social=actor.pause=actor.wait=actor.cross=false;actor.chatUntil=0
 }else{
   a.committed=null;actor.a=a.heading;actor.nx=actor.x;actor.nz=actor.z
   actor.dir=(round(a.heading/(PI*.5))+4)%4
   actor.steering=actor.yawRate=actor.slide=actor.brake=actor.pass=actor.turnIntent=0
   prepareDriver(actor,g)
   const light=lightAt(a,stopLine)
   actor.v=min(actor.pace,light?sqrt(max(0,5*((light.s-a.s-light.skew*a.lane)*d-light.radius-stopLine))):actor.pace)
 }
}
function crossing(g,p,a,time){
 const l=lightAt(a,.42)
 if(!l)return false
 const gap=(l.s-a.s-l.skew*a.lane)*a.d-l.radius-.42
 if(gap>.14)return false
 if(riverSignal(l.j,time,l.along)!==2||riverSignal(l.j,time+9,l.along)!==2)return true
 for(let j=0;j<g.count;j++){
   const c=g.traffic[j]
   if(!c.alive)continue
   const x=p.x-c.x,z=p.z-c.z
   if(abs(x)>48||abs(z)>48)continue
   const d=x*sin(c.a)-z*cos(c.a)
   if(d>0&&d<4+c.v*2.6&&abs(x*cos(c.a)+z*sin(c.a))<10)return true
 }
 p.cross=true;p.target=a.s+a.d*(2*l.radius+1.1)
 return false
}
function walk(g,p,a,i,dt,time){
 const dx=g.x-p.x,dz=g.z-p.z,r2=dx*dx+dz*dz
 if(p.cross&&(a.s-p.target)*a.d>0)p.cross=false
 const end=a.d>0?a.r.road.length-a.s:a.s
 if(end<2)a.d=-a.d
 p.wait=!p.cross&&crossing(g,p,a,time)
 const e=g.incident,hit=e&&g.time-e.time<1.3&&(e.x-p.x)**2+(e.z-p.z)**2<18**2
 const near=hit||!g.walking&&r2<18&&g.v>5
 p.panic=near?.83:max(0,p.panic-dt)
 p.startle+=((near?.91:0)-p.startle)*min(1,dt*8)
 p.brace=p.startle
 p.social=!!((g.walking&&g.time<p.chatUntil&&r2<44||g.time<p.peerUntil)&&!p.panic&&!p.cross)
 p.umbrella=g.rain>.35&&p.umbrellaUser&&!p.panic
 p.phone+=((!p.panic&&!p.social&&!p.cross&&p.carry===2&&sin(time*.48+i)>.35?1:0)-p.phone)*min(1,dt*5)
 p.talk+=((p.social?1:0)-p.talk)*min(1,dt*6)
 noticeStunt(g,p,i,dt)
 const belt=p.neighborhood/5|0
 const fitness=belt===0&&i%3===0&&g.day>.32
 const nightMarket=belt===4&&g.day<.32&&i%4===1
 const jogging=(fitness||runner(i,p,time))&&!nightMarket&&!p.cross&&p.phone<.5
 if(nightMarket&&!p.panic&&!p.cross&&r2<90)p.wave=max(p.wave||0,max(0,sin(time*1.67+i))*.74)
 const rush=g.rain>.35&&!p.umbrella?1.42:1
 const target=p.wait||p.social?0:p.panic?3.62:p.cross?2.05:jogging?2.68:p.pace*rush*(nightMarket?.84:1)*(1+.055*sin(i+time*.97))
 p.speed+=clamp(target-p.speed,-dt*4.4,dt*3.23)
 if(!p.wait)a.s+=a.d*p.speed*dt
 a.skid+=(Math.sign(a.lane)*(r2<(g.walking?2.8:7.5)?.46:0)-a.skid)*min(1,dt*5.1)
 project(a,p)
 p.angle+=clamp(angle(a.heading-p.angle),-dt*7,dt*7)
 const gaze=hit?atan2(e.x-p.x,p.z-e.z)-p.angle:r2<125?atan2(dx,-dz)-p.angle:sin(i+time*.93)*(p.wait?.92:.13)
 p.look+=(-clamp(angle(gaze),-.78,.78)-p.look)*min(1,dt*6.4)
 p.gait=p.wait?'Wait':p.panic?'Flee':p.social?'Chat':p.cross?'Cross':p.phone>.65?'Phone':jogging?'Jog':'Walk'
 p.phase+=p.speed*dt*3.1;p.foot=p.cross?0:.135;p.floor=a.y+p.foot
 p.axis=a.r.road.along;p.side=Math.sign(a.lane);p.dir=a.d;p.u=a.s;p.offset=0
}
function drive(q,g,c,a,i,dt,time){
 const road=a.r.road,dir=a.d,v=max(0,c.v)
 // Contacts are solved after routing. Carry the position correction into
 // this car's own tangent frame before the next centreline projection.
 const dx=c.x-a.lastX,dz=c.z-a.lastZ
 if(dx||dz){
   const s=sin(a.heading),h=cos(a.heading)
   a.s=clamp(a.s+dir*(dx*s-dz*h),0,road.length)
   a.skid+=dir*(dx*h+dz*s)
 }
 // Keep signed momentum after a hit. The lane controller may resume
 // only after the body has skidded and the tyres have begun to grip again.
 if(c.stunned>.35&&(abs(c.slide)>.28||abs(c.yawRate)>.13||c.v<-.12)){
   const prev=c.v,slip=c.slide,omega=c.yawRate,w=1-.24*(g.wetness||0)
   const yaw=omega*dt,theta=c.a-a.heading
   const forward=prev*cos(theta)-slip*sin(theta),side=prev*sin(theta)+slip*cos(theta)
   a.s=clamp(a.s+dir*forward*dt,0,road.length)
   const bound=road.width*.5-.98
   a.skid=clamp(a.skid+dir*side*dt,-bound-a.lane,bound-a.lane)
   project(a,c)
   const braking=max(0,1-dt*7.4*w/max(.01,hypot(prev,slip)))
   c.v=(prev*cos(yaw)+slip*sin(yaw))*braking
   c.slide=(slip*cos(yaw)-prev*sin(yaw))*braking*exp(-1.2*dt*w)
   c.a+=yaw;c.yawRate*=exp(-2.65*dt*w)
   c.tilt=clamp(-side*.011,-.17,.17);c.dive=.041;c.brake=1
   c.stunned=max(0,c.stunned-dt);c.hazards=max(0,c.hazards-dt)
   c.odometer+=dt*prev;return
 }
 const light=lightAt(a,stopLine)
 const distance=light?(light.s-a.s-light.skew*a.lane)*dir-light.radius-stopLine:Infinity
 const wet=1-.22*(g.wetness??g.rain)
 let room=Infinity
 let demand=min(c.pace*wet,sqrt(3.35*wet/max(.001,abs(a.bend))))
 const stop=light&&riverSignal(light.j,time,light.along)
 if(!light)a.committed=null
 else if(stop===1&&distance<v*v/(10*wet)&&v>3)a.committed=light
 c.redWait=!!light&&stop!==2&&a.committed!==light
 let halt=c.redWait?max(0,distance):Infinity
 if(light&&!c.redWait&&distance<28){
   // The amber interval may leave the last vehicle clearing a long
   // diagonal junction. Hold entry until the crossing lane clears.
   for(let k=0;k<g.count;k++){
     const b=q.cars[k],o=g.traffic[k]
     if(b.r===a.r||abs(o.x-light.j.x)>32||abs(o.z-light.j.z)>32)continue
     if(!o.redWait&&o.v>.5&&hypot(o.x-light.j.x,o.z-light.j.z)<light.radius+5){
       halt=max(0,distance);break
     }
   }
 }
 for(let k=0;k<g.count;k++){
   const b=q.cars[k]
   if(b===a||b.r!==a.r||b.d!==dir)continue
   const gap=(b.s-a.s)*dir
   if(gap>0&&gap<52){
     const lead=max(0,g.traffic[k].v)
     room=min(room,max(0,gap-5.45))
     demand=min(demand,max(0,lead+(gap-6.5-v*c.headway)*.67),sqrt(lead*lead+7*max(0,gap-6.5)))
   }
 }
 const f=sin(c.a),h=cos(c.a),other=g.shared?.obstacles
 c.blocked=false
 const n=other?.length||0
 for(let k=-2;k<g.walkers+n;k++){
   if(k===-2&&g.aboveStreet||k===-1&&g.parkAbove)continue
   const p=k===-2?g:k===-1?g.walking&&g.park:k<g.walkers?g.crowd[k]:other[k-g.walkers]
   if(!p||k>=0&&k<g.walkers&&!p.cross)continue
   const x=p.x-c.x,z=p.z-c.z,d=x*f-z*h
   if(d<0||d>55||abs(x*h+z*f)>(k>=0&&k<g.walkers?5.6:2.52))continue
   const gap=max(0,d-5.4)
   halt=min(halt,gap)
   c.blocked=true
 }
 const end=dir>0?road.length-a.s:a.s,radius=min(4.15,road.width*.24)
 if(end<32)demand=min(demand,sqrt(12+5*max(0,end-radius-3)))
 c.stunned=max(0,(c.stunned||0)-dt);c.hazards=max(0,(c.hazards||0)-dt)
 if(c.stunned)demand=0
 room=min(room,halt)
 demand=min(demand,sqrt(6.3*wet*halt),halt*1.86)
 let acceleration=clamp((demand-v)*2.8,-7.8*wet,c.power)
 if(halt<.35+v*v/(6.4*wet))acceleration=min(acceleration,-min(8.6*wet,v*v/(2*max(.01,halt))))
 c.v=min(room/max(.000001,dt),max(0,v+acceleration*dt));c.brake=+(acceleration<-.65);c.accel=acceleration
 c.odometer+=c.v*dt;c.indicator=end<17?-1:0
 if(end<radius+2||a.turn){
   a.turn+=c.v*dt/radius
   if(a.turn>=PI){a.d=-dir;a.turn=0}
   a.lane=a.d*radius*cos(a.turn)
   a.s=(dir>0?road.length-radius-2:radius+2)+dir*radius*sin(a.turn)
 }else a.s+=dir*c.v*dt
 a.skid+=(c.slide*dir-a.skid*1.47)*dt
 c.slide*=Math.exp(-dt*3.2)
 project(a,c)
 const yaw=angle(a.heading-c.a)
 c.a+=c.yawRate*dt+yaw*min(1,dt*(c.stunned?2.2:13))
 c.yawRate*=Math.exp(-4*dt)
 if(abs(c.yawRate)<.001)c.yawRate=0
 c.steering+=(clamp(a.bend*dir*2.65-(a.turn?.58:0),-.61,.61)-c.steering)*min(1,dt*11)
 c.tilt+=((c.bike?1:-.16)*Math.atan(a.bend*c.v*c.v*dir/9.81)-c.tilt)*min(1,dt*5)
 c.dive+=(-acceleration*.005-c.dive)*min(1,dt*7)
 c.dir=(round(c.a/(PI*.5))+4)%4
 c.nx=c.x+sin(c.a)*30;c.nz=c.z-cos(c.a)*30
}
export function updateRiverTraffic(g,dt){
 const q=cache.get(g)||allocate(g)
 locate(q,g)
 const level=clamp(g.cpuPressure|0,0,3),density=g.shared?.density??g.density,time=g.shared?.time??g.time
 g.count=q.near.length&&g.mode!=='Drag'?min(cars[level],round(.6*density)):0
 g.walkers=q.near.length?min(walkers[level],g.qualityLevel===0?24:48,round(.48*density)):0
 for(let i=0;i<g.traffic.length;i++){
   const c=g.traffic[i],a=q.cars[i]
   if(!(c.alive=i<g.count)){a.r=null;continue}
   if(!a.r||(c.x-g.x)**2+(c.z-g.z)**2>510**2)place(q,g,i,false,!a.r)
 }
 for(let i=0;i<g.crowd.length;i++){
   const p=g.crowd[i],a=q.walk[i]
   if(!(p.active=i<g.walkers)){a.r=null;continue}
   if(!a.r||(p.x-g.x)**2+(p.z-g.z)**2>290**2)place(q,g,i,true,!a.r)
   walk(g,p,a,i,dt,time)
 }
 for(let i=0;i<g.count;i++)drive(q,g,g.traffic[i],q.cars[i],i,dt,time)
}

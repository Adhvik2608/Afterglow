// Special routes share the Pearl Keys deck geometry. Longitudinal s is in
// metres. Centrelines are straight tangents with circular connector curves.
import {routeHeight} from './infrastructure.js'
const {abs,cos,sin,min,max,PI,sqrt,atan2}=Math
const clamp=(v,a,b)=>min(b,max(a,v))
const X=1716,Z=-4092,r=5.25,arc=PI*r/2
export function closedLane(x,z,d){
 // The east side of Gantry Works is fenced off. Divert northbound
 // traffic a block in advance, leaving the west lane open. Eastbound
 // civilian drivers bypass the stunt ramps via the neighbouring street.
 return d===0&&x===1452&&z===-4224||
        d===1&&z===-4356&&x>=1320&&x<2112
}
function route(c){return (c.id/3|0)%8}
function length(k){return k<4?724:k<6?114-6.1-r+arc+227-r:491-r+arc+114-6.1-r}
function path(k,s,p){
 // Mirroring both axes gives the opposite carriageway and the other T.
 const sign=k&1?-1:1
 let x,z,a,bend=0
 if(k<4){x=362-s;z=k<2?-2.18:-6.1;a=-PI/2}
 else if(k<6){
   const u=s-(114-6.1-r)
   if(u<0){x=-135;z=-114+s;a=PI}
   else if(u<arc){
     const t=u/r;x=-135-r+r*cos(t);z=-6.1-r+r*sin(t);a=PI+t;bend=1/r
   }else{x=-135-r-(u-arc);z=-6.1;a=-PI/2}
 }else{
   const u=s-(491-r)
   if(u<0){x=362-s;z=-6.1;a=-PI/2}
   else if(u<arc){
     const t=u/r;x=-129+r-r*sin(t);z=-6.1-r+r*cos(t);a=-PI/2+t;bend=1/r
   }else{x=-129;z=-6.1-r-(u-arc);a=0}
 }
 p.x=X+x*sign;p.z=Z+z*sign;p.a=a+(sign<0?PI:0);p.bend=bend
 return p
}
export function deckPose(c){
 if(!c.express){c.roadY=undefined;c.roadGrade=0;return}
 const y=routeHeight(c.x,c.z,Infinity)
 c.roadY=y??0
 const dx=sin(c.a),dz=-cos(c.a)
 c.roadGrade=.5*((routeHeight(c.x+dx,c.z+dz,Infinity)??0)-(routeHeight(c.x-dx,c.z-dz,Infinity)??0))
}
const sample={},lead={}
function closest(k,x,z){
 let best=Infinity,s=0
 for(let t=0;t<length(k);t+=8){
   path(k,t,sample)
   const d=(sample.x-x)**2+(sample.z-z)**2
   if(d<best){best=d;s=t}
 }
 path(k,s,sample)
 return clamp(s+(x-sample.x)*sin(sample.a)-(z-sample.z)*cos(sample.a),0,length(k))
}
export function expressSeed(g,c,initial,n){
 if(c.id%3||abs(g.x-X)>480||abs(g.z-Z)>170)return
 const k=route(c),s=closest(k,g.x,g.z),total=length(k)
 const first=initial?38+(c.id*53)%125:181
 for(let i=0;i<16;i++){
   const u=clamp(s+(i%2!==0?1:-1)*(first+(i>>1)*21),4,total-16)
   path(k,u,sample)
   const d=(sample.x-g.x)**2+(sample.z-g.z)**2
   if(d<(initial?28:174)**2||d>262**2)continue
   let open=true
   for(let j=0;j<n;j++){
     const b=g.traffic[j]
     if(c!==b&&(sample.x-b.x)**2+(sample.z-b.z)**2<16**2){open=false;break}
   }
   if(!open)continue
   c.express=true;c.arcS=u;c.x=sample.x;c.z=sample.z;c.a=sample.a
   c.dir=(Math.round(c.a*2/PI)+4)%4
   c.v=sample.bend?4.8:min(19,(total-u)*.43)
   c.turnIntent=c.indicator=0;c.driftOffset=0;c.accel=0;c.lastRoadX=c.x;c.lastRoadZ=c.z
   deckPose(c)
   return
 }
}
export function expressStep(g,c,dt,d2){
 const k=route(c),total=length(k),wet=g.wetness??g.rain??0
 if(!Number.isFinite(c.arcS)){
   c.arcS=closest(k,c.x,c.z);c.driftOffset=0;c.lastRoadX=c.x;c.lastRoadZ=c.z
 }
 const s=c.arcS
 path(k,s,sample)
 const f=sin(sample.a),h=cos(sample.a),end=total-s
 const turn=k<4?Infinity:(k<6?114-6.1-r:491-r)-s
 const bending=turn>=-arc&&turn<45
 // A vehicle joining the outside lane gives priority to through traffic.
 let desired=min(c.pace*1.69*(1-.21*wet),sqrt(50+6*max(0,end-4)))
 if(bending)desired=min(desired,sqrt(23+6.4*max(0,turn)))
 c.indicator=bending?1:0;c.redWait=false;c.blocked=false
 const near=d2<125**2
 if(near||c.stunned||end<35||bending||((g.frame+c.id)&3)===0){
   const peers=g.shared?.obstacles
   for(let i=-2;i<g.count+(peers?.length||0);i++){
     const b=i===-2?g:i===-1?g.walking&&g.park:i<g.count?g.traffic[i]:peers[i-g.count]
     if(!b||b===c)continue
     const x=b.x-c.x,z=b.z-c.z,d=x*f-z*h
     if(d< -7||d>76||abs(x*h+z*f)>9)continue
     const floor=i===-2&&g.walking?g.character.floorY:i<0?g.vehicleY:b.roadY
     if(abs((floor??0)-c.roadY)>1.88&&abs(d)<16)continue
     if(i>=0&&i<g.count&&!b.express&&c.roadY>2&&end>40)continue
     if(k>=4&&k<6&&turn>0&&turn<17&&b.express&&route(b)<4&&abs(b.z-(Z+(k&1?6.1:-6.1)))<2){
       const gap=(b.x-c.x)*(k&1?-1:1)
       if(gap> -6&&gap<b.v*1.7){desired=min(desired,max(0,turn-6));c.blocked=true}
     }
     if(d<0||abs(x*h+z*f)>2.5)continue
     const speed=i===-2?g.walking?0:g.speed:i===-1?0:b.v||0
     const v=max(0,speed*cos((b.a??0)-sample.a))
     desired=min(desired,max(0,v+.68*(d-6-c.v*c.headway)),sqrt(v*v+7*max(0,d-5)))
     c.blocked=true
   }
   c.roadLimit=desired
 }else desired=min(desired,c.roadLimit??desired)
 c.stunned=max(0,c.stunned-dt);c.hazards=max(0,c.hazards-dt)
 if(c.stunned)desired=0
 const old=c.v
 c.accel+=clamp(clamp((desired-c.v)*2,-9+wet,c.power)-c.accel,-dt*28,dt*12)
 c.v=max(0,c.v+c.accel*dt);c.brake=+(c.accel<-.65||c.stunned>0)
 const distance=(old+c.v)*.5*dt
 const dx=c.x-c.lastRoadX,dz=c.z-c.lastRoadZ
 c.arcS=clamp(s+distance+dx*f-dz*h,0,total)
 c.driftOffset+=(dx*h+dz*f)+(c.slide-1.5*c.driftOffset)*dt
 c.slide*=Math.exp(-3.2*dt);c.yawRate*=Math.exp(-4*dt)
 path(k,c.arcS,lead)
 c.lastRoadX=c.x=lead.x+c.driftOffset*cos(lead.a)
 c.lastRoadZ=c.z=lead.z+c.driftOffset*sin(lead.a)
 const yaw=atan2(sin(lead.a-c.a),cos(lead.a-c.a))
 c.a+=c.yawRate*dt+yaw*min(1,dt*(c.stunned?2.6:17))
 c.steering+=(Math.atan(lead.bend*2.76)-c.steering)*min(1,dt*11)
 c.tilt+=((c.bike?-.91:.049)*Math.atan(lead.bend*c.v*c.v/9.81)-c.tilt)*min(1,dt*6)
 c.dive+=(c.accel*.0034-c.dive)*min(1,dt*8);c.odometer+=distance
 c.dir=(Math.round(lead.a*2/PI)+4)%4
 deckPose(c)
 if(c.arcS>=total){
   c.express=false;deckPose(c)
   c.nx=Math.round(c.x/132)*132;c.nz=Math.round(c.z/132)*132
   c.turnIntent=c.pass=c.hold=c.linger=c.lag=c.recheck=0;c.corner=c.committed=false
 }
}

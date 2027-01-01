import {chassisWidth,chassisLength,vehicleImpact} from './impacts.js'
import {heightAt} from './terrain.js'
import {vehicleStumble,tumble} from './balance.js'
import {eventCars} from './street-rival.js'
import {streetRoster} from './street-visits.js'
const {max,min,sin,cos,abs,hypot,ceil,exp,sign}=Math
const clamp=(v,l,h)=>max(l,min(v,h))
const result={}
// Sweep a standing capsule against the rounded perimeter of the chassis.
// Use the entry face even if the centreline has already crossed the body.
// Long discontinuities are spawn/teleport events and get a local test.
export function capsule(c,x,z,x0,z0,r=.31){
 const s=sin(c.a),h=cos(c.a),dx=x-c.x,dz=z-c.z
 const w=chassisWidth(c),l=chassisLength(c)
 const u=dx*h+dz*s,v=dx*s-dz*h
 let mx=(x-x0)-c.x+(c.oldX??c.x),mz=(z-z0)-c.z+(c.oldZ??c.z)
 if(!Number.isFinite(mx+mz)||mx*mx+mz*mz>12**2)mx=mz=0
 const du=mx*h+mz*s,dv=mx*s-mz*h
 if(abs(u)>w+r+abs(du)||abs(v)>l+r+abs(dv))return
 const n=max(1,ceil(max(abs(du),abs(dv))/.21))
 for(let i=0;i<=n;i++){
   const t=1-i/n,a=u-du*t,b=v-dv*t
   if(abs(a)>=w+r||abs(b)>=l+r)continue
   let nx=a-clamp(a,-w,w),nz=b-clamp(b,-l,l)
   const d2=nx*nx+nz*nz
   if(d2>=r*r)continue
   let penetration
   if(d2>1e-10){
     const d=Math.sqrt(d2)
     nx/=d;nz/=d;penetration=r-d
   }else if(w-abs(a)<l-abs(b)){
     nx=sign(a)||1;nz=0;penetration=r+w-abs(a)
   }else{
     nx=0;nz=sign(b)||1;penetration=r+l-abs(b)
   }
   const push=penetration-t*(du*nx+dv*nz)
   if(push<=0)continue
   result.nx=nx*h+nz*s;result.nz=nx*s-nz*h
   result.depth=push+.002
   result.side=a;result.forward=nz
   return result
 }
}
const road=c=>c.roadY??heightAt(c.x,c.z)
const close=(a,b,d)=>abs(a.x-b.x)<d&&abs(a.z-b.z)<d
function level(y,c){const dy=y-road(c);return dy> -1.55&&dy<(c.bike?1.21:1.53)}
function stopInward(g,nx,nz){
 const p=g.character
 const incoming=min(0,p.vx*nx+p.vz*nz)
 p.vx-=nx*incoming;p.vz-=nz*incoming
 g.v=hypot(p.vx,p.vz);g.speed=g.speed<0?-g.v:g.v
 return -incoming
}
function walkCar(g,c){
 const p=g.character
 if(!close(g,c,9)||p.entry||p.vault||p.mantleTime||p.gripWall||p.mode==='Swim')return
 if(!level((p.floorY??heightAt(g.x,g.z))+(p.height||0),c))return
 const hit=capsule(c,g.x,g.z,g.sweepX,g.sweepZ)
 if(!hit)return
 const {nx,nz,depth}=hit
 g.x+=nx*depth;g.z+=nz*depth
 const rag=p.ragdoll
 if(rag?.active){
   for(const n of rag.points){n.x+=nx*depth;n.z+=nz*depth}
   return
 }
 const v=stopInward(g,nx,nz)
 const kick=(c.v||0)*hit.forward+(c.slide||0)*(nx*cos(c.a)+nz*sin(c.a))
 if(p.actionLock||max(v,kick)<1.55)return
 vehicleStumble(g,{x:c.x,z:c.z,v:max(v,kick)})
 if(kick>6.5&&g.drivers){
   tumble(g,'traffic',nx*kick*.72,nz*kick*.72)
   g.notify?.('bodyContact')
 }
 if(kick>1.5&&!c.fixed){
   c.stunned=max(c.stunned||0,1.25);c.hazards=2.6;c.recheck=0
   c.v*=.88
   if(!c.rival)g.shared?.onHit(c,{x:g.x,z:g.z,nx:-nx,nz:-nz,deltaV:min(5,kick*.5)})
 }
}
// Preserve the scheduled route as a reference point. Feed an independent
// displacement and velocity back into the world after each route update.
export function prepareCrowd(g){
 for(let i=0;i<g.walkers;i++){
   const p=g.crowd[i],b=p.contactBody
   if(!b)continue
   if(p.x===b.x&&p.z===b.z){p.x=b.baseX;p.z=b.baseZ}
   else if(!close(b,p,3))p.contactBody=null
 }
}
function scatter(g,p,b,c,y){
 if(!close(c,p,10)||!level(y,c))return
 const hit=capsule(c,p.x,p.z,b?.x??p.x,b?.z??p.z,.32)
 if(!hit)return
 const {nx,nz,depth,side,forward}=hit
 const s=sin(c.a),h=cos(c.a),right=nx*h+nz*s
 const speed=c===g?g.speed:c.v
 const closing=max(0,speed*forward+(c.slide||0)*right-(b?.vx||0)*nx-(b?.vz||0)*nz)
 p.x+=nx*depth;p.z+=nz*depth
 if(!b)b=p.contactBody={vx:0,vz:0,lock:0,ox:0,oz:0}
 if(b.lock>0||closing<.65)return
 const wet=g.wetness??g.rain??0
 const kick=min(7.8,closing*.76)
 const across=sign(side)||(p.actorId%2?-1:1)
 // Ensure even a centred strike clears a wide vehicle before the return
 // spring engages. At a slow crawl this becomes a small step aside.
 const reach=chassisWidth(c)+.4-min(abs(side),1)
 const escape=abs(forward)*across*min(10.8,reach*7.7,.65+closing*.66)
 b.vx=nx*kick+h*escape;b.vz=nz*kick+s*escape
 b.lock=.38+min(.96,.048*closing)+.11*wet
 b.stagger=min(1,.1+closing*.1)
 b.direction=sign(nx*cos(p.angle)+nz*sin(p.angle))||across
 p.panic=max(p.panic||0,b.lock+.7);p.phone=0;p.umbrella=false
 if(c.fixed)return
 // A bounded normal impulse on the car, with yaw at the actual side
 // of contact. A glancing touch never arbitrarily brakes the whole car.
 const mass=c.vehicle?.mass||c.mass||1570
 const delta=min(closing*.22,(kick+.16*closing)*74/mass)
 if(c===g){
   g.speed-=delta*forward;g.v=abs(g.speed);g.slide-=delta*right
   g.yawRate=clamp((g.yawRate||0)-.12*delta*side*forward,-3.65,3.65)
   g.shake=max(g.shake||0,min(.32,delta*.33))
   if(closing>1.6){
     if(g.activity?.active)g.activity.clean=false
     if(!(g.time<g.bodySoundAfter)){g.notify?.('bodyContact');g.bodySoundAfter=g.time+.23}
   }
 }else{
   c.v-=delta*forward;c.slide=(c.slide||0)-delta*right
   c.stunned=max(c.stunned||0,.8);c.recheck=0
 }
}
function person(g,p,dt){
 const x=p.x,z=p.z,y=p.floor??heightAt(x,z)+(p.foot||0)
 let b=p.contactBody
 if(b&&(abs(b.baseX-x)+abs(b.baseZ-z)>3||b.id!==p.actorId||g.time-b.time>.24)){
   p.contactBody=b=null
 }
 if(b){
   b.lock=max(0,b.lock-dt)
   const friction=5.3-1.4*(g.wetness??g.rain??0)
   const decay=exp(-dt*friction)
   b.ox+=b.vx*(1-decay)/friction;b.oz+=b.vz*(1-decay)/friction
   b.vx*=decay;b.vz*=decay
   if(!b.lock){
     const len=hypot(b.ox,b.oz)
     const ease=min(.99,dt*min(4.8,3.25/max(.01,len)))
     b.ox*=1-ease;b.oz*=1-ease
   }
   p.x+=b.ox;p.z+=b.oz
 }
 if(g.walking){
   const player=g.character,dx=g.x-p.x,dz=g.z-p.z,d=hypot(dx,dz)
   if(d<.64&&!player.entry&&!player.ragdoll?.active&&abs((player.floorY??0)+(player.height||0)-y)<1.58){
     const nx=d>.0001?dx/d:-sin(g.a),nz=d>.0001?dz/d:cos(g.a),move=.642-d
     const k=p.sit?.98:.62
     g.x+=nx*move*k;g.z+=nz*move*k
     p.x-=nx*move*(1-k);p.z-=nz*move*(1-k)
     const speed=stopInward(g,nx,nz)
     if(!b)b=p.contactBody={vx:0,vz:0,lock:0}
     if(speed>1.2&&!b.lock){
       b.lock=.34;b.vx=-nx*speed*.33;b.vz=-nz*speed*.33
       b.direction=sign(-nx*cos(p.angle)-nz*sin(p.angle));b.stagger=min(.62,speed*.1)
       if(speed>4.5)vehicleStumble(g,{x:p.x,z:p.z,v:3})
     }
   }
   if(g.parkBody)scatter(g,p,p.contactBody,g.parkBody,y)
 }else scatter(g,p,b,g,y)
 if(g.activity.rival.visible)scatter(g,p,p.contactBody,g.activity.rival,y)
 for(const c of eventCars(g.activity))scatter(g,p,p.contactBody,c,y)
 // Limit the local crowd solver to the playable area, including intersections.
 if(close(p,g,42)&&!g.shared?.following){
   for(let k=0;k<g.count;k++){
     const c=g.traffic[k]
     if(close(p,c,6))scatter(g,p,p.contactBody,c,y)
   }
   for(const c of g.cops)if(c.alive)scatter(g,p,p.contactBody,c,y)
 }
 b=p.contactBody
 if(!b)return
 b.ox=p.x-x;b.oz=p.z-z;b.x=p.x;b.z=p.z
 b.baseX=x;b.baseZ=z;b.time=g.time;b.id=p.actorId
 if(!b.lock&&abs(b.ox)+abs(b.oz)<.001){p.contactBody=null;return}
 if(b.lock>0){
   p.brace=max(p.brace||0,b.lock);p.startle=max(p.startle||0,b.lock)
 }
}
export function bodyContacts(g,dt){
 if(g.room||g.garage)return
 const rival=g.activity.rival,parked=eventCars(g.activity)
 const car=g.walking?(g.parkBody??={}):g
 if(g.walking){
   Object.assign(car,g.park,{v:0,yawRate:0,slide:0,vehicle:g.vehicle,fixed:true,roadY:g.vehicleY})
 }else{
   g.oldX=g.sweepX;g.oldZ=g.sweepZ;g.roadY=g.vehicleY
 }
 for(let k=0;k<g.count+g.cops.length;k++){
   const c=k<g.count?g.traffic[k]:g.cops[k-g.count]
   if(!c.alive)continue
   if(g.walking){
     walkCar(g,c)
     if(!g.shared?.following&&close(c,car,6)&&abs(road(c)-road(car))<1.56)vehicleImpact(c,car,g)
   }
   if(rival.visible&&close(c,rival,6)&&abs(road(c)-road(rival))<1.56)vehicleImpact(c,rival,g)
   for(const v of parked)if(close(c,v,6)&&abs(road(c)-road(v))<1.56)vehicleImpact(c,v,g)
 }
 // Settle the player last. An AI pair, patrol or roadside obstruction
 // can push another car back into the player after its original sweep.
 if(!g.walking){
   for(let pass=0;pass<3;pass++){
     const x=g.x,z=g.z
     for(let k=0;k<g.count+g.cops.length;k++){
       const c=k<g.count?g.traffic[k]:g.cops[k-g.count]
       if(c.alive&&close(g,c,5.7)&&abs(g.vehicleY-road(c))<1.65)vehicleImpact(g,c)
     }
     if(rival.visible&&close(g,rival,5.7)&&abs(g.vehicleY-road(rival))<1.65)vehicleImpact(g,rival)
     for(const c of parked)if(close(g,c,5.7)&&abs(g.vehicleY-road(c))<1.65)vehicleImpact(g,c)
     if(abs(x-g.x)+abs(z-g.z)<.0001)break
   }
 }
 if(g.walking){
   if(rival.visible)walkCar(g,rival)
   for(const v of parked)walkCar(g,v)
 }
 const people=streetRoster(g,true)
 for(let i=0;i<people.walkers;i++){
   const p=people.crowd[i]
   if(p.contactBody||close(p,g,48)){
     person(g,p,dt)
     if(i<g.walkers&&p!==g.crowd[i])g.crowd[i].contactBody=p.contactBody
   }
 }
}

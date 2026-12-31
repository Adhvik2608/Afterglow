import {crime} from './city-pursuit.js'
import {LIMIT} from './districts.js'
const {abs,sin,cos,min,max,hypot,exp}=Math
const clamp=(v,l,h)=>max(l,min(h,v))
// X points east, Z south. Positive yaw rotates a northbound car to the
// right. Work in world m/s until all impulses have been accumulated.
function driver(b,g,ai){
 const bike=g.bike||g.vehicle?.shape==='bike'
 b.x=g.x;b.z=g.z;b.s=sin(g.a);b.c=cos(g.a)
 b.length=bike?1:1.94;b.width=bike?.31:.87
 const mass=g.vehicle?.mass||g.mass||(g.police?1840:1510)
 b.invMass=1/mass
 b.invYaw=g.inertia>0?1/g.inertia:3*b.invMass/(b.length*b.length+b.width*b.width)
 const forward=ai?g.v:g.speed,right=g.slide||0
 b.vx=b.s*forward+b.c*right;b.vz=-b.c*forward+b.s*right
 b.spin=g.yawRate||0
}
const player={},other={}
function witness(g,c,x,z,deltaV){
 // Bystanders need a single recent event, independent of particle and
 // damage cooldowns. A struck driver brakes, pauses and uses hazards.
 if(deltaV>2.35){
   const e=g.incident??={}
   if(e.time===undefined||g.time-e.time>.48||deltaV>e.deltaV){
     e.x=x;e.z=z;e.time=g.time??0;e.deltaV=deltaV
     e.kind=c?c.police?'police':'traffic':'wall'
   }
   if(c&&!c.police){
     c.stunned=min(5.4,1.2+deltaV*.16)
     c.hazards=c.stunned+1.7;c.caution=c.hazards+1;c.recheck=0
   }
 }
 }
// Generate one record for the impact particles, audio and deformation.
// Cooldown affects effects and wear only, never the physical response.
function report(g,c,x,z,nx,nz,closing,deltaV,rub,material){
 const scrape=rub>5&&closing<3
 if(scrape&&material!=='wood'){
   g.spark=max(g.spark||0,min(.14,rub*.005))
   g.sparkSide=nx*player.c+nz*player.s>0?-1:1
 }
 witness(g,c,x,z,deltaV)
 if(deltaV<1.6&&!scrape)return
 const impact=g.impact??={}
 if((g.hit>0||impact.time===g.time&&g.time!==undefined)&&deltaV<(impact.deltaV||0)*1.65+2)return
 const dx=x-player.x,dz=z-player.z
 impact.x=x;impact.z=z;impact.nx=nx;impact.nz=nz
 impact.side=clamp(dx*player.c+dz*player.s,-player.width,player.width)
 impact.forward=clamp(dx*player.s-dz*player.c,-player.length,player.length)
 impact.closing=closing;impact.deltaV=deltaV;impact.time=g.time??0
 impact.material=c?'metal':material
 impact.kind=!c?'wall':c.police?'police':'traffic'
 // Sliding contact can score the clear coat without crushing the panel.
 if(g.scuffs&&(deltaV>=1.6||scrape&&closing>.22)){
   const front=clamp(.5+.39*impact.forward,0,1),right=clamp(.5+.74*impact.side,0,1)
   const amount=min(1,(deltaV*.047+rub*.014)*min(1,closing*.75))
   for(let i=0;i<4;i++){
      const w=(i<2?front:1-front)*(i&1?right:1-right)
      g.scuffs[i]=min(1,g.scuffs[i]+1.56*w*amount)
   }
 }
 if(deltaV<1.6)return
 if(!c?.received)g.shared?.onHit(c,impact)
 // Use the driver's change of velocity, not road speed. A fast scrape
 // therefore does less damage than a hard shunt at a slower road speed.
 const loss=min(.53,.00135*(deltaV-1.6)**1.39)
 g.damage=min(1,(g.damage||0)+loss)
 if(g.mods)g.mods.damage=g.damage
 // Keep deformation local to the impact, including a centred two-rail hit.
 if(g.dents){
   const front=clamp(.5+.46*impact.forward,0,1)
   const right=clamp(.5+.68*impact.side,0,1)
   for(let i=0;i<4;i++){
      const w=(i<2?front:1-front)*(i&1?right:1-right)
      g.dents[i]=min(1,g.dents[i]+loss*3.4*w)
   }
 }
 g.hit=deltaV<5?.12:c?.46:.35
 g.shake=max(g.shake||0,min(1,.041*deltaV))
 g.sparkSide=impact.side<0?-1:1
 if(deltaV<4.5)return
 if(material!=='wood')g.spark=max(g.spark||0,min(.25,.079+.007*deltaV))
 if(g.patrol)crime(g,'IMPACT',deltaV>12?1.12:.42)
 g.notify?.('crash')
}
function finish(b,car,ai){
 const forward=b.s*b.vx-b.c*b.vz
 if(ai)car.v=forward
 else {car.speed=forward;car.v=abs(forward)}
 car.slide=b.c*b.vx+b.s*b.vz
 // The tyre contact patch and chassis dissipate extreme angular spikes.
 car.yawRate=clamp(b.spin,-3.65,3.65)
}
// Planar rigid-body impulse with restitution normal to the surface and
// Coulomb friction along it. The normal points from the obstacle to us.
function solve(g,c,x,z,nx,nz,world,material='stone'){
 const a=player,b=other
 const im=a.invMass+(c?b.invMass:0)
 const ax=x-a.x,az=z-a.z,bx=c?x-b.x:0,bz=c?z-b.z:0
 const an=ax*nz-az*nx,bn=bx*nz-bz*nx
 const at=ax*nx+az*nz,bt=bx*nx+bz*nz
 const aw=a.invYaw,bw=c?b.invYaw:0
 const vx=a.vx-(c?b.vx:0),vz=a.vz-(c?b.vz:0)
 const into=-(vx*nx+vz*nz)
 const closing=into-an*a.spin+(c?bn*b.spin:0)
 if(closing<=0)return 0
 const tangent=vz*nx-vx*nz+at*a.spin-(c?bt*b.spin:0)
 // Suppress micro-bounces at crawl speed. At high speed crushing the
 // bodywork absorbs more energy, so rebound falls with impact speed.
 const bounce=min(1,max(0,(closing-.75)*.6))*(c?.19:material==='wood'?.057:material==='metal'?.176:.135)/(1+closing*.017)
 const j=(1+bounce)*closing/(im+an*an*aw+bn*bn*bw)
 const after=tangent+j*(an*at*aw+bn*bt*bw)
 const friction=j*(c?.28:material==='wood'?.39:material==='metal'?.169:.235)*(1-.24*((world||g).wetness??(world||g).rain??0))
 const f=clamp(-after/(im+at*at*aw+bt*bt*bw),-friction,friction)
 const ix=j*nx-f*nz,iz=j*nz+f*nx
 const v0x=a.vx,v0z=a.vz
 a.vx+=ix*a.invMass;a.vz+=iz*a.invMass
 a.spin+=(j*an+f*at)*aw
 if(c){
   b.vx-=ix*b.invMass;b.vz-=iz*b.invMass
   b.spin-=(j*bn+f*bt)*bw
   if(c.seatIndex!=null){
     c.ownX=ix*a.invMass;c.ownZ=iz*a.invMass;c.ownYaw=(j*an+f*at)*aw
     c.kickX=-ix*b.invMass;c.kickZ=-iz*b.invMass;c.kickYaw=-(j*bn+f*bt)*bw
   }
   finish(b,c,true)
 }else{
   // Keep the chassis outside a static wall even if the corner has
   // already bounced free through rotation. Never boost a wall ride.
   const inward=min(0,a.vx*nx+a.vz*nz)
   a.vx-=inward*nx;a.vz-=inward*nz
   const speed2=a.vx*a.vx+a.vz*a.vz,limit2=v0x*v0x+v0z*v0z
   if(speed2>limit2){
     const ratio=Math.sqrt(limit2/speed2)
     a.vx*=ratio;a.vz*=ratio
   }
 }
 finish(a,g,!!world)
 const deltaV=hypot(a.vx-v0x,a.vz-v0z)
 if(world){
   // Civilian contact never fines, damages or moves the player.
   const severity=deltaV*max(1,b.invMass/a.invMass)
   if(severity>2.35){
     witness(world,g,x,z,severity);witness(world,c,x,z,severity)
     world.shared?.onHit(c,{x,z,nx,nz,deltaV:severity},true)
     if(severity>4.2&&(world.x-x)**2+(world.z-z)**2<28**2&&world.time>(world.clatterAfter||0)){
       world.clatterAfter=world.time+1.1;world.notify?.('shunt')
     }
   }
 }else{
   report(g,c,x,z,nx,nz,closing,deltaV,abs(tangent),material)
   if(!c&&deltaV>.45&&g.velocity){
     // Compression and roll kick at the actual loaded corner.
     const front=clamp(.5+.25*(ax*a.s-az*a.c),0,1),right=clamp(.5+.56*(ax*a.c+az*a.s),0,1)
     for(let i=0;i<4;i++){
       const weight=(i<2?front:1-front)*(i%2?right:1-right)
       g.velocity[i]=clamp(g.velocity[i]+min(1.75,deltaV*.133)*weight,-3.6,3.6)
     }
   }
 }
 return deltaV
}
export function wallImpact(g,hit){
 if(g.walking||!hit)return 0
 const size=hypot(hit.nx,hit.nz)
 if(!size)return 0
 driver(player,g,false)
 return solve(g,null,hit.x,hit.z,hit.nx/size,hit.nz/size,undefined,hit.material)
}
// Half extent of an oriented body projected onto any unit axis.
function radius(b,x,z){
 return abs(x*b.s-z*b.c)*b.length+abs(x*b.c+z*b.s)*b.width
}
// Grid routing ends at the city boundary. Cars already east of it have
// their own surveyed route. Neither a push nor a skid should snap them
// back to the end of the grid, even near the mouth of a connector road.
function displace(c,dx,dz){
 c.x=c.x>LIMIT?c.x+dx:clamp(c.x+dx,-LIMIT,LIMIT)
 c.z=clamp(c.z+dz,-LIMIT,LIMIT)
}
export function vehicleImpact(g,c,world){
 // Remote snapshots are read-only. Network contact uses a short-lived proxy.
 if(g.walking||c.remote||c.peer)return 0
 const dx=g.x-c.x,dz=g.z-c.z
 if(dx*dx+dz*dz>19)return 0
 const a=player,b=other
 driver(a,g,!!world);driver(b,c,true)
 let depth=Infinity,nx=0,nz=0
 for(let i=0;i<4;i++){
   const body=i<2?a:b
   const x=i%2?body.c:body.s,z=i%2?body.s:-body.c
   const distance=x*dx+z*dz
   const overlap=radius(a,x,z)+radius(b,x,z)-abs(distance)
   if(overlap<=0)return 0
   if(overlap>=depth)continue
   depth=overlap
   const sign=distance<0?-1:1
   nx=sign*x;nz=sign*z
 }
 // Use the midpoint of the shared strip as the contact patch. A centered
 // nose-to-tail hit produces no yaw. A strike on one corner spins both cars.
 const tx=-nz,tz=nx,offset=-(dx*tx+dz*tz)
 const ra=radius(a,tx,tz),rb=radius(b,tx,tz)
 const tangent=.5*(min(ra,offset+rb)+max(-ra,offset-rb))
 const normal=.5*depth-radius(a,nx,nz)
 const x=a.x+nx*normal+tx*tangent,z=a.z+nz*normal+tz*tangent
 // Positional correction is independent of the contact velocity. Remove
 // overlaps at rest or while separating without adding kinetic energy.
 const push=(depth+.0001)/(a.invMass+b.invMass)
 if(c.seatIndex!=null){
   const move=min(c.cooling?.06:.35,depth*(c.parked?1:.57))
   g.x+=nx*move;g.z+=nz*move
   if(c.cooling)return 0
 }else if(world)displace(g,nx*push*a.invMass,nz*push*a.invMass)
 else {g.x+=nx*push*a.invMass;g.z+=nz*push*a.invMass}
 displace(c,-nx*push*b.invMass,-nz*push*b.invMass)
 return solve(g,c,x,z,nx,nz,world)
}
// Follow the AI driver's own forward step with lateral skid and yaw.
// Heading changes reproject momentum instead of steering the skid.
export function moveContact(c,dt){
 if(!c.slide&&!c.yawRate)return
 const slip=c.slide||0,spin=c.yawRate||0
 const shift=slip*(1-exp(-3.2*dt))/3.2
 displace(c,shift*cos(c.a),shift*sin(c.a))
 const da=spin*(1-exp(-4*dt))*.25
 const f=c.v,r=slip*exp(-3.2*dt)
 c.a+=da
 c.v=f*cos(da)+r*sin(da)
 c.slide=r*cos(da)-f*sin(da)
 c.yawRate=spin*exp(-4*dt)
 if(abs(c.slide)<.005)c.slide=0
 if(abs(c.yawRate)<.001)c.yawRate=0
}

// If a delayed frame skipped the overlap, relay a bounded change of velocity
// once. Never apply it a second time after local contact prediction.
export function receiveBump(g,p,e,vx,vz,yaw,now){
 if(!p.show||p.walk||g.walking||g.room||now-p.seen>600||p.motion?.cut||p.touching||now-p.lastContact<(p.fast?650:1050)||
   (g.x-e.x)**2+(g.z-e.z)**2>8**2||(p.x-e.x)**2+(p.z-e.z)**2>12**2||
   abs(g.vehicleY-p.vehicleY)>1.45||abs(g.vehicleY-e.y)>1.6)return
 const dv=hypot(vx,vz)
 if(!(dv>.55)||dv>min(70,4+1.45*e.deltaV)||e.nx*vx+e.nz*vz>0)return
 const s=sin(g.a),c=cos(g.a)
 if((vx*(g.x-p.x)+vz*(g.z-p.z))<-.25)return
 driver(player,g,false)
 p.touching=true;p.lastContact=now;p.estimate={at:now,vx,vz,yaw}
 g.speed+=s*vx-c*vz;g.slide+=c*vx+s*vz;g.v=abs(g.speed)
 g.yawRate=clamp(g.yawRate+yaw,-3.65,3.65)
 report(g,{received:true},e.x,e.z,-e.nx,-e.nz,dv,dv,0,'metal')
}

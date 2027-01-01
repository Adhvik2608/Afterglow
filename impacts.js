import {crime} from './city-pursuit.js'
import {LIMIT} from './districts.js'
const {abs,sin,cos,min,max,hypot,exp}=Math
const clamp=(v,l,h)=>max(l,min(h,v))
// X points east, Z south. Positive yaw rotates a northbound car to the
// right. Work in world m/s until all impulses have been accumulated.
// Match the playable wheelbase and track, with a smaller envelope for
// motorcycles. Bare test bodies and ghosts retain the compact fallback.
export function bodyLength(v){
 return v?.shape==='bike'?1.04:v?.wheelbase?clamp(2.32*(.85+v.wheelbase*.048),2.05,2.55):1.94
}
export function bodyWidth(v){
 return v?.shape==='bike'?.32:v?.track?clamp(v.track*.5+.172,.88,1.126):.87
}
// The traffic shells extend to 2.42 m at the bumper. Use the same
// envelope for side contact on foot, car-to-car contact and the sweep.
// Ignore thin mirrors, which are not rigid enough to spin a car.
export function chassisLength(c){
 if(c.bike||c.vehicle?.shape==='bike')return 1.15
 if(c.vehicle)return bodyLength(c.vehicle)*(c.vehicle.wheelbase?2.42/2.32:1)
 return c.mass||c.role||c.police?2.42:1.94
}
export function chassisWidth(c){
 if(c.bike||c.vehicle?.shape==='bike')return .38
 if(c.vehicle)return c.vehicle.track?max(1.025,bodyWidth(c.vehicle)):bodyWidth(c.vehicle)
 return c.mass||c.role||c.police?1.025:.87
}
function driver(b,g,ai){
 b.x=g.x;b.z=g.z;b.s=sin(g.a);b.c=cos(g.a)
 b.length=chassisLength(g);b.width=chassisWidth(g)
 const mass=g.vehicle?.mass||g.mass||(g.police?1840:1510)
 b.invMass=g.fixed?0:1/mass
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
   if(c&&!c.police&&!c.fixed){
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
 impact.glass=impact.material==='metal'&&deltaV>=13.5&&g.vehicle?.shape!=='bike'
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
 if(!c?.received&&!c?.rival&&!c?.fixed)g.shared?.onHit(c,impact)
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
 // Couple friction to restitution. A tangential impulse at a corner also
 // changes normal speed. Solve both coordinates of the contact together.
 const kn=im+an*an*aw+bn*bn*bw,kt=im+at*at*aw+bt*bt*bw,cross=an*at*aw+bn*bt*bw
 const target=(1+bounce)*closing
 const mu=(c?.31:material==='wood'?.39:material==='metal'?.149:.197)*(1-.24*((world||g).wetness??(world||g).rain??0))
 const ratio=clamp((-tangent*kn-cross*target)/max(1e-12,target*kt+cross*tangent),-mu,mu)
 let j=target/max(im,kn+ratio*cross)
 if(target*kt+cross*tangent<=0)j=target/(kn-Math.sign(tangent)*mu*cross)
 const f=clamp(-(tangent+j*cross)/kt,-mu*j,mu*j)
 const ix=j*nx-f*nz,iz=j*nz+f*nx
 const v0x=a.vx,v0z=a.vz
 a.vx+=ix*a.invMass;a.vz+=iz*a.invMass
 a.spin+=(j*an+f*at)*aw
 if(c&&!c.fixed){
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
     if(!c.fixed&&!c.rival)world.shared?.onHit(c,{x,z,nx,nz,deltaV:severity},true)
     if(severity>4.2&&(world.x-x)**2+(world.z-z)**2<28**2&&world.time>(world.clatterAfter||0)){
       world.clatterAfter=world.time+1.1;world.notify?.('shunt')
     }
   }
 }else{
   report(g,c,x,z,nx,nz,closing,deltaV,abs(tangent),material)
   if(deltaV>.45&&g.velocity){
     // Both metal and masonry impacts load the appropriate pair of springs.
     const du=(a.vx-v0x)*a.s-(a.vz-v0z)*a.c,dv=(a.vx-v0x)*a.c+(a.vz-v0z)*a.s
     const kick=clamp((g.vehicle?.com||.45)*.13,.04,.09)
     for(let k=0;k<4;k++)g.velocity[k]=clamp(g.velocity[k]+kick*clamp(du*(k<2?-1:1)+dv*(k%2?-1:1),-16,16),-3,3)
     if(deltaV>2){
       g.impactPulse={time:g.time,side:clamp(dv/18,-1,1),front:clamp(-du/26,-1,1),intensity:min(1,deltaV/26)}
       if(g.carcassSlip)for(let k=0;k<4;k++)g.carcassSlip[k]*=max(0,1-deltaV*.096)
     }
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
 player.x=hit.cx??g.x;player.z=hit.cz??g.z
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
 if(c.fixed)return
 c.x=c.x>LIMIT?c.x+dx:clamp(c.x+dx,-LIMIT,LIMIT)
 c.z=clamp(c.z+dz,-LIMIT,LIMIT)
}
export function vehicleImpact(g,c,world){
 // Remote snapshots are read-only. Network contact uses a short-lived proxy.
 if(g.walking||c.remote||c.peer)return 0
 const dx=g.x-c.x,dz=g.z-c.z
 if(dx*dx+dz*dz>32)return 0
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
 // Clip the incident support edge against the reference face. Projecting
 // the whole car here would pull an oblique corner strike toward its centre.
 const patch=(body,sign,base)=>{
   const f=body.s*nx-body.c*nz,r=body.c*nx+body.s*nz
   const u=(body.s*tx-body.c*tz)*body.length,v=(body.c*tx+body.s*tz)*body.width
   const pos=base+sign*((abs(f)>.045?Math.sign(f)*u:0)+(abs(r)>.045?Math.sign(r)*v:0))
   const reach=(abs(f)<=.045?abs(u):0)+(abs(r)<=.045?abs(v):0)
   return [pos-reach,pos+reach]
 }
 const [al,ah]=patch(a,-1,0),[bl,bh]=patch(b,1,offset)
 const lo=max(al,bl),hi=min(ah,bh)
 const tangent=clamp((lo+hi)*.5,max(-ra,offset-rb),min(ra,offset+rb))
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
// Sweep relative motion on both cars' axes. Time of contact supplies the
// normal even if a fast car has crossed the other car's centre this tick.
// The remaining time advances with post-impact velocities in world space.
export function sweptImpact(g,c,dt,x0,z0,u0,v0){
 if(!(dt>0)||g.walking||c.remote||c.peer||!Number.isFinite(x0+z0+u0+v0))return vehicleImpact(g,c)
 const du=c.x-u0,dv=c.z-v0,dx=g.x-x0,dz=g.z-z0
 if(du*du+dv*dv>Math.max(4,dt*dt*180**2)||dx*dx+dz*dz>Math.max(4,dt*dt*200**2))return vehicleImpact(g,c)
 const a=player,b=other
 driver(a,g,false);driver(b,c,true)
 let enter=0,leave=1
 for(let i=0;i<4;i++){
   const p=i<2?a:b,nx=i%2?p.c:p.s,nz=i%2?p.s:-p.c
   const d=(x0-u0)*nx+(z0-v0)*nz,delta=(dx-du)*nx+(dz-dv)*nz
   const width=radius(a,nx,nz)+radius(b,nx,nz)
   if(abs(delta)<1e-9){if(abs(d)>=width)return 0;continue}
   const l=(-width-d)/delta,h=(width-d)/delta
   enter=max(enter,min(l,h));leave=min(leave,max(l,h))
   if(enter>leave)return 0
 }
 if(enter<=0||leave<=enter+1e-7)return vehicleImpact(g,c)
 const t=min(enter+.000025,(enter+leave)*.5)
 g.x=x0+t*dx;g.z=z0+t*dz;c.x=u0+t*du;c.z=v0+t*dv
 const change=vehicleImpact(g,c)
 if(!change){g.x=x0+dx;g.z=z0+dz;c.x=u0+du;c.z=v0+dv;return 0}
 const left=dt*(1-t)
 g.x+=left*(sin(g.a)*g.speed+cos(g.a)*g.slide);g.z+=left*(-cos(g.a)*g.speed+sin(g.a)*g.slide)
 displace(c,left*(sin(c.a)*c.v+cos(c.a)*c.slide),left*(-cos(c.a)*c.v+sin(c.a)*c.slide))
 return change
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

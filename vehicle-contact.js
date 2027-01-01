import {bodyLength,bodyWidth} from './impacts.js'
import {sweepWalls} from './solid-contact.js'
import {inRiver} from './river-plan.js'
// Chassis support is kept separate from the suspension's spring travel.
// Sub-metre sweeps follow the leading bumper and the loaded side of a slide.
import {heightAt,terrainAt} from './terrain.js'
import {sweepProps,brushStep,wheelStep} from './scenery-contact.js'
import {jumpLip,jumpZone,routeHeight} from './infrastructure.js'
import {touchdown} from './suspension.js'
const {max,min,abs,hypot,sin,cos,ceil,sqrt,atan,tan,atan2}=Math
const clamp01=v=>min(1,max(0,v))
function floorAt(g,x,z,y){
 const route=routeHeight(x,z,y)
 if(route!==null)return route
 if(!g.surfaces)return heightAt(x,z)
 return g.surfaces.probe(x,z,y,0,0,.47).floor
}
export function tyreSamples(g){
 const a=g.a,s=sin(a),c=cos(a),car=g.vehicle
 const h=g.tyres??=new Float32Array(4)
 if(g.airborne){
   g.wheelSampled=false
   h.fill(0);g.unsupported=15
   g.wheelLoads?.fill(0)
   return
 }
 // Reacquire the local reference before clamping wheel offsets. A direct
 // terrain relocation may retain the previous frame's chassis height.
 const y=floorAt(g,g.x,g.z,g.vehicleY??heightAt(g.x,g.z))
 const stepHeights=g.stepHeights??=new Float64Array(4)
 const recent=g.wheelSampled&&terrainAt(g.x,g.z)<0&&(g.x-g.stepX)**2+(g.z-g.stepZ)**2<3.24
 const front=g.frontShare??.5,lip=jumpLip(g.x,g.z),bike=car.shape==='bike'
 g.unsupported=0
 for(let i=0;i<4;i++){
   const f=((i<2?1:0)-front)*car.wheelbase,r=bike?0:(i%2?.5:-.5)*car.track
   const x=g.x+s*f+c*r,z=g.z-c*f+s*r
   const delta=floorAt(g,x,z,y)-y
   if(recent&&g.inertia&&!(g.landingPulse>.1)&&!lip&&Math.abs(delta)<.44)
     wheelStep(g,i,delta+y-stepHeights[i],g.contactDt)
   stepHeights[i]=delta+y
   if(lip&&delta<-.65&&!jumpLip(x,z)){
     // The front wheels can clear the ramp before the centre of mass.
     // Extrapolate its slope for body attitude only, never for traction.
     g.unsupported|=1<<i
     if(g.wheelLoads)g.wheelLoads[i]=0
     h[i]=lip*(x-g.x)
   }else h[i]=max(-.9,min(.9,delta))
 }
 g.stepX=g.x;g.stepZ=g.z;g.wheelSampled=true
 const pitch=g.roadPitch=(h[0]+h[1]-h[2]-h[3])/(2*car.wheelbase)
 const bank=g.roadBank=(h[1]+h[3]-h[0]-h[2])/(2*car.track)
 // Only the residual displacement compresses the springs. A steady slope
 // rotates the chassis without bottoming out its front or rear suspension.
 for(let i=0;i<4;i++){
    h[i]-=((i<2?1:0)-front)*car.wheelbase*pitch+(i%2?.5:-.5)*car.track*bank
 }
}
function launch(g,up,ramp=null,run=0){
 const car=g.vehicle,v=g.velocity
 g.airborne=true;g.airTime=0
 g.jumpIndex=ramp?.index??0
 g.cinematicJump=!!ramp&&run>=16
 g.supportRate=undefined;g.landingSpeed=0
 // The body keeps its take-off attitude and rotational velocity. It no
 // longer follows the current road plane, even when crossing a sloped deck.
 g.airPitchRate=v?(v[2]+v[3]-v[0]-v[1])/(2*car.wheelbase):0
 g.airRollRate=v&&car.shape!=='bike'?(v[0]-v[1]+v[2]-v[3])/(2*car.track):0
 // The centre of mass leaves the lip while the trailing axle can still
 // unload. Integrate only the spring impulse remaining on the ramp. The
 // available energy is at most 1/2 k x^2 for each compressed corner.
 if(ramp&&run>0&&g.wheelTravel){
   const tune=(g.tune==='Track'?1.27:1)*(g.mods?.suspension||100)*.01
   const k=car.spring*tune,c=car.damper*sqrt(tune),front=g.frontShare??.5
   const ip=car.mass*(.209*car.wheelbase**2+.33*car.com**2)
   const ir=car.mass*(.148*car.track**2+.48*car.com**2)
   for(let i=0;i<4;i++){
     const compression=g.wheelTravel[i]
     if(compression<=0||g.unsupported&(1<<i))continue
     const f=((i<2?1:0)-front)*car.wheelbase
     const r=car.shape==='bike'?0:(i%2?.5:-.5)*car.track
     const reach=-f*sin(g.a)-r*cos(g.a)
     if(reach<=0)continue
     const m=car.mass*(i<2?front:1-front)*.5
     const dt=reach/run
     const impulse=compression*min(sqrt(m*k),k*m/c*(1-Math.exp(-c*dt/m)))
     up+=impulse/car.mass
     g.airPitchRate+=impulse*f/ip;g.airRollRate+=impulse*r/ir
   }
 }
 g.verticalV=up;g.unsupported=15
 g.wheelLoads?.fill(0)
 g.roadPitch=tan(atan(g.roadPitch||0)-(g.pitch||0))
 g.roadBank=tan(atan(g.roadBank||0)+(g.roll||0))
 g.roll=g.pitch=0
}
function attitude(g,dt){
 const car=g.vehicle,speed=g.speed||0
 const pitch=atan(g.roadPitch||0),bank=atan(g.roadBank||0)
 const yaw=(g.yawRate||0)*dt
 // Airflow about the pitch centre gently aligns the nose with the path.
 // Gravity acts at the centre of mass and has no pitching moment.
 const pressure=.6125*speed*speed*(car.area||2)/(car.mass*car.wheelbase)
 const angle=atan2(g.verticalV*Math.sign(speed),abs(speed))
 // Bounded attitude assist applies an angular couple only. The driver
 // can trim a landing without changing the centre-of-mass trajectory.
 // Apply a damped torque rather than setting a desired attitude directly.
 // A release on either stick returns gently toward a wheels-level pose.
 const control=car.shape==='bike'?1.26:min(1.24,sqrt(1490/car.mass))
 const trim=(g.airPitch||0)*control,lean=(g.airRoll||0)*control
 const pitchMoment=trim*1.9+pressure*.63*sin(angle-pitch)-7.2*sin(pitch)
 const rollMoment=lean*3.47-8.4*sin(bank)
 g.airPitchRate=((g.airPitchRate||0)+dt*pitchMoment)/(1+dt*(pressure*.54+4.3))
 g.airRollRate=((g.airRollRate||0)+dt*rollMoment)/(1+dt*(pressure*.66+4.5))
 const sy=sin(yaw),cy=cos(yaw)
 const nose=pitch*cy+bank*sy+g.airPitchRate*dt,roll=bank*cy-pitch*sy+g.airRollRate*dt
 // Protect the tangent representation from vertical singularities after
 // an exceptional impact. Normal steering equilibrates well below this.
 g.roadPitch=tan(max(-1.2,min(1.2,nose)))
 g.roadBank=tan(max(-1.2,min(1.2,roll)))
 g.airTime=(g.airTime||0)+dt
}
function land(g,x,z,y){
 g.wheelSampled=false
 const p=g.roadPitch||0,b=g.roadBank||0
 g.x=x;g.z=z;g.vehicleY=y;g.airborne=false
 tyreSamples(g)
 const pitch=g.roadPitch,bank=g.roadBank
 const normal=1/sqrt(1+pitch*pitch+bank*bank)
 const speed=max(0,((g.speed||0)*pitch+(g.slide||0)*bank-g.verticalV)*normal)
 // Remove the into-ground component, retaining tangential momentum.
 g.speed=(g.speed||0)-speed*normal*pitch
 g.slide=(g.slide||0)-speed*normal*bank
 g.v=abs(g.speed);g.verticalV=0
 touchdown(g,speed,p-pitch,b-bank)
}
export function travel(g,dt,lastX,lastZ){
 const dx=g.x-lastX,dz=g.z-lastZ,distance=hypot(dx,dz)
 const n=max(1,ceil(distance/.42)),step=dt/n
 let vx=dx/n,vz=dz/n
 const s=sin(g.a),c=cos(g.a),bike=g.vehicle.shape==='bike'
 const length=bodyLength(g.vehicle)*(dx*s-dz*c>=0?1:-1),width=bodyWidth(g.vehicle)
 let x=lastX,z=lastZ,y=g.vehicleY??heightAt(x,z),stopped=false
 for(let i=0;i<n;i++){
   let X=x+vx,Z=z+vz
   const ramp=jumpZone(x,z),props=g.surfaces?.roadside?.(x,z)
   if((abs(vx)+abs(vz)>.00001)&&g.surfaces&&(max(abs(x),abs(z))<6603||inRiver(x,z))){
     let first=Infinity,nx=0,nz=0,hx=0,hz=0,count=0
     const side=vx*c+vz*s,sideDist=Math.sign(side)*width
     const end=abs(side)>.002&&abs(side)>.065*hypot(vx,vz)?9:1
     for(let j=-1;j<=end;j++){
       const f=j<=1?length:length*(1-(j-1)*.25),r=j<=1?j*width:sideDist
       const px=x+f*s+r*c,pz=z-f*c+r*s
       if(vx>0&&ramp&&px+vx>=ramp.end-.01&&abs(pz-ramp.z)<ramp.width*.5&&abs(y-ramp.height)<.69)continue
       const hit=g.surfaces.probe(px,pz,y,vx,vz,.43,1.34)
       if(hit.wall>y+.43||j<=1&&hit.above<y+1.27&&hit.above>y+.43&&hit.floor<y+.2&&routeHeight(px,pz,y)===null){
         const t=Number.isFinite(hit.wallT)?hit.wallT:0
         let u=hit.wallNX||0,v=hit.wallNZ||0
         if(!u&&!v){const d=hypot(vx,vz);u=-vx/d;v=-vz/d}
         if(u*vx+v*vz>0){u=-u;v=-v}
         // Average simultaneous hits on a flat wall to avoid artificial yaw.
         if(t<first-.001){first=t;nx=u;nz=v;hx=hz=count=0}
         if(t<=first+.001&&nx*u+nz*v>.995){hx+=px+t*vx;hz+=pz+t*vz;count++}
       }
     }
     const pole=g.trunkHit??={}
     let material='stone'
     if(props?.walls&&sweepWalls(pole,props.walls,x,z,y,vx,vz,s,c,abs(length),width,1.34,.43,ramp)&&pole.t<first-.00001){
       first=pole.t;nx=pole.nx;nz=pole.nz;hx=pole.x;hz=pole.z;count=1
     }
     if(props&&sweepProps(pole,props.rigid,x,z,y,vx,vz,s,c,abs(length),width)&&pole.t<=first+.000001){
       first=pole.t;nx=pole.nx;nz=pole.nz;hx=pole.x;hz=pole.z;count=1;material=pole.type
     }
     if(count){
       if(!stopped){
         const hit=g.bumperHit??={}
         hit.cx=x+first*vx;hit.cz=z+first*vz;hit.material=material;hit.x=hx/count;hit.z=hz/count;hit.nx=nx;hit.nz=nz
         // A broad wall can touch one end of the bumper millimetres
         // before the other. Confirm both ends share the plane within
         // the bumper's compression range. A pole still gets full torque.
         const skew=abs(c*nx+s*nz)*width
         if(count<3&&skew<.055&&material==='stone'){
           const cx=x+length*s+first*vx,cz=z-length*c+first*vz
           const gap=(cx-hit.x)*nx+(cz-hit.z)*nz
           let full=true
           for(let k=-1;k<=1;k+=2){
             const px=cx+k*width*c+.01*nx,pz=cz+k*width*s+.01*nz
             const wall=g.surfaces.probe(px,pz,y,-.13*nx,-.13*nz,.43,1.34)
             if(!(wall.wallNX*nx+wall.wallNZ*nz>.995&&wall.wallT<=1)){
               full=false;break
             }
           }
           if(full){hit.x=cx-gap*nx;hit.z=cz-gap*nz}
         }
       }
       stopped=true
       // Retain tangential motion through the rest of this tick. Leave a
       // millimetre of separation so the next sweep starts outside the face.
       const normal=vx*nx+vz*nz
       X+=nx*(.001-normal*(1-first));Z+=nz*(.001-normal*(1-first))
       vx-=normal*nx;vz-=normal*nz
     }
   }
   if(props?.brush.length&&(abs(X-x)+abs(Z-z))>1e-6)
     brushStep(g,props.brush,(x+X)*.5,(z+Z)*.5,y,s,c,abs(length),width,step)
   const ground=floorAt(g,X,Z,y)
   let flight=step
   if(!g.airborne&&ramp&&vx>0&&X>ramp.end&&ground<y-.5&&
       abs(y-ramp.height)<.2&&abs(z+vz*(ramp.end-x)/vx-ramp.z)<=ramp.width*.5){
     // Split the sweep exactly at the end of the physical ramp. The
     // departure height no longer depends on speed or simulation tick.
     const first=clamp01((ramp.end-x)/vx),run=step>0?vx/step:0
     y=ramp.height;flight=step*(1-first)
     g.roadPitch=ramp.slope*s;g.roadBank=ramp.slope*c
     launch(g,ramp.slope*run,ramp,run)
   }else if(!g.airborne){
     const up=(g.speed||0)*(g.roadPitch||0)+(g.slide||0)*(g.roadBank||0)
     // An unpaved crest can unload both axles before the slope ends.
     // Require enough separation to clear the remaining suspension droop.
     const velocity=up+(g.rideVelocity||0)
     const crest=step>0&&g.crest&&velocity-(ground-y)/step>sqrt(19.62*g.vehicle.ride*.61)
     if(ground<y-.53||crest)launch(g,crest?velocity:up)
   }
   if(g.airborne){
     const height=y+flight*(g.verticalV-4.905*flight)
     if(height<=ground){
       const hit=flight*clamp01((y-(g.groundY??y))/max(.000001,y-(g.groundY??y)+ground-height))
       g.verticalV-=9.81*hit;attitude(g,hit)
       land(g,X,Z,ground);y=ground
     }else{
       y=height;g.verticalV-=9.81*flight;attitude(g,flight)
     }
   }else y=ground
   g.groundY=ground
   x=X;z=Z
 }
 g.x=x;g.z=z;g.vehicleY=y
 if(y<-.85&&!g.airborne){
   g.surface='Water';g.speed*=Math.exp(-dt*1.04);g.slide*=Math.exp(-dt*2)
 }
 return stopped
}

// Body frame is positive forward / right, yaw positive clockwise.
// Four patches share a planar rigid body. The solver gets its vertical
// loads from the suspension and integrates yaw moments in N m.
import {resetSuspension} from './suspension.js'
const {min,max,abs,sign,atan2,sin,cos,tan,sqrt,hypot,exp,ceil}=Math
const clamp=(v,lo,hi)=>max(lo,min(hi,v))
const frontHeavy=['van','pickup','suv','muscle','tuner','hydraulic','sedan','dune','tour','vintage']
const midEngine=['formula','bridge','arrow','spyder','tail','wing','wedge']
export function resetChassis(g){
 const car=g.vehicle
 if(!car)return
 // Static axle split and yaw inertia are estimates by vehicle layout.
 g.frontShare=frontHeavy.includes(car.shape)?.545:midEngine.includes(car.shape)?.439:car.shape==='bike'?.47:.5
 g.frontDrive=car.drive==='AWD'?.39:car.drive==='4WD'||car.shape==='suv'?.46:car.shape==='van'?.55:0
 g.inertia=car.mass*(car.wheelbase**2*.209+car.track**2*.079)
 g.curveRate=0
 g.yawRate=g.wheelAngle=g.ax=g.ay=g.slipAngle=g.spin=g.scrub=g.reverseWait=g.handPressure=0
 g.airPitch=g.airRoll=g.burnout=g.roughness=0;g.lineLock=g.loose=false
 g.impactPulse=null;g.impact=null;g.brakePower=0;g.frontSlip=g.rearSlip=g.lockAmount=g.stability=0
 for(const name of ['wheelAngleRad','wheelSpin','tireUse','longForce','lateralForce','wheelSlip',
                    'patchGrip','carcassSlip','driveForce','treadSpeed']){
   const v=g[name]??=new Float32Array(4);v.fill(0)
 }
 g.patchGrip.fill(1)
 g.relaxation=car.shape==='bike'?.19:car.shape==='formula'?.27:car.com>.54?.5:.39
 resetSuspension(g)
}
function lateralCurve(alpha){
 // Elastic region, peak, then a gradual breakaway into sliding friction.
 const a=alpha*15.7
 return -a/sqrt(1+a*a)*(1-.24*clamp((abs(alpha)-.15)/.56,0,1))
}
// The output shafts carry equal torque until one tire nears saturation.
// A limited-slip differential biases the other side within a finite ratio.
// Even with a wheel in the air it cannot send all input to the grounded tire.
function splitDrive(g,i,force,bias){
 const load=g.wheelLoads,mu=g.patchGrip,drive=g.driveForce
 const left=load[i]*mu[i],right=load[i+1]*mu[i+1]
 const weak=min(left,right)
 const loadBias=left/max(1,left+right)-.5
 const engage=clamp((abs(force)*.5-.6*weak)/max(1,.4*weak),0,1)
 const split=.5+clamp(loadBias,-bias,bias)*engage
 drive[i]=force*split;drive[i+1]=force*(1-split)
}
export function tires(g,dt,request,brake,hand,boost,drag,rolling,fade,pedal=0){
 const car=g.vehicle,mass=car.mass,base=car.wheelbase,bike=car.shape==='bike'
 const drift=g.tune==='Drift',roadSpeed=abs(g.speed),speed2=g.speed*g.speed
 const pitch=g.roadPitch||0,bank=g.roadBank||0
 const gravity=9.81/sqrt(1+pitch*pitch+bank*bank)
 const grip=g.grip*gravity
 const turn=g.turn||0
 const limit=(bike?.44:.55)/(1+speed2*(bike?.0074:.0039))+(drift?.119:.049)
 // With the rear of the motorcycle unloaded the rider unwinds
 // steering and turns into the slide to keep both tires aligned.
 const leanControl=bike&&g.stm&&brake&&g.speed>3?clamp((1-g.frontShare-(g.wheelLoads[2]+g.wheelLoads[3])/(car.mass*9.81))*5,0,1):0
 const steer=g.wheelAngle=turn*limit*(g.mods?.steerRate||100)*.01
 const front=base*(1-g.frontShare),rear=-base*g.frontShare
 const tanSteer=tan(steer),halfTrack=bike?0:.5*car.track
 const wheels=g.wheelAngleRad,loads=g.wheelLoads
 // Ackermann geometry gives the inside front wheel a smaller radius.
 wheels[0]=atan2(base*tanSteer,base+halfTrack*tanSteer)
 wheels[1]=atan2(base*tanSteer,base-halfTrack*tanSteer)
 const v0=g.speed
 if(g.airborne){
   // No ground reaction, engine braking or steering in flight. A rotating
   // chassis keeps the original world velocity until tires touch down.
   const angle=g.yawRate*dt,c=cos(angle),s=sin(angle)
   g.speed=v0*c+g.slide*s;g.slide=g.slide*c-v0*s
   g.burnout=g.ax=g.ay=g.spin=g.scrub=g.lockAmount=g.brakePower=g.stability=0
   g.slipAngle=atan2(g.slide,max(1.5,abs(g.speed)))
   g.frontSlip=g.rearSlip=0
   g.tireUse.fill(0);g.longForce.fill(0);g.lateralForce.fill(0);g.wheelSlip.fill(0)
   g.carcassSlip.fill(0);g.driveForce.fill(0);g.treadSpeed.fill(0)
   for(let i=0;i<4;i++)g.wheelSpin[i]=(g.wheelSpin[i]-v0*dt/.369)%(Math.PI*2)
   return g.yawRate
 }
 const sub=max(1,ceil(dt*120)),h=dt/sub
 const strongBrake=brake>0
 const weight=mass*gravity
 // Fade engine torque at the governor. Releasing boost or rotating
 // backwards after a collision must never discard existing momentum.
 request*=request<0?clamp((12+v0)*1.25,0,1):clamp(((boost?94:88)-v0)*.5,0,1)
 const track=g.tune==='Track',power=clamp((pedal-.36)/.64,0,1)
 const fLoad=loads[0]+loads[1],bLoad=loads[2]+loads[3]
 let frontDrive=g.frontDrive
 if(frontDrive&&request>0){
   // The centre clutch sends some front torque rearward on launch and
   // reverses the transfer if the driven rear wheels crest a ramp.
   const frontGrip=loads[0]*g.patchGrip[0]+loads[1]*g.patchGrip[1]
   const rearGrip=loads[2]*g.patchGrip[2]+loads[3]*g.patchGrip[3]
   const capacity=max(1,frontGrip+rearGrip)
   frontDrive+=clamp(frontGrip/capacity-frontDrive,-.17,.17)*min(1,request/capacity)
 }
 if(g.lineLock)frontDrive=0
 splitDrive(g,0,request*frontDrive,.155)
 splitDrive(g,2,request*(1-frontDrive),drift?.316:track||car.drive==='4WD'?.265:.21)
 // A tread block needs distance to build shear. Fade this effect near
 // walking speed where the tire is creeping rather than rolling freely.
 const length=g.relaxation*(track?.78:1)
 const retention=exp(-h*max(6,roadSpeed)/length)*clamp((roadSpeed-2)*.16,0,1)
 const wheelMass=bike?5:clamp(mass*.018,17,36)
 const desiredBrake=brake*weight*1.53*fade
 const brakeBias=clamp(g.frontShare+car.com/base*min(1.45,g.grip)*.89,.53,.79)
 g.handPressure+=((hand?1:0)-g.handPressure)*(1-exp(-dt*(hand?10:17)))
 const hold=g.lineLock
 const pressure=hold?0:g.handPressure*(bike&&g.absOn?.48:1)
 const spinForce=hold?min(request,.73*min(fLoad,bLoad)*g.grip):0
 const stability=g.stm?drift&&!bike?.82:1:0
 let slip=0,spin=0,lock=0,lat=0,long=0,heading=0,powerLost=0
 let u=g.speed,v=g.slide,r=g.yawRate
 const radius=car.shape==='dune'?.466:car.shape==='hydraulic'?.332:.369
 const groundHold=(!request||hand)&&!boost&&roadSpeed<.26&&abs(v)<.52&&abs(r)<.28
 const direction=sign(u)
 const resistance=drag+direction*min(mass*abs(u)/dt,rolling*mass)
 for(let step=0;step<sub;step++){
   let fx= -resistance-mass*gravity*pitch,fy= -mass*gravity*bank,moment=0
   const beta=atan2(v,max(2,abs(u)))
   if(leanControl){
     const bound=.48*grip/max(3,u)
     const aim=clamp(u*tanSteer/base,-bound,bound)
     const trail=atan2(v+r*front,max(3.5,u))
     const control=trail+clamp(.11*(aim-r)+1.6*beta,-.085,.085)
     wheels[0]=wheels[1]=clamp(steer+(control-steer)*leanControl,-.55,.55)
     g.wheelAngle=wheels[0]
   }
   for(let i=0;i<4;i++){
     const fore=i<2,arm=fore?front:rear,right=(i&1)?halfTrack:-halfTrack
     const ca=cos(wheels[i]),sa=sin(wheels[i])
     const fwd=u-r*right,side=v+r*arm
     const forward=fwd*ca+side*sa,across=side*ca-fwd*sa
     const alpha=atan2(across,max(bike?4.7:3.5,abs(forward)))
     g.wheelSlip[i]=alpha
     const n=loads[i],share=n/max(.1,fore?fLoad:bLoad)
     const mu=g.patchGrip[i]*clamp(1-.066*(4*n/weight-1),.76,1.055)
     const cap=mu*n*(fore?1:drift?.924:1)
     const forceScale=1/max(1,cap)
     const torque=g.driveForce[i]
     const deflection=g.carcassSlip[i]=n>0?alpha+(g.carcassSlip[i]-alpha)*retention:0
     const lateral=lateralCurve(deflection*(g.lateralResponse||1))
     const underPower=abs(torque)*forceScale
     const reserve=fore||bike?.91:drift?.83-.48*power:track?.96-.074*power:.96-.21*power
     const regulation=g.tcs?.993*sqrt(max(.09,1-lateral*lateral*reserve)):1
     // Excess wheel speed above rolling contact (m/s). Apply the surplus
     // torque to wheel inertia, then let friction wind it back down when
     // lifting off. Traction control bleeds excess torque before the tire.
     const old=g.treadSpeed[i]
     const slidePermit=drift&&!fore&&!bike?.5*power:.09*power
     const excess=clamp(underPower-regulation,0,1.8)*(g.tcs?slidePermit*abs(lateral):1)
     const targetSpin=hold&&!fore?pedal*min(24,request*12/max(1,spinForce)):strongBrake||!fore&&pressure>.2?0:sign(torque)*min(20,excess*12)
     const rate=(abs(targetSpin)>abs(old)?abs(torque):cap)/wheelMass
     const tread=g.treadSpeed[i]=n>0?old+clamp(targetSpin-old,-rate*h,rate*h):0
     const spinLoss=clamp(abs(tread)/16,0,1)
     const braking=desiredBrake*(fore?brakeBias:1-brakeBias)*share
     const locking=g.absOn?0:clamp((braking*forceScale-1.01)*2.7,0,1)
     const skid=!fore?max(pressure,locking):locking
     let tx=clamp(torque,-regulation*cap,regulation*cap)
     if(hold){
       // Front brake and rear thrust oppose each other through the
       // contact patches. The lesser axle load limits holding force.
       tx=clamp((fore?-1:1)*spinForce*share,-cap,cap)
     }else if(strongBrake){
       const available=g.absOn?sqrt(max(.25,1-.76*lateral*lateral)):1
       tx= -sign(forward)*min(braking,cap*available,abs(forward)*mass*.235/h)
     }
     let ty=lateral*cap*(1-.8*locking)*(1-.62*spinLoss)
     // Project demand to the shared friction circle. ABS reserves
     // cornering capacity. Sliding tires lose braking and steering.
     const scale=(hold?1:1-.22*locking-.14*spinLoss)*min(1,cap/max(1,hypot(tx,ty)))
     tx*=scale;ty*=scale
     if(pressure>.0001&&!fore){
       // Blend the rolling and locked contact forces over the full
       // pressure stroke. Power feeds back in as the rear wheels unlock.
       const k=pressure*cap*.78/max(.75,hypot(forward,across))
       tx=tx*(1-pressure)-forward*k
       ty=ty*(1-pressure)-across*k
     }
     const x=tx*ca-ty*sa,y=tx*sa+ty*ca
     // Pneumatic trail: the resultant lateral load acts aft of the axle
     // until the rear of the contact patch saturates and the trail shrinks.
     const trail=.105*length/(1+94*deflection*deflection)
     fx+=x;fy+=y;moment+=arm*y-right*x-ty*trail*clamp(forward,-1,1)
     spin=max(spin,spinLoss);lock=max(lock,skid)
     if(roadSpeed>1)slip=max(slip,abs(alpha))
     g.tireUse[i]=min(1,hypot(tx,ty)*forceScale)
     g.longForce[i]=tx;g.lateralForce[i]=ty
     g.wheelSpin[i]=(g.wheelSpin[i]-h*(forward+tread)*(1-skid)/radius)%(Math.PI*2)
     if(tx*forward<0)powerLost-=tx*forward
   }
   // Stability control brakes the outside of the car as the rear steps
   // out. Moment and braking are both limited by available tire force.
   const maxRate=grip/max(4,abs(u))
   const target=clamp(u*tanSteer/base,-maxRate,maxRate)
   const excess=clamp((abs(beta)-.025)*7+max(0,abs(r)-maxRate)*1.8,0,1)
   const corr=stability*excess*min(1,abs(u)/5,(fLoad+bLoad)/weight)
   const trim=clamp((abs(beta)-(drift?.22:.14))*4,0,1)
   const gain=1+trim*.4
   const brakeMoment=clamp((target-r)*5.5+beta*sign(u)*(drift?4:6),-4.8,4.8)*g.inertia*corr*gain
   g.stability=corr
   moment+=brakeMoment
   fx-=sign(u)*abs(brakeMoment)/(max(1.3,car.track)*1.7)
   const ax=fx/mass,ay=fy/mass
   long+=ax;lat+=ay
   const lastRate=r
   r=clamp(r+h*moment/g.inertia,-3.5,3.5)
   const theta=.5*(r+lastRate)*h
   heading+=theta
   // Rotate momentum rather than projecting away lateral speed.
   const next=u+ax*h,side=v+ay*h
   u=next*cos(theta)+side*sin(theta)
   v=side*cos(theta)-next*sin(theta)
   if((strongBrake||hand)&&u*direction<=0&&abs(u)<.45)u=0
 }
 if(groundHold||hand&&abs(u)<.17&&abs(v)<.29){
   u=v=r=heading=0
 }
 g.speed=u
 g.slide=v;g.yawRate=r
 g.ax=groundHold?0:long/sub;g.ay=groundHold?0:lat/sub
 g.slipAngle=atan2(v,max(1.5,abs(u)))
 g.frontSlip=.5*(g.wheelSlip[0]+g.wheelSlip[1])
 g.rearSlip=.5*(g.wheelSlip[2]+g.wheelSlip[3])
 g.burnout=hold?spin:0
 g.spin=spin;g.lockAmount=lock
 g.scrub=max(g.burnout,clamp((slip-.056)*2.35+spin*.71+lock*.7,0,1)*min(1,roadSpeed/3))
 g.brakePower=powerLost/sub
 return heading/dt
}

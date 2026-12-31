// SI units, FL FR RL RR. Each patch has an unsprung hub and a tire spring.
// Body X is down from nominal ride, hub Y is up from that wheel's road plane.
// Relative suspension compression = X + Y. Only the body must remain rigid.
const {min,max,abs,sin,sqrt,ceil,exp}=Math
const clamp=(v,lo,hi)=>max(lo,min(hi,v))
const gravity=9.81
function rigid(a,front){
 const twist=(a[0]-a[1]-a[2]+a[3])*.5
 const f=(1-front)*twist,r=front*twist
 a[0]-=f;a[1]+=f;a[2]+=r;a[3]-=r
}
function restLoads(g){
 const f=g.frontShare??.5,n=g.vehicle.mass*gravity*.5
 g.wheelLoads[0]=g.wheelLoads[1]=f*n
 g.wheelLoads[2]=g.wheelLoads[3]=(1-f)*n
}
export function resetSuspension(g){
 for(const key of ['spring','velocity','wheelLoads','wheelTravel','roadInput','roadRate','springForce','hub','hubRate','contactDelay']){
   const a=g[key]??=new Float32Array(4)
   a.fill(0)
 }
 g.tyres?.fill(0);g.wheelSampled=false;g.foliage=null
 g.contactGrip??=new Float32Array(4)
 g.contactGrip.fill(1)
 g.jumpIndex=g.bottomMask=g.bottomSpeed=0;g.cinematicJump=false
 g.bottomAt=-Infinity
 g.unsupported=0;g.supportRate=g.lastPitch=g.lastBank=undefined
 g.airTime=g.airPitchRate=g.airRollRate=g.landingSpeed=g.landingMask=0
 g.crest=false
 g.rideVelocity=g.landingPulse=g.roadShock=0;g.landedAt=-Infinity
 g.ride=g.vehicle.ride;g.pitch=g.roll=0
 if(!g.airborne)restLoads(g)
}

// Resolve a landing along the new road normal. The low corner touches first.
// The remaining wheels follow as the body rotates and closes their air gaps.
export function touchdown(g,speed,pitchGap=0,bankGap=0){
 if(!g.hub)resetSuspension(g)
 const car=g.vehicle,front=g.frontShare??.5
 const bike=car.shape==='bike',f=car.wheelbase*pitchGap,b=bike?0:car.track*bankGap
 const low=min((1-front)*f,-front*f)-abs(b)*.5
 const droop=min(.11,car.ride*.61)
 g.landingSpeed=max(0,speed);g.landedAt=g.time??0
 g.cinematicJump=false;g.jumpIndex=0;g.bottomAt=-Infinity;g.bottomMask=g.bottomSpeed=0
 g.supportRate=undefined;g.unsupported=g.landingMask=0
 g.lastPitch=g.roadPitch;g.lastBank=g.roadBank
 g.landingPulse=1-exp(-speed*speed/44)
 g.shake=max(g.shake||0,.67*g.landingPulse)
 g.roadShock=max(g.roadShock,g.landingPulse)
 g.roadInput.fill(0)
 const heave=car.ride-g.ride
 const wet=clamp(g.wetness??g.rain??0,0,1)
 const gripLoss=g.landingPulse*(.13+wet*.15+(g.loose?.09:0))
 restLoads(g)
 for(let i=0;i<4;i++){
   const elevation=((i<2?1:0)-front)*f+((i&1)?.5:-.5)*b
   const gap=max(0,elevation-low)
   // Chase the ungrounded axle through a short compliant tire stroke.
   const lag=gap<.016?0:gap/(speed+sqrt(2*gravity*gap))
   g.contactDelay[i]=lag
   if(lag)g.wheelLoads[i]=0
   else g.landingMask|=1<<i
   const x=heave-droop*Math.tanh(elevation/droop)
   g.spring[i]=x;g.hub[i]=-droop-x
   g.hubRate[i]=0
   // A pitching nose or falling outside wheel strikes the ground faster
   // than the other end. Do not convert a rising corner into an impact.
   const arm=((i<2?1:0)-front)*car.wheelbase,side=bike?0:((i&1)?.5:-.5)*car.track
   const normalSpeed=max(0,speed-arm*(g.airPitchRate||0)-side*(g.airRollRate||0))
   g.velocity[i]=normalSpeed*.73
   g.contactGrip[i]=1-gripLoss
 }
 g.airPitchRate=g.airRollRate=0
 rigid(g.velocity,front)
 rigid(g.spring,front)
}

export function suspension(g,dt,down=0,rough=0){
 if(!g.hub)resetSuspension(g)
 if(!(dt>0))return
 const car=g.vehicle,m=car.mass,front=g.frontShare??.5
 const bike=car.shape==='bike',track=g.tune==='Track',dune=car.shape==='dune'
 const tune=(track?1.27:1)*(g.mods?.suspension||100)*.01
 const k=car.spring*tune,damping=car.damper*sqrt(tune)
 const bump=car.ride-.024,droop=min(.11,car.ride*.61)
 const x=g.spring,v=g.velocity,loads=g.wheelLoads,w=g.wheelTravel
 const input=g.roadInput,rateIn=g.roadRate,force=g.springForce
 const hub=g.hub,hubV=g.hubRate
 g.roadShock*=exp(-dt*8);g.landingPulse*=exp(-dt*5.6)
 if(g.airborne){
   // Suspension unloads in flight, but the body follows its ballistic
   // path. The hub's extension cannot pull the chassis up with it.
   const rebound=exp(-dt*sqrt(k/(m*.03)))
   for(let i=0;i<4;i++){
     w[i]=-droop+(w[i]+droop)*rebound
     hub[i]=w[i]-x[i];hubV[i]=loads[i]=0
   }
   g.supportRate=undefined;g.rideVelocity=0;g.crest=false
   return
 }
 const pitch=g.roadPitch||0,bank=g.roadBank||0
 const normal=gravity/sqrt(1+pitch*pitch+bank*bank)
 const rate=(g.speed||0)*pitch+(g.slide||0)*bank
 const heave=(rate-(g.supportRate??rate))/dt
 g.supportRate=rate
 const vertical=normal+heave
 const total=m*vertical+down
 const longitudinal=m*car.com*((g.ax||0)+normal*pitch)/(2*car.wheelbase)
 const lateral=bike?0:m*car.com*((g.ay||0)+normal*bank)/car.track
 const initial=g.lastPitch===undefined
 const dp=pitch-(g.lastPitch??pitch),db=bank-(g.lastBank??bank)
 g.lastPitch=pitch;g.lastBank=bank
 for(let i=0;i<4;i++){
   // Keep chassis attitude continuous as the axle plane rotates under it.
   const plane=((i<2?1:0)-front)*car.wheelbase*dp+(bike?0:((i&1)?.5:-.5)*car.track*db)
   x[i]+=plane;hub[i]-=plane
   input[i]-=plane
   const along=(g.s||0)-(i<2?0:car.wheelbase)
   const grain=rough>.001?rough*.38*(sin(along*1.75+(bike?0:(i%2)*2.4))+.43*sin(along*3.12)):0
   const road=clamp((g.tyres?.[i]||0)+grain,-droop,bump+.044)
   if(initial){hub[i]=input[i]=road;x[i]=-road}
   rateIn[i]=(road-input[i])/dt
   input[i]=road
   loads[i]=0
 }
 // Tire deflection under static load and unsprung mass fraction separate
 // sidewall response from suspension tuning. Integrate the two masses with
 // an implicit relative damper. Sum impulses for the next tire-force step.
 if(initial)rigid(x,front)
 const fraction=bike?.18:dune?.15:car.shape==='formula'?.089:.114
 const tireRate=gravity/(bike?.014:dune?.026:car.shape==='formula'?.011:.0165)
 const tireDrag=.29*sqrt(tireRate*fraction)
 const steps=max(1,ceil(dt*360)),h=dt/steps
 const barRate=bike?0:k*(track?.36:.22)
 const justLanded=g.landingPulse>.14&&(g.time??0)-g.landedAt<.18
 let peak=0
 for(let n=0;n<steps;n++){
   for(let i=0;i<4;i++)w[i]=clamp(x[i]+hub[i],-droop,bump)
   for(let i=0;i<4;i++){
     const share=i<2?front:1-front,quarter=m*.5*share
     const unsprung=fraction*quarter,sprung=quarter-unsprung
     const free=g.unsupported&(1<<i)||g.contactDelay[i]>0
     if(g.contactDelay[i]>0)g.contactDelay[i]=max(0,g.contactDelay[i]-h)
     const expected=share*(total*.5+((i&1)?-lateral:lateral))+(i<2?-longitudinal:longitudinal)
     const road=input[i]-(steps-n-1)*h*rateIn[i]
     const deflection=road-hub[i]
     const load=free||deflection*tireRate< -gravity?0:quarter*max(0,gravity+tireRate*deflection+tireDrag*(rateIn[i]-hubV[i]))
     loads[i]+=load/steps
     const speed=v[i]+hubV[i]
     const compression=max(0,w[i]/bump-.69),extension=max(0,-w[i]/droop-.78)
     const stop=bump*compression*compression*9-droop*extension*extension*5
     const elastic=sprung*gravity+unsprung*vertical+k*(w[i]+stop)+barRate*(w[i]-w[i^1])
     // Digressive valving opens over sharp bumps and offers stronger rebound.
     const c=damping*(1.28-.19*speed/sqrt(.005+speed*speed))*(.56+.44/(1+abs(speed)*1.4))
     const body=(expected-elastic)/sprung,wheel=(load-elastic)/unsprung
     const shock=c*(speed+h*(body+wheel))/(1+h*c*(1/sprung+1/unsprung))
     force[i]=body-shock/sprung
     hubV[i]+=h*(wheel-shock/unsprung)
     peak=max(peak,abs(speed))
   }
   rigid(force,front)
   for(let i=0;i<4;i++){
     v[i]+=h*force[i]
     x[i]+=h*v[i];hub[i]+=h*hubV[i]
     // Exhausted travel couples the hub to the sprung mass. The two
     // acquire one velocity, conserving momentum across the travel stop.
     const stroke=x[i]+hub[i],over=stroke-clamp(stroke,-droop,bump)
     if(justLanded&&loads[i]>0&&(stroke>bump||x[i]>bump)){
       const closing=max(stroke>bump?hubV[i]+v[i]:0,x[i]>bump?v[i]:0)
       if(closing>1.1){
         g.bottomMask|=1<<i
         g.bottomSpeed=max(g.bottomSpeed,closing)
       }
     }
     if(over){
       x[i]-=fraction*over;hub[i]-=(1-fraction)*over
       const impact=hubV[i]+v[i]
       if(over*impact>0){
         v[i]-=fraction*impact;hubV[i]-=(1-fraction)*impact
       }
     }
     if(x[i]>bump){x[i]=bump;v[i]=min(v[i],0)}
     if(x[i]<-droop){x[i]=-droop;v[i]=max(v[i],0)}
   }
   rigid(x,front);rigid(v,front)
 }
 if(g.bottomMask&&g.bottomAt<g.landedAt){
   g.bottomAt=g.time??0
   // Only metal scraping a hard surface throws sparks. A rough landing
   // on sand, loose gravel or in water still uses the normal spray pass.
   if(!g.loose&&g.surface!=='Water'&&abs(g.speed||0)>3){
     g.spark=max(g.spark||0,.065+.11*(1-exp(-g.bottomSpeed*.26)))
     g.sparkSide=(g.bottomMask&5)?-1:1
   }
   g.shake=max(g.shake||0,.72*(1-exp(-g.bottomSpeed*.22)))
 }
 // Tread contact builds as each wheel spins back up. An unloaded wheel
 // cannot recover grip until it carries some normal force.
 if(g.landingPulse>.001){
   const settle=exp(-dt*(8+abs(g.speed||0)*.33))
   for(let i=0;i<4;i++)if(loads[i]>0)g.contactGrip[i]=1-(1-g.contactGrip[i])*settle
 }else if(g.landingSpeed&&g.landingPulse){g.contactGrip.fill(1);g.landingPulse=0}
 for(let i=0;i<4;i++)w[i]=clamp(x[i]+hub[i],-droop,bump)
 const fx=(x[0]+x[1])*.5,rx=(x[2]+x[3])*.5
 g.ride=clamp(car.ride-front*fx-(1-front)*rx,.024,.319)
 g.rideVelocity=-.5*(front*(v[0]+v[1])+(1-front)*(v[2]+v[3]))
 g.roadShock=max(g.roadShock,1-exp(-max(0,peak-.52)*.32))
 g.crest=(g.groundType==='Red rock'||g.groundType==='Sand'||g.groundType==='Shore')&&
   heave< -normal&&loads[0]+loads[1]+loads[2]+loads[3]<m*gravity*.3
 g.pitch=(fx-rx)/car.wheelbase
 g.roll=bike?0:(x[0]-x[1]+x[2]-x[3])/(2*car.track)
}

import {lightPhase,amberAt,redAt} from './street-signals.js'
const {min,max,abs,sign,sin,cos,sqrt,exp,atan2,PI}=Math
const clamp=(v,a,b)=>min(b,max(a,v))
const X=[0,1,0,-1],Z=[-1,0,1,0]
const mass=[1420,1530,2040,1950,2260,286]
const cruise=[17,15.6,14.2,15.4,12.8,16.5]
const power=[3.4,2.85,2.56,2.82,2.13,3.87]
export function prepareDriver(c,g){
 c.express=false;c.roadY=c.arcS=undefined;c.roadGrade=c.swerving=c.skirt=0
 const type=c.id%6,style=((c.id*37+11)%59)/59
 c.bike=type===5;c.mass=mass[type]
 c.pace=cruise[type]*(.89+.21*style);c.power=power[type]*(.9+.21*style)
 c.headway=1.58-.53*style;c.reaction=.24+.41*(1-style)
 c.tilt=c.dive=c.rack=c.accel=c.steering=c.odometer=0
 c.corner=c.committed=c.redWait=c.blocked=false
 c.linger=c.stunned=c.hazards=c.caution=c.cue=c.recheck=c.honked=0
 c.eventTime=-1;c.hazardBrake=0;c.brake=0;c.change=0
 // Spawn in the flow of the light. Cars already close to a red light
 // start on a braking curve instead of entering at full road speed.
 const d=c.dir,range=(c.nx-c.x)*X[d]+(c.nz-c.z)*Z[d]
 const phase=lightPhase(g.shared?.time??g.time,d%2===0,c.nx,c.nz)
 const space=max(0,range-16.8)
 c.v=min(c.pace*(1-.15*(g.wetness??g.rain)),phase>=amberAt?sqrt(6.6*space):100,
     c.turnIntent?sqrt(30+6*max(0,range-12)):100)
 c.desired=c.v
}
function brakeFor(c,space,leader,wet,comfort=3.3){
 // Approach speed follows a stopping parabola. With a moving leader,
 // also leave room for a reaction interval and its own braking distance.
 if(space<=0){c.hazardBrake=9;return 0}
 const v=max(0,c.v),v0=max(0,leader)
 const cap=sqrt(v0*v0+2*comfort*(1-.16*wet)*space)
 const need=(v*v-v0*v0)/(2*max(.2,space))
 c.hazardBrake=max(c.hazardBrake,need)
 return min(cap,v0+space*1.75)
}
function aheadSpeed(c,d,speed,wet){
 const free=d-(c.bike?4.95:6.15)
 const cruise=max(0,speed+(free-c.v*c.headway*(1+.32*wet))*.64)
 return min(cruise,brakeFor(c,free,speed,wet))
}
// Across each approach a left turn yields to opposing through traffic.
// Late arrivals give the centre to vehicles already clearing the junction.
function junction(c,g,range,wet,desired){
 const phase=lightPhase(g.shared?.time??g.time,c.dir%2===0,c.nx,c.nz)
 const space=range-16.85
 if(!c.committed&&range<16.25)c.committed=true
 if(c.committed)return desired
 if(phase>=amberAt&&phase<redAt&&c.v>3&&space<c.v*.28+c.v*c.v/(wet>.5?9:11)){
   c.committed=true
   return desired
 }
 let wait=phase>=amberAt
 if(!wait&&range<41){
   for(let j=0;j<g.count;j++){
     const o=g.traffic[j]
     if(c===o||!o.alive||o.roadY>1.65)continue
     const dx=o.x-c.nx,dz=o.z-c.nz
     if(abs(dx)>68||abs(dz)>68)continue
     const diff=(o.dir-c.dir+4)%4
     const gap=-(dx*X[o.dir]+dz*Z[o.dir])
     if(diff===2){
       // Reserve the opposing lane for a committed left turn. A waiting
       // left-turner first lets the queue across from them clear.
       if(o.turnIntent===-1&&o.corner&&gap> -4){wait=true;break}
       if(c.turnIntent===-1&&o.turnIntent!==-1&&gap> -5&&
           (gap<17.3&&o.v>.8||gap<o.v*3.6+5)){wait=true;break}
     }
     if(diff===0&&range<32&&gap>0&&gap<24&&abs(o.pass-c.pass)>.48&&
       (o.turnIntent||c.turnIntent)&&(gap<range-.65||abs(range-gap)<=.65&&o.id<c.id)){
       wait=true;break
     }
     if(diff%2&&max(abs(dx),abs(dz))<13.9){
       const behind=dx*X[o.dir]+dz*Z[o.dir]
       if(behind<6&&(o.v>1||o.corner||o.id<c.id)){wait=true;break}
     }
   }
 }
 if(wait){
   c.redWait=true;c.linger=c.reaction
   return min(desired,brakeFor(c,space,0,wet))
 }
 if(c.redWait){
   c.linger=max(0,c.linger-c.senseDt)
   if(c.linger>0&&c.v<1.1)return 0
   c.redWait=false
 }
 return desired
}
export function alertDriver(c,g,d2){
 if(d2>27**2||g.time<(g.hornAfter||0)||c.honked>0||g.room||g.garage)return
 c.honked=8;g.hornAfter=g.time+3.4
 g.notify?.(c.bike?'bikeHorn':'horn')
}
function passing(c,dt,target){
 if(target!==c.change){
   c.change=target;c.cue=.28+(c.id%5)*.063
 }
 c.cue=max(0,c.cue-dt)
 const delta=target-c.pass
 if(!c.cue)c.pass+=clamp(delta,-dt*.55,dt*.55)
 c.indicator=abs(delta)>.045?sign(delta):0
}
export function trafficSpeed(c,g,dt,desired,d2){
 const f=sin(c.a),h=cos(c.a),dir=c.dir,wet=g.wetness??g.rain??0
 const range=(c.nx-c.x)*X[dir]+(c.nz-c.z)*Z[dir]
 c.senseDt=dt;c.hazardBrake=0;c.blocked=false
 let goWide=false,occupied=false,merge=false,yielding=false
 const ai=g.trafficAI,use=ai?.valid(c)&&!(abs(c.z+4092)<149&&abs(c.x-1716)<410)
 if(use){
   const k=8+c.id*12,flags=ai.current[k+9]
   goWide=!!(flags&1)&&range>77;occupied=!!(flags&2);yielding=!!(flags&4);merge=!!(flags&8)
   desired=min(desired,ai.current[k+10])
 }
 if(!c.corner&&range<80)desired=junction(c,g,range,wet,desired)
 if(c.turnIntent===-1&&range>5.5&&range<17){
   for(let i=0;i<g.count;i++){
     const o=g.traffic[i]
     if((o.dir-c.dir+4)%4!==2||o.turnIntent===-1||!o.alive)continue
     const dx=o.x-c.nx,dz=o.z-c.nz
     const gap=-dx*X[o.dir]-dz*Z[o.dir]
     if(abs(dx*Z[o.dir]-dz*X[o.dir])<9&&gap> -4&&gap<max(14,o.v*2.15)){
       desired=min(desired,brakeFor(c,range-6,0,wet))
     }
   }
 }
 if(c.turnIntent){
   const turnSpeed=(c.turnIntent>0?5.55:7.4)*(1-.15*wet)
   desired=min(desired,sqrt(turnSpeed*turnSpeed+5.65*max(0,range-12)))
 }
 // The kernel looks ahead for passing opportunities. Verify gaps against
 // current positions as the neighbour may already be changing lanes.
 for(let j=0;j<g.count;j++){
   const b=g.traffic[j]
   if(c===b||!b.alive||b.roadY>1.65)continue
   const x=b.x-c.x,z=b.z-c.z
   if(abs(x)>46||abs(z)>46)continue
   const d=x*f-z*h,side=x*h+z*f
   if(d< -26||d>43||abs(side)>10)continue
   if(c.dir===b.dir){
     const fast=d<0?max(0,b.v-c.v):max(0,c.v-b.v)
     if(abs(d)<8+fast*1.8){
       const across=(b.x-c.x)*-Z[dir]+(b.z-c.z)*X[dir]+c.pass*3.6
       if(abs(across-3.6)<2.7)occupied=true
       if(abs(across)<2.7)merge=true
     }
   }
   if(d<=0||c.dir===b.dir&&d<2.35&&abs(side)>1.85)continue
   const agreement=cos(b.a-c.a)
   if(abs(side)<2.43&&agreement>.61){
     if(d<32&&b.v+1.6<c.pace&&c.dir===b.dir&&range>77&&b.pass<.2&&b.v>3)goWide=true
     desired=min(desired,aheadSpeed(c,d,b.v*agreement,wet))
   }else if(abs(side)<2.65&&d<15&&(agreement>-.65||abs(side)<1.82)){
     if(b.v>1.25||b.id<c.id||b.stunned>0)desired=min(desired,brakeFor(c,d-5.25,0,wet))
   }
 }
 // Walkers entering the exit zebra are also relevant during a turn.
 for(let i=0;i<g.walkers;i++){
   const p=g.crowd[i]
   if(!p.cross)continue
   const ux=p.x-c.x,uz=p.z-c.z,d=ux*f-uz*h
   if(d<=0||d>36)continue
   const side=ux*h+uz*f,rate=(p.axis?f:h)*p.dir*p.speed
   if(abs(side)<3.2||abs(side+rate*min(2.7,d/max(3,c.v)))<3.4){
     desired=min(desired,brakeFor(c,d-5.05,0,wet))
     c.blocked=true
   }
 }
 for(let j=0;j<g.cops.length;j++){
   const cop=g.cops[j]
   if(!cop.alive)continue
   const x=cop.x-c.x,z=cop.z-c.z
   if(x*x+z*z<37*37&&abs(x*h+z*f)<7.7){yielding=true;desired=min(desired,5)}
 }
 // The player, and their parked car on foot, are separate obstacles.
 const pedestrian=g.walking,local=pedestrian?2:1,peers=g.shared?.obstacles
 let dodge=0
 for(let j=0;j<local+(peers?.length||0);j++){
   const remote=j>=local,b=remote?peers[j-local]:j?g.park:g
   if(!b||!remote&&(j?g.parkAbove:g.aboveStreet))continue
   const x=b.x-c.x,z=b.z-c.z,dist=x*x+z*z
   if(dist>95**2)continue
   const walker=remote?b.walker:!j&&pedestrian
   const vx=remote?b.vx:j?0:walker?g.character?.vx||0:sin(g.a)*g.speed+cos(g.a)*g.slide
   const vz=remote?b.vz:j?0:walker?g.character?.vz||0:-cos(g.a)*g.speed+sin(g.a)*g.slide
   const d=x*f-z*h,side=x*h+z*f
   const u=vx*f-vz*h,lateral=vx*h+vz*f,closing=c.v-u
   // The mirrors matter too. A fast car overtaking in this lane can be
   // given room without cutting in front of an adjacent vehicle.
   if(d< -1){
     if(!walker&&d> -32&&closing< -10&&d/closing<1.2&&abs(side)<2.5&&!occupied&&range>21){
       dodge=1.24;c.indicator=1
     }
     continue
   }
   const eta=(d*closing-side*lateral)/max(.01,closing*closing+lateral*lateral)
   const clearance=walker?2.05:2.72
   const parked=!walker&&abs(u)<.85&&abs(lateral)<.8
   // Allow a controlled crawl around the parked vehicle once the driver
   // has signalled and verified the outer lane. Never creep at a walker.
   const bypass=parked&&!occupied&&c.pass>.43&&range>35&&(side<-.68&&d>4.8||d>7.1)
   if(bypass){goWide=true;desired=min(desired,3.2)}
   if(!bypass&&d>0&&abs(side)<clearance&&d<47){
     desired=min(desired,walker?brakeFor(c,d-4.75,max(0,u),wet):aheadSpeed(c,d-(parked?4.5:0),max(0,u),wet))
     if(!walker&&abs(u)<1.2&&range>38&&d<43)goWide=true
     c.blocked=true
   }
   if(!bypass&&(abs(lateral)>1||u< -1||abs(side)<clearance)&&eta>0&&eta<2.35&&(d-eta*closing)**2+(side+eta*lateral)**2<(walker?3.15:4.35)**2&&d>0){
     const cap=brakeFor(c,d-(walker?4.9:6.4),max(0,u),wet,2.8)
     desired=min(desired,cap,max(0,(d-4.9)/max(1.8,eta+.54)))
     yielding=true
     const offset=side+eta*lateral
     if(eta<1.18&&range>21&&!c.corner&&abs(offset)<2.9){
       if(offset<=.25&&!occupied)dodge=1.26
       if(offset>.25&&!merge)dodge=-1.03
     }
     if(!j&&eta<1.36&&c.v>5.5&&closing>6&&(walker||abs(lateral)>1.2||u< -1))alertDriver(c,g,d2)
   }
 }
 if(!g.walking&&g.airborne&&g.jumpWitness&&d2<92**2){
   // Predict the landing patch instead of braking for an overhead car.
   const up=g.verticalV||0,height=max(0,(g.vehicleY||0)-(g.groundY||0))
   const t=(up+sqrt(up*up+19.62*height))/9.81
   const x=g.x-c.x+t*(sin(g.a)*g.speed+cos(g.a)*g.slide)
   const z=g.z-c.z+t*(-cos(g.a)*g.speed+sin(g.a)*g.slide)
   const ahead=x*f-z*h
   if(t>0&&t<2.6&&ahead>0&&ahead<13+t*c.v&&abs(x*h+z*f)<4.6){
     desired=min(desired,brakeFor(c,ahead-7,0,wet,2.6))
     c.hazards=max(c.hazards,.84);yielding=true
   }
 }
 if(dodge&&!c.stunned){c.skirt=dodge;c.swerving=.43}
 const e=g.incident
 if(e&&c.eventTime!==e.time&&g.time-e.time<2.45){
   const dx=e.x-c.x,dz=e.z-c.z,r=dx*dx+dz*dz
   if(r<(19+min(22,e.deltaV))**2){
     c.eventTime=e.time
     if(dx*f-dz*h> -3.5){
       c.caution=2.6+.18*(c.id%6)
       if(r<19**2&&abs(dx*h+dz*f)<6.2)c.hazards=max(c.hazards,1.45)
     }
   }
 }
 if(c.caution>0)desired=min(desired,c.pace*(1-.62*min(1,c.caution)))
 if(c.stunned>0){desired=0;c.hazardBrake=8.6;yielding=true}
 if(goWide&&!occupied&&!c.stunned&&!c.corner&&range>38)c.hold=3.55
 c.hold=max(0,c.hold-dt)
 const target=c.corner?0:merge&&c.pass>.5?1:range<36?0:!occupied&&(c.hold>0||yielding&&c.stunned<=0)?1:0
 passing(c,dt,target)
 if(c.swerving)c.indicator=sign(c.skirt)
 c.yielding=yielding
 if(c.turnIntent&&(c.corner||range<32))c.indicator=c.turnIntent
 return desired
}
// Pure pursuit along a quarter-circle tangent to the two lane centres.
// Continue the lookahead down the exit so the steering unwinds naturally.
function aim(c,choose,g){
 let d=c.dir,X0=X[d],Z0=Z[d],turn=c.turnIntent
 let dx=c.nx-c.x,dz=c.nz-c.z,range=dx*X0+dz*Z0,side=dx*Z0-dz*X0
 if(turn&&range<=12)c.corner=true
 if(turn?c.corner&&side*turn>=11.9:range<.1){
   choose(g,c)
   c.committed=c.redWait=c.corner=false
   c.linger=c.recheck=0
   d=c.dir;X0=X[d];Z0=Z[d];turn=c.turnIntent
   dx=c.nx-c.x;dz=c.nz-c.z;range=dx*X0+dz*Z0;side=dx*Z0-dz*X0
 }
 const look=clamp(3.55+.41*abs(c.v),3.55,11)
 let forward=look,right=clamp(3.6+3.6*c.pass+c.skirt,2.15,7.88)-side
 if(turn&&range<12+look){
   const radius=12-3.6*turn
   const angle=c.corner?clamp(atan2(12-range,12-turn*side),0,PI*.5):0
   const ahead=angle*radius+look-max(0,range-12)
   const a=min(PI*.5,ahead/radius)
   right=turn*(12-radius*cos(a)+max(0,ahead-radius*PI*.5))-side
   forward=range-12+radius*sin(a)
 }
 const target=atan2(forward*X0-right*Z0,-forward*Z0-right*X0)
 const error=atan2(sin(target-c.a),cos(target-c.a))
 c.rack=clamp(atan2(5.52*sin(error),max(1,sqrt(forward*forward+right*right))),-.55,.55)
 if(abs(error)>1.65)c.rack=sign(error)*.55
}
export function driveStreet(c,g,dt,d2,choose){
 c.stunned=max(0,c.stunned-dt);c.hazards=max(0,c.hazards-dt)
 c.caution=max(0,c.caution-dt);c.honked=max(0,c.honked-dt)
 c.swerving=max(0,c.swerving-dt)
 if(!c.swerving)c.skirt*=exp(-dt*4.6)
 if(d2<160**2||c.stunned||((c.id+g.frame)&3)===0)aim(c,choose,g)
 c.recheck-=dt;c.lag+=dt
 if(c.recheck<=0){
   c.desired=trafficSpeed(c,g,c.lag,c.pace*(1-.165*(g.wetness??g.rain))*(1-.13*(g.mist||0)),d2)
   c.recheck=d2<36**2?0:d2<88**2?.05:d2<160**2?.1:.2
   c.lag=0
 }
 const old=c.v,wet=g.wetness??g.rain??0
 const safety=8.95-1.55*wet
 const accel=c.power*max(.57,1-.38*abs(old)/c.pace)*(1-.16*wet)
 const slowing=c.desired<old
 const need=slowing?max((old-c.desired)*1.8,min(safety,c.hazardBrake)):0
 const target=slowing?-min(safety,need):min(accel,(c.desired-old)*1.45)
 const jerk=c.stunned||c.hazardBrake>5.4?54:slowing?12:7
 c.accel+=clamp(target-c.accel,-jerk*dt,jerk*dt)
 c.v=old+c.accel*dt
 if(old>=0&&c.v<0||old<0&&c.v>0||abs(c.v)<.012&&c.desired<.015)c.v=c.accel=0
 if(old<0&&c.stunned)c.v=min(0,old+dt*6)
 c.brake=+(c.accel<-.74||c.v<.3&&c.desired<.3||c.stunned>0)
 const rolling=.5*(old+c.v)
 c.steering+=clamp(c.rack-c.steering,-1.6*dt,1.6*dt)
 const maxYaw=min(1.44,(6.4-wet)/max(2,abs(rolling)))
 const yaw=c.stunned?0:clamp(rolling*Math.tan(c.steering)/2.76,-maxYaw,maxYaw)
 const a=c.a+yaw*dt*.5
 c.a+=yaw*dt
 c.x+=sin(a)*rolling*dt;c.z-=cos(a)*rolling*dt
 c.odometer+=rolling*dt
 // The motorcycle leans into a turn, while a car loads its outside tires.
 const bend=clamp(yaw*rolling/9.81,-.64,.64)
 c.tilt+=((c.bike?-atan2(bend,1):bend*.054)-c.tilt)*(1-exp(-dt*6.5))
 c.dive+=(clamp(c.accel*.0035,-.033,.014)-c.dive)*(1-exp(-dt*8.2))
}

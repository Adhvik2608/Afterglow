// Metres in character space. The solver is shared serially by visible actors.
// Every actor has its own pair of contact anchors, indexed by actor ID rather
// than by renderer slot, so an LOD reassignment cannot inherit another gait.
import * as T from 'three'
import {roadHeight} from './elevation.js'
const {sin,cos,max,min,abs,sqrt,PI,hypot,exp,floor}=Math
const tau=2*PI,clamp=(x,a,b)=>max(a,min(b,x)),mix=(a,b,t)=>a+(b-a)*t
const smooth=x=>x*x*(3-2*x)
export class Limb {
 constructor(length){
  this.length=length
  this.mid=new T.Vector3();this.axis=new T.Vector3();this.pole=new T.Vector3()
 }
 solve(root,end,x,y,z){
  const axis=this.axis.subVectors(end,root),length=axis.length()
  if(length<.00001)axis.set(0,-1,0)
  else axis.multiplyScalar(1/length)
  this.pole.set(x,y,z)
  this.pole.addScaledVector(axis,-this.pole.dot(axis))
  if(this.pole.lengthSq()<.00001){
    if(abs(axis.x)<.8)this.pole.set(1,0,0)
    else this.pole.set(0,0,1)
    this.pole.addScaledVector(axis,-this.pole.dot(axis))
  }
  this.pole.normalize()
  const reach=clamp(length,.004,2*this.length-.00001)
  if(abs(length-reach)>.000001)end.copy(root).addScaledVector(axis,reach)
  return this.mid.copy(root).addScaledVector(axis,reach*.5).addScaledVector(this.pole,sqrt(max(0,this.length*this.length-.25*reach*reach)))
 }
}
function contact(side){
 return {x:side*.136,z:side*.068,y:.074,plant:false,anchorX:0,anchorZ:0,roll:0,turn:0,heading:0}
}
export function gaitState(){
 return {feet:[contact(-1),contact(1)],initialized:false,phase:0,lastX:0,lastZ:0,lastA:0,scale:1,step:0,
  run:0,sprint:0,blend:0,support:0,bob:0,turn:0,cross:0,accel:0,lastSpeed:0,lastTime:-1,talk:0,gaze:0,wave:0,panic:0}
}
export function plantFeet(p,dt,x,z,a,speed,scale,strafe,grounded,slim){
 const previous=p.initialized
 let dx=x-p.lastX,dz=z-p.lastZ,da=a-p.lastA
 if(da>PI)da-=tau
 if(da< -PI)da+=tau
 const moved=previous?hypot(dx,dz)/scale:0
 const reset=!previous||moved>1.5||abs(da)>1.12||abs(scale-p.scale)>.02||dt>.32
 const pace=abs(speed)
 const stride=smooth(clamp((pace-1.52)/2.98,0,1)),sprint=clamp((pace-4.5)/4.5,0,1)
 if(reset){
   p.phase=0;p.blend=p.turn=p.cross=p.accel=0;p.run=stride;p.sprint=sprint
   p.lastSpeed=speed;dx=dz=da=0
 }
 const rate=1-exp(-dt*13)
 p.run+=(stride-p.run)*rate
 p.sprint+=(sprint-p.sprint)*rate
 p.turn+=(clamp(da/max(.001,dt)*.38,-1,1)-p.turn)*rate
 p.accel+=(clamp((speed-p.lastSpeed)/max(.003,dt)*.07,-1,1)-p.accel)*(1-exp(-dt*8))
 const travel=reset?0:moved,progress=travel+abs(da)*.18
 const active=grounded&&progress>.000008
 const magnitude=active?min(1,abs(speed)*.91+abs(p.turn)*.95):0
 p.blend+=(magnitude-p.blend)*rate
 p.lastX=x;p.lastZ=z;p.lastA=a;p.lastSpeed=speed;p.scale=scale;p.initialized=true
 // One cycle covers both footfalls. Faster travel lengthens the stride and
 // introduces a flight phase rather than accelerating a short walking loop.
 const legSpan=.84+.62*min(1,pace/1.55)+1.51*p.run+1.13*p.sprint
 if(active){
   p.phase+=progress/legSpan
   p.phase-=floor(p.phase)
 }
 p.step=p.phase*tau
 const duty=.584-.279*p.run-.067*p.sprint
 const balance=p.step-PI*duty
 p.support=-cos(balance)*p.blend
 p.bob=(.021-.052*p.run-.014*p.sprint)*cos(2*balance)*p.blend
 const c=cos(a),s=sin(a),width=scale*(slim?.933:1),direction=speed<0?-1:1
 // During braking and turns the hips lead the direction of travel.
 // Aim the next footfall along the remaining momentum without crossing
 // the centre line or moving an already planted sole.
 const cross=active&&!strafe&&pace>.25?clamp((dx*c+dz*s)*direction/max(.00001,travel*scale),-.53,.53):0
 p.cross+=(cross-p.cross)*rate
 const turning=abs(speed)<.4?min(1,abs(p.turn)):0
 for(let i=0;i<2;i++){
   const foot=p.feet[i],j=2*i-1
   const t=(p.phase+.5*i)%1,plant=t<duty
   const u=clamp((t-duty)/(1-duty),0,1)
   // Match the velocity of the planted foot at toe-off and heel-strike.
   // The heel recovers first, then the shin swings beneath the knee.
   const high=sin(PI*u)**2*(1+(.18+.24*p.run)*sin(tau*u))
   const recovery=.5-smooth(u)+u*(1-u)*(1-2*u)*min(1.75,(1-duty)/duty)
   const along=(plant?t/duty-.5:recovery)*duty*legSpan*p.blend*direction
   const targetX=j*.135-(strafe?along*.66:clamp(along*p.cross,-.095,.095))
   const targetZ=strafe?j*.057:along*(1-.66*turning-.48*p.cross*p.cross)+j*.058*(1-p.blend)
   if(!active||!plant||reset){
     foot.plant=false
     const factor=reset||active?1:rate
     foot.x=mix(foot.x,targetX,factor)
     foot.z=mix(foot.z,targetZ,factor)
     foot.turn*=1-factor
   }else{
     if(!foot.plant){
       // First stance sample establishes a fixed world-space ankle. Preserve
       // this contact through steering, until push-off or the reach limit.
       foot.anchorX=x+c*targetX*width-s*targetZ*scale
       foot.anchorZ=z+s*targetX*width+c*targetZ*scale
       foot.heading=a;foot.plant=true
     }
     const rx=foot.anchorX-x,rz=foot.anchorZ-z
     foot.x=(c*rx+s*rz)/width;foot.z=(-s*rx+c*rz)/scale
     foot.turn=clamp(Math.atan2(sin(a-foot.heading),cos(a-foot.heading)),-.4,.4)
     if(abs(foot.z)>.554||foot.x*j<.023||abs(foot.x)>.482){
       foot.plant=false;foot.x=targetX;foot.z=targetZ
     }
   }
   const heel=smooth(max(0,1-min(t,1-t)/.081))
   const toe=smooth(max(0,1-abs(duty-t)/.094))
   foot.roll=(.104*heel-.193*toe-high*(.225+.364*p.run+.101*p.sprint))*p.blend
   foot.y=.074+p.blend*(high*(.114+.164*p.run+.099*p.sprint)+heel*.011+toe*.038)
 }
}
// 48 local slots and six independent near-field online poses.
const walkers=Array.from({length:54},gaitState)
const leg=new Limb(.438),arm=new Limb(.323),base=new T.Vector3(),end=new T.Vector3()
function streetLift(actor,foot,scale,c,s){
 const f=foot.x*scale*(actor.slim?.933:1),r=foot.z*scale
 const x=actor.x+c*f-s*r,z=actor.z+s*f+c*r
 const u=actor.axis?z:x
 const kerb=clamp((abs(132*Math.round(u/132)-u)-10.3)*1.25,0,1)*.157
 return clamp((roadHeight(x,z)-roadHeight(actor.x,actor.z)+kerb-actor.foot)/scale,-.18,.18)
}
export function reachHip(p,x,twist=0,roll=0,left=0,right=0){
 let h=1.2
 for(let i=0;i<2;i++){
   const j=i?1:-1,f=p.feet[i],dx=f.x-x-.1*j,dz=f.z-.061*j*twist
   h=min(h,f.y+(i?right:left)-.096*j*roll+sqrt(max(.21,.874**2-dx*dx-dz*dz)))
 }
 return h
}
// Only exterior pedestrians opt in. Keep the short reaction envelope with
// the reusable pedestrian, so neither a detail switch nor an indoor or
// multiplayer pose can steal the stance of a walker on the sidewalk.
const street=new WeakMap()
export function streetMotion(actor,id,now,rain){
 let pose=street.get(actor)
 if(!pose){
   pose={time:-1,state:actor.visitGait??gaitState(),shelter:0,guard:0,duck:0,
     lean:0,cross:0,shift:0,phone:0,side:0,x:0,z:0,id:-1}
   street.set(actor,pose)
 }
 const dt=now-pose.time,dx=actor.x-pose.x,dz=actor.z-pose.z
 const reset=pose.id!==id||dt<0||dt>.34||dx*dx+dz*dz>2.25
 if(!reset&&dt===0)return pose
 if(reset)pose.state.initialized=false
 const react=reset?1:1-exp(-dt*22),ease=reset?1:1-exp(-dt*7.8)
 const speed=abs(actor.speed),sideways=reset?0:(dx*cos(actor.angle)+dz*sin(actor.angle))/max(.001,dt)
 const t=now+(id%91)*1.754
 pose.cross+=(clamp(sideways*.44,-1,1)-pose.cross)*ease
 pose.side+=(clamp(sideways,-3.6,3.6)-pose.side)*react
 pose.duck+=(clamp(actor.startle||0,0,1)-pose.duck)*react
 pose.guard+=(clamp(actor.brace||0,0,1)-pose.guard)*ease
 pose.phone+=((actor.phone||0)-pose.phone)*ease
 const wet=actor.umbrella?0:clamp(((rain||0)-.28)*1.49,0,1)
 pose.shelter+=(wet-pose.shelter)*ease
 // Change the supporting leg slowly in a queue. The chest counters the
 // pelvis laterally while the foot locations stay fixed.
 const idle=1-clamp(speed*1.26,0,1)
 pose.shift=idle*(.049*sin(.98*t)+.011*cos(1.64*t))
 pose.lean=pose.guard*.074+pose.shelter*.069+.039*pose.phone+pose.duck*.129
 pose.time=now;pose.x=actor.x;pose.z=actor.z;pose.id=id
 return pose
}
export function poseWalker(model,actor,id,now){
 const response=street.get(actor)
 const state=response?.state??actor.visitGait??walkers[id%walkers.length],slim=actor.slim??(id&1),height=model.mesh.scale.y
 const time=Number.isFinite(now)?now:actor.phase
 const dt=time-state.lastTime
 if(dt<0||dt>.32||state.lastTime<0)state.initialized=false
 if(dt!==0||!state.initialized){
   // A startled pedestrian can step sideways while their route speed is
   // still zero. A foot must lift during that evasive movement, too.
   const sideStep=!!response&&abs(response.side)>.4&&abs(actor.speed)<.55
   const velocity=sideStep?response.side:actor.speed
   plantFeet(state,dt>0&&dt<=.32?dt:1/60,actor.x,actor.z,actor.angle,velocity,height,sideStep,true,slim)
 }
 const blend=1-exp(-15*clamp(dt,0,.18))
 state.lastTime=time
 state.talk+=((actor.talk||+!!actor.social)-state.talk)*blend
 state.wave+=((actor.wave||0)-state.wave)*blend
 state.panic+=((actor.panic>0?1:0)-state.panic)*blend
 state.gaze+=((actor.look||0)-state.gaze)*blend
 const t=time+id*1.732,b=state.blend,run=state.run*b,phase=state.step
 const gait=cos(phase-.19)*b,still=1-b
 const breath=sin(t*(1.64+.07*(id%7)))
 const duck=response?.duck||0,guard=response?.guard||0,wet=response?.shelter||0
 const weight=response?.shift||0,cross=response?.cross||0
 const bump=actor.contactBody
 const stagger=bump?.lock>0?(bump.stagger||0)*min(1,bump.lock*3):0
 const reserve=guard*(1-run),flinch=.132*duck+.058*reserve+.18*stagger
 const sway=(.034-.013*run)*state.support+still*(.023*sin(t*.71)+.008*sin(t*1.13))+weight+.037*cross
 const lean=.037+.053*b+.128*run+.08*state.accel+.102*state.panic-.018*state.talk+(response?.lean||0)
 const yaw=gait*(.122+.095*run)+sin(.91*t)*.042*still+(response?state.gaze*(.18+.17*guard)-.15*cross:0)
 const bank=-.031*state.support-.103*state.turn-.124*cross+.63*weight+.24*stagger*(bump?.direction||0)
 const hipRoll=.042*state.support+.014*still*breath-.52*weight
 let left=0,right=0
 if(Number.isFinite(actor.foot)){
   const c=cos(actor.angle),s=sin(actor.angle)
   left=streetLift(actor,state.feet[0],height,c,s)
   right=streetLift(actor,state.feet[1],height,c,s)
 }
 const seat=actor.sit||0
 const hip=mix(min(reachHip(state,sway,yaw,hipRoll,left,right),.923-.032*b+state.bob+.004*breath-flinch),.567/height,seat)
 const nod=response?(.028*run*sin(2*phase-.4)+.013*still*sin(.72*t)-.295*response.phone-.106*wet-.146*duck):0
 const tilt=.017*breath+.044*state.talk*sin(7.17*t)+nod
 const gaze=state.gaze+still*.061*sin(.91*t)-.17*state.turn+(response ? .08*guard*state.gaze-.16*cross : 0)
 const shrug=.033*duck+.015*reserve+.016*wet
 const shoulderZ=-.41*sin(lean),shoulderY=hip+.41*cos(lean)+shrug
 const bone=model.local
 model.express?.(time,id,gaze,state.talk>.2||duck>.55,min(1,.05+actor.speed*.147))
 bone(12,sway,hip,0,0,-.61*yaw,hipRoll)
 bone(0,sway,hip,0,-lean,yaw,bank,slim?.938:1)
 bone(1,sway-.632*(bank+sin(lean)*sin(yaw)),hip+.639*cos(lean)-.029*duck,-.639*sin(lean)-.024,-lean*.32+tilt,gaze,bank*.35)
 for(let i=0;i<2;i++){
  const side=2*i-1,foot=state.feet[i]
  base.set(sway+.10*side,hip+.096*side*hipRoll,.061*side*yaw)
  end.set(foot.x,foot.y+(i?right:left),mix(foot.z,-.457,seat))
  const knee=leg.solve(base,end,side*.067,0,-1)
  model.link(6+i,base,knee,.438);model.link(8+i,knee,end,.438)
  bone(10+i,end.x,end.y,end.z,foot.roll,foot.turn-.093*side)
  base.set(sway+side*(slim?.21:.222)-.4*bank,shoulderY+side*bank*.19,shoulderZ-side*yaw*.218)
  const bag=i===0&&actor.carry===1,phone=i===1&&actor.carry===2?actor.phone||0:0
  const umbrella=i===1&&actor.umbrella
  const gesture=i?state.wave:0,chat=state.talk*(.56+.44*sin(t*4.8+side*1.7))
  const swing=side*gait
  end.set(sway+side*(.27+run*.043+.11*chat),hip-.184+b*.073+.16*run+.245*chat+.106*max(0,swing),
    shoulderZ-.057-swing*(.284+.096*run)-.112*run-.221*chat)
  if(response){
    // The bent elbow drives the hand inward on the forward stroke.
    // The other arm opens behind the torso to balance the planted foot.
    const pump=clamp(run+.36*guard*b,0,1)
    end.x=mix(end.x,sway+side*(.254-.089*swing),pump)
    end.y=mix(end.y,hip+.15+.194*swing+.032*state.accel,pump)
    end.z=mix(end.z,shoulderZ-.121-.359*swing,pump)
    end.x-=.099*cross*(1-run)
    end.x+=side*.22*stagger;end.y+=.29*stagger
    end.y+=.104*abs(cross)*(1-run)
  }
  if(seat){
    end.y=mix(end.y,hip+.104,seat);end.z=mix(end.z,-.35,seat)
    end.x=mix(end.x,.132*side,seat)
  }
  if(bag)end.set(-.312-.03*guard,hip-.214+.135*duck,shoulderZ-.052*swing)
  if(umbrella)end.set(.29,hip+.349,-.30)
  else if(phone>.01){
    end.x=mix(end.x,.163,phone)
    end.y=mix(end.y,hip+.472,phone)
    end.z=mix(end.z,-.302,phone)
  }else if(gesture>.002){
    end.x=mix(end.x,.443+.102*cos(t*12),gesture)
    end.y=mix(end.y,hip+.757,gesture)
    end.z=mix(end.z,-.249,gesture)
  }
  if(response&&!bag&&!umbrella){
    // Startle gives way to a shorter protective arm carriage during
    // escape. A free hand shields the brow in sustained rain.
    const shade=i&&wet?wet*(1-gesture)*(1-phone)*(1-guard)*(1-duck)*(1-.71*run)*smooth(clamp(.43+1.36*sin(.89*t),0,1)):0
    if(shade>.001){
      end.x=mix(end.x,.118,shade)
      end.y=mix(end.y,hip+.747+.021*breath,shade)
      end.z=mix(end.z,shoulderZ-.282,shade)
    }
    const guardArm=max(duck,reserve*.69)
    if(guardArm>.001){
      const high=.5-.5*clamp(side*state.gaze*3,-1,1)
      end.x=mix(end.x,sway+side*(.301-.141*high),guardArm)
      end.y=mix(end.y,hip+(.482+.184*high)+.043*breath,guardArm)
      end.z=mix(end.z,shoulderZ-(.444-.128*high),guardArm)
    }
  }
  const elbow=arm.solve(base,end,side*(gesture+.29+.48*duck+.29*wet),-.75,.75)
  model.link(2+i,base,elbow,.323);model.link(4+i,elbow,end,.323)
 }
 return state
}

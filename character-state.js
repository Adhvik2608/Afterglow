import {clearBalance,balanceState,balanceTick,footing,recover} from './balance.js'
import {inRiver} from './river-plan.js'
import {resetMotion,accelerate,gradePace,land} from './foot-motion.js'
import {traverse} from './traverse.js'
import {courtyard} from './courtyards.js'
import {promenade} from './exterior-grid.js'
import {LIMIT,gardenLot,gardenWater} from './districts.js'
import {gaitState,plantFeet} from './gait.js'
// All movement is evaluated at the regular simulation tick. Input events latch
// requests here; neither characters nor actions maintain their own clock.
const {max,min,abs,sin,cos,exp,round,hypot,atan2,PI}=Math
const bounded=(x,minv,maxv)=>max(minv,min(maxv,x))
const lateral=x=>abs(x-132*round(x/132))
import {terrainAt,grade,heightAt} from './terrain.js'
export function walkable(x,z){
 if(inRiver(x,z))return true
 if(abs(x)>LIMIT||abs(z)>LIMIT)return false
 return min(lateral(x),lateral(z))<=10.78||terrainAt(x,z)>=0||courtyard(x,z)>0||promenade(x,z)||gardenLot(Math.floor(x/132),Math.floor(z/132))&&!gardenWater(x,z)
}
export function makeCharacter(){
 return {ragdoll:balanceState(),balance:0,balanceTime:0,balancePower:0,balanceSide:0,risk:0,vx:0,vz:0,moveX:0,moveZ:0,slope:0,impact:0,landTime:.19,sideLoad:0,pov:0,gait:gaitState(),anticipate:0,leftTurn:0,bank:0,throttle:0,braking:0,vibration:0,headTurn:0,load:0,height:0,up:0,crouching:false,crouch:0,cover:false,lean:0,stumble:0,land:0,
   vault:0,vaultX:0,vaultZ:0,vaultRange:0,look:0,mode:'Drive',stride:0,spring:0,
   boardX:0,boardZ:0,boardA:0,zoom:0,scan:0,lastX:0,lastZ:0,entry:0,actionLock:0}
}
export function clearPose(g){
 const p=g.character
 clearBalance(p);resetMotion(p)
 p.height=p.up=p.crouch=p.land=p.stumble=p.vault=p.lean=p.stride=p.scan=p.entry=p.actionLock=0
 p.floorY=undefined;p.fallSpeed=p.mantleTime=p.mantleSpeed=p.gripTop=0;p.gripWall=p.fastClimb=false
 p.gait.initialized=false;p.anticipate=0;p.viewYaw=p.viewPitch=p.arm=p.boom=p.lens=p.shoulder=p.first=undefined
 p.crouching=p.cover=false;p.mode='Drive';g.door=0
}
export function beginTransfer(g){
 clearPose(g)
 const p=g.character
 p.boardX=g.x;p.boardZ=g.z;p.boardA=g.a;p.mode=g.walking?'Exit':'Enter'
 p.entry=g.walking?1:-1
}
export function gesture(g,type){
 const p=g.character
 if(type==='scan'){p.scan=4;return}
 if(!g.walking||p.entry||p.stumble||p.vault||p.ragdoll.active)return
 if(type==='crouch'&&p.gripWall){p.gripWall=false;p.fallSpeed=.01;return}
 if(type==='jump'&&(p.gripWall||p.fallSpeed||p.mantleTime))return
 if(type==='crouch'){p.crouching=!p.crouching;p.cover=false;return}
 const dx=g.park.x-g.x,dz=g.park.z-g.z,r=hypot(dx,dz)
 if(type==='cover'){
   if(p.cover){p.cover=false;p.crouching=false;return}
   const curb=min(lateral(g.x),lateral(g.z))
   if(r>=3.1&&(curb<9.2||curb>10.78)){g.alert='MOVE NEAR YOUR CAR OR THE KERB';g.alertTime=1.3;return}
   p.cover=p.crouching=true
   if(r<3.1)g.a=atan2(-dx,dz)
   else if(lateral(g.x)<lateral(g.z))g.a=g.x>132*round(g.x/132)?-PI/2:PI/2
   else g.a=g.z>132*round(g.z/132)?0:PI
   return
 }
 if(type==='jump'&&!p.height&&!p.land){
   if(p.anticipate>0)return
   p.cover=p.crouching=false
   // Vault a low bonnet only from its side. Tall trucks and vans are excluded.
   const toward=dx*sin(g.a)-dz*cos(g.a)
   const across=dx*cos(g.park.a)+dz*sin(g.park.a)
   const along=dx*sin(g.park.a)-dz*cos(g.park.a)
   const landing=(abs(across)+1.58)*Math.sign(across)
   if(walkable(g.x+landing*cos(g.park.a),g.z+landing*sin(g.park.a))&&(g.vehicle.id<21||g.vehicle.id>=26&&g.vehicle.id<=29)&&along<-.6&&along>-2.3&&abs(across)<2.45&&abs(across)>1.1&&toward>.72&&abs(sin(g.a-g.park.a))>.72){
     p.vault=1;p.vaultRange=abs(across)+1.58
     p.vaultX=Math.sign(across)*cos(g.park.a);p.vaultZ=Math.sign(across)*sin(g.park.a)
     p.mode='Vault'
   }else{
    p.anticipate=.078;p.mode='Prepare'
   }
 }
}
export function poseTick(g,dt){
 const p=g.character
 p.scan=max(0,p.scan-dt)
 const turn=bounded(g.turn||0,-1,1),moving=min(1,(g.v||0)*.099)
 const lean=g.vehicle?.shape==='bike'&&g.speed?bounded(Math.atan((g.ay||0)/9.81),-.72,.72):turn*.293
 p.bank+=(-lean*moving-p.bank)*(1-exp(-dt*8.7))
 p.throttle+=((g.throttle||0)-p.throttle)*(1-exp(-dt*6.9))
 p.braking+=((g.brake||0)-p.braking)*(1-exp(-dt*10.4))
 p.load+=(bounded((g.ax||0)*.022,-.32,.32)-p.load)*(1-exp(-dt*7))
 p.headTurn+=(-turn*.319-p.headTurn)*(1-exp(-dt*11.1))
 p.vibration=sin(g.time*(13.2+moving*2.9))*.0021*moving
 const k=g.exit
 const latch=bounded(min(k/.24,(1-k)/.28),0,1)
 g.door=p.entry?latch*latch*(3-2*latch):0
 if(p.entry&&(p.entry>0&&k>=1||p.entry<0&&k<=0)){
  p.entry=0;p.mode=g.walking?'Idle':'Drive';g.door=0
 }
}
export function locomotion(g,dt,gas,back,steer,sprint){
 const p=g.character
 p.land=max(0,p.land-dt);p.stumble=max(0,p.stumble-dt);p.actionLock=max(0,p.actionLock-dt)
 if(p.entry)return
 if(p.ragdoll.active&&recover(g,dt,abs(gas-back)+abs(steer)>.08))return
 balanceTick(p,dt)
 const previous=p.floorY
 if(p.mantleTime>0){
   const k=min(1,dt/p.mantleTime)
   const dx=p.mantleX-g.x,dz=p.mantleZ-g.z
   if(k===1&&p.mantleSpeed&&gas>back){
     const factor=p.mantleSpeed/max(.00001,hypot(dx,dz))
     p.vx=dx*factor;p.vz=dz*factor;g.speed=g.v=hypot(p.vx,p.vz)
   }
   g.x+=dx*k;g.z+=dz*k
   p.mantleTime=max(0,p.mantleTime-dt);p.mode='Mantle';return
 }
 p.crouch+=((p.crouching?1:0)-p.crouch)*(1-exp(-dt*11))
 p.lean+=((p.cover?1:0)-p.lean)*(1-exp(-dt*8))
 if(p.vault){
  const step=min(p.vault,dt/.77)
  g.x+=p.vaultX*step*p.vaultRange;g.z+=p.vaultZ*step*p.vaultRange
  p.floorY=g.surfaces?.probe(g.x,g.z,g.vehicleY??0).floor??heightAt(g.x,g.z)
  p.vault-=step;p.height=1.12*sin(PI*p.vault)
  g.v=g.speed=0;resetMotion(p)
  if(!p.vault){land(p,8.5);p.height=0}
  return
 }
 if(p.anticipate>0){
   p.anticipate=max(0,p.anticipate-dt)
   if(!p.anticipate){p.up=7.5;p.height=.001}
 }
 if(p.height>0){
  p.height+=dt*(p.up-10*dt);p.up-=dt*20
  if(p.height<=0){land(p,-p.up);p.height=p.up=0}
 }
 if(p.cover&&abs(gas-back)>.1){p.cover=p.crouching=false}
 p.leftTurn+=(steer-p.leftTurn)*(1-exp(-dt*13))
 const airborne=p.height>0||!!p.fallSpeed,swim=p.mode==='Swim'
 // The hips turn rapidly from rest and take a wider arc at full sprint.
 const pivot=airborne?.35:1/(1+.012*g.v*g.v)
 let strideHeading
 if(!p.cover&&Number.isFinite(p.yaw)){
   const forward=gas-back,amount=min(1,hypot(steer,forward))
   if(amount>.01){
     const error=p.yaw+atan2(steer,forward)-g.a
     const delta=atan2(sin(error),cos(error)),rate=dt*PI*3*pivot
     g.a=atan2(sin(g.a+bounded(delta,-rate,rate)),cos(g.a+bounded(delta,-rate,rate)))
     // Start in the requested direction from rest while the hips turn.
     // At speed the existing arc and braking still carry momentum.
     if(!airborne&&g.v<.12)p.departing=true
     if(airborne||abs(delta)<rate)p.departing=false
     const pivotBlend=p.departing?1:0
     strideHeading=g.a+(delta-bounded(delta,-rate,rate))*pivotBlend
     gas=amount*(max(0,cos(delta))*(1-pivotBlend)+pivotBlend);back=0
   }else p.departing=false
 }else if(!p.cover)g.a+=steer*2.64*dt*(airborne?.35:1)
 const dir=(strideHeading??g.a)+(p.cover?PI*.5:0),sx=sin(dir),sz=-cos(dir)
 const input=p.cover?steer:gas-back
 const pace=p.cover?1.2:swim?(sprint?5.1:2.8):p.crouching?1.45:sprint?9:4.5
 const ground=!airborne&&!swim&&!p.gripWall&&(p.floorY===undefined||abs(p.floorY-heightAt(g.x,g.z))<.23)
 const uphill=ground&&input?grade(g.x,g.z,sx,sz)*Math.sign(input):0
 p.slope+=(bounded(uphill,-1,1)-p.slope)*(1-exp(-dt*14))
 const target=p.stumble?0:input*pace*(ground?gradePace(p.slope):1)*(1-p.balance*.15)
 // A teleport, room transfer or failed contact may have cleared scalar
 // speed between ticks. Do not carry an old heading into a fresh departure.
 if(!g.speed)p.vx=p.vz=0
 const oldX=p.vx,oldZ=p.vz
 const braking=target*(sx*p.vx+sz*p.vz)<g.v*g.v-.001
 const traction=(1-.11*bounded(g.rain||0,0,1))*(1-.22*abs(p.slope))
 const cap=airborne?5.6:swim?8.4:(braking?24:sprint?21.2:p.crouching?13:28)*traction
 const response=airborne?(input?2.45:.067):swim?5:16
 accelerate(p,dt,sx*target,sz*target,cap,response)
 const sign=p.cover||!Number.isFinite(p.yaw)?(p.vx*sx+p.vz*sz<0?-1:1):1
 g.v=hypot(p.vx,p.vz);g.speed=sign*g.v
 const startX=g.x,startZ=g.z,x=startX+p.moveX,z=startZ+p.moveZ
 const dx=x-g.park.x,dz=z-g.park.z
 const parked=abs(dx*cos(g.park.a)+dz*sin(g.park.a))<1.39&&abs(dx*sin(g.park.a)-dz*cos(g.park.a))<2.53
 const blocked=!walkable(x,z)
 let motion=''
 if(g.surfaces){
    motion=traverse(g,p,dt,x,z,sprint,abs(gas-back)>.03||p.cover&&abs(steer)>.03)
 }else if(!parked&&!blocked){
   if(p.height){
     p.height+=heightAt(g.x,g.z)-heightAt(x,z)
     if(p.height<=0){land(p,-p.up);p.up=p.height=0}
   }
   g.x=x;g.z=z
 }
 else{
   // Snap to the last footpath centimetre so approaching a doorway at
   // sprint speed never leaves the interaction radius out of reach.
   if(blocked&&!parked){
     let lo=0,hi=1
     for(let i=0;i<5;i++){
       const k=(lo+hi)*.5
       if(walkable(g.x+(x-g.x)*k,g.z+(z-g.z)*k))lo=k
       else hi=k
     }
     g.x+=(x-g.x)*lo;g.z+=(z-g.z)*lo
   }
   if(!p.height&&g.v>5&&p.actionLock===0){p.stumble=.56;p.actionLock=1.25}
   g.v=g.speed=0
 }
 // Keep only the component along the actual contact tangent when a
 // glancing hit slides down the side of the parked vehicle.
 if(!g.speed)p.vx=p.vz=0
 else if(abs(g.x-x)+abs(g.z-z)>.000001){
   const mx=g.x-startX,mz=g.z-startZ,d2=mx*mx+mz*mz
   const along=d2>.00000001?max(0,(p.vx*mx+p.vz*mz)/d2):0
   p.vx=along*mx;p.vz=along*mz;g.v=hypot(p.vx,p.vz);g.speed=sign*g.v
 }
 const load=((p.vx-oldX)*cos(g.a)+(p.vz-oldZ)*sin(g.a))/max(.001,dt)
 p.sideLoad+=(bounded(load/18,-1,1)-p.sideLoad)*(1-exp(-dt*9))
 p.stride+=(min(1,g.v*.43)-p.stride)*(1-exp(-dt*13))
 footing(g,dt,previous,sprint,motion,!airborne&&!swim)
 if(p.ragdoll.active)return
 const slim=g.drivers[g.driver].build
 plantFeet(p.gait,dt,g.x,g.z,g.a,g.speed,slim?.968:1.033,p.cover,!p.height&&!p.vault&&!p.stumble&&!motion,slim)
 g.walkPhase=p.gait.step
 p.mode=motion||(p.stumble?'Stumble':p.anticipate?'Prepare':p.height?'Jump':p.land?'Land':p.cover?'Cover':p.crouching?'Crouch':g.v>5?'Sprint':g.v>.08?'Walk':'Idle')
}

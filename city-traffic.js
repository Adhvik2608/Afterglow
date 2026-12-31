import {resetAttention,watchStreet} from './pedestrian-awareness.js'
import {resetActivity,seatAtSpawn,transit,runner,noticeStunt} from './street-activities.js'
import {lightPhase,walkUntil} from './street-signals.js'
import {LIMIT,addressLot} from './districts.js'
// Parallel sidewalks share the street grid. Each signal releases a
// wave of walkers, with a separate green phase for each perpendicular crossing.
const {sin,cos,min,max,abs,round,PI}=Math
const clamp=(v,a,b)=>min(b,max(a,v))
const walkerCap=new Uint8Array([48,32,18,10])
// The 48 slots follow the occupied streets instead of being spread thinly
// across the entire region. The first ten still tell a street-level story on
// constrained devices. Distances are measured from the Broadway spawn.
const approach=[13,34,19,27,27,48,69,57,-12,42,42,77,64,86,74,-15,0,53,92,103,117,-40,-40,109]
const jackets=[0xc77338,0x274c79,0x9b3742,0xf5dda3,0x357a71,0x26293c,0xa597aa,0x76868c,
 0xe38752,0x396c92,0x895b77,0x485a45,0xd9dce8,0x2d3644,0xab7b43,0x662b4e]
const trousers=[0x263244,0x3d4e64,0x595047,0x141820,0x252732,0x936f54,0x30323b]
const complexions=[0x995d42,0x75422e,0xe3a67d,0xa76e52,0x633d30,0xc48566,0xf3bf94]
const hair=[0x20171a,0x492e23,0x14141b,0x8a5137,0xac804f,0x523733,0x343038,0x81756a]
const covers=[0x8c2e46,0x24365b,0x394853,0xe2a026,0x436755,0x3f5979,0xab6844,0x9c7691]
const waveTime=2.32
function face(p){
 return p.axis?(p.dir<0?0:PI):p.dir*PI*.5
}
function sidewalk(p){
 let lane=p.line+p.side*p.offset
 // Buildings are set back from one side of the north/south streets.
 // Curve around a stoop before reaching it, including at sprint speed.
 if(p.axis&&p.side>0){
   const ix=round(p.line/132),iz=Math.floor(p.u/132)
   if(addressLot(ix,iz)){
     let w=clamp((15-abs(p.u-iz*132-66))/7,0,1)
     w=w*w*(3-2*w)
     lane+=w*(ix*132+10.37+p.offset*.32-lane)
   }
 }
 return lane
}
function place(p,axis,road,side,u,dir){
 // Perimeter boardwalks have a rail on the water side. Keep the footpath
 // on the building side. Never create a walker in the middle of a lane.
 if(abs(road)>=LIMIT)side=-Math.sign(road)
 const node=132*round(u/132)
 if(abs(node-u)<14)u=node+(u<node?-14:14)
 p.axis=axis;p.dir=dir;p.side=side;p.line=road+side*12.92
 p.offset=p.pairOffset;p.u=clamp(u,18-LIMIT,LIMIT-18)
 const lane=sidewalk(p)
 p.x=axis?lane:p.u;p.z=axis?p.u:lane
 p.peerUntil=p.chatUntil=0;p.wait=p.social=p.cross=false
 p.speed=p.panic=p.look=p.lookTime=p.turn=p.recover=p.lag=p.pause=p.wave=0
 p.avoid=p.passing=p.talk=p.phone=p.cool=p.turnTo=p.foot=0
 resetAttention(p)
 resetActivity(p)
 p.follow=1;p.angle=face(p)
}
function placeGroup(g,i,initial){
 const p=g.crowd[i],mate=p.partner>i?g.crowd[p.partner]:null
 const x=round(g.x/132)*132,z=round(g.z/132)*132
 const ns=abs(g.x-x)<abs(g.z-z)||abs(g.x-x)===abs(g.z-z)&&abs(cos(g.a))>=.707
 let axis=ns,road=axis?x:z
 let side=(i===3||i===15||i===16||i%4===1||i===7||i===13)?-1:1
 const along=axis?g.z:g.x
 const sign=axis?cos(g.a)>0?-1:1:sin(g.a)<0?-1:1
 let ahead=initial?approach[i%24]:(i*31+g.frame*3)%28+74
 if(!initial&&i%5===0)ahead=-ahead
 let u=along+sign*ahead
 if(initial&&(i===6||i===11||i===14||i>=24)){
   // Approaching from the intersecting street, ready to use the zebra.
   axis=!axis
   road=clamp(round((along+sign*65)/132)*132,-LIMIT,LIMIT)
   const origin=ns?x:z
   u=origin+(i%2?1:-1)*(i===6?19:i===11?32:i===14?53:28+i*13%81)
   if(i>=36)road=ns?z:x
 }else if(abs(u)>LIMIT-17)u=along-sign*abs(ahead)
 if(abs(u)>LIMIT-17){
   const origin=axis?z:x
   u=origin-Math.sign(u)*min(112,max(22,abs(u-origin)))
 }
 if(abs(road)>=LIMIT)side=-Math.sign(road)
 let dir=i===2?1:i===6||i===11||i===14?u>0?-1:1:(i*13%5<2?sign:-sign)
 if(!initial)dir=u>along?-1:1
 // Resolve occupancies at placement, including the two staggered walking
 // lanes. This runs only for a recycled unit or a district change.
 const edge=round(u/132)*132,step=(u<edge?-1:1)*(abs(u-edge)<44?3.35:-3.35)
 for(let j=0;j<16;j++){
   const node=132*round(u/132)
   if(abs(u-node)<14)u=node+(u<node?-14:14)
   u=clamp(u,18-LIMIT,LIMIT-18)
   let free=true
   for(let k=0;k<(initial?i:g.walkers);k++){
    const b=g.crowd[k]
    if(b===p||b===mate||b.axis!==axis||abs(b.line-road-side*12.92)>1||abs(b.u-u)>2.85)continue
    free=false;break
   }
   if(free)break
   u+=abs(u)>LIMIT-19?-Math.sign(u)*3.35:step
 }
 place(p,axis,road,side,u,dir)
 if(mate)place(mate,axis,road,side,u-.43*dir,dir)
}
export function createCrowd(g){
 const crowd=g.crowd=[]
 for(let i=0;i<48;i++){
   const k=(i*137+29)%97
   const carry=i===2?0:i===3?1:i===5?2:k%6<3?k%6+1:0
   crowd.push({axis:true,line:0,side:1,u:0,dir:1,x:0,z:0,phase:i*2.174,
    angle:0,look:0,speed:0,cross:false,target:0,umbrella:false,wait:false,active:false,
    pace:1.12+(k%7)*.081,offset:0,lag:0,partner:-1,social:false,panic:0,
    recover:0,wave:0,pause:0,lookTime:0,gait:'Walk',pairOffset:0,turn:0,
    carry,skin:complexions[(i*11+k)%7],hair:hair[(i*5+k)%8],hat:k%6===0,
    jacket:jackets[(i*5+3)%16],pants:trousers[(i+k)%7],cover:covers[(i*3+5)%8],
    slim:k%5<2,stature:.942+(k%13)*.009,trainers:k%4?0xece6d9:0x262334,
    avoid:0,follow:1,talk:0,phone:0,cool:0,turnTo:0,foot:0,umbrellaUser:i===1||i!==2&&k%10<=5})
 }
 for(let j=3;j+1<crowd.length;j+=6){
   const lead=crowd[j],mate=crowd[j+1]
   lead.partner=j+1;mate.partner=j
   lead.pairOffset=-.57;mate.pairOffset=.57
   mate.pace=lead.pace
 }
 g.walkers=0;resetCrowd(g)
}
export function resetCrowd(g){
 g.crowdX=g.x;g.crowdZ=g.z;g.crowdSlot=0
 for(let i=0;i<48;i++)if(g.crowd[i].partner<0||g.crowd[i].partner>i)placeGroup(g,i,true)
 seatAtSpawn(g)
}
// Resolve head-on encounters by stepping to opposite sides and let a slower
// group own its lane. Refresh one quarter of the walkers each simulation tick.
function neighbour(g,p,i,buddy){
 let rate=1,offset=0,passing=0
 for(let j=0;j<g.walkers;j++){
   const other=g.crowd[j]
   if(j===i||other===buddy)continue
   if(other.axis!==p.axis){
     // Give priority to people already leaving the crossing at our corner.
     if(p.cross||!other.cross||abs(other.x-p.x)>3||abs(other.z-p.z)>3)continue
     const ahead=(p.axis?other.z-p.z:other.x-p.x)*p.dir
     if(ahead>0)rate=min(rate,clamp((ahead-.73)*.8,0,1))
     continue
   }
   if(other.line!==p.line)continue
   const ahead=(other.u-p.u)*p.dir
   if(ahead< -1||ahead>4.8)continue
   if(other.dir!==p.dir){
     passing=max(passing,clamp((4.7-ahead)*.52,0,1))
     if(ahead>0&&ahead<2.3)rate=min(rate,.81)
   }else if(ahead>0&&abs(other.offset-p.offset)<.89){
     // Match the leader's speed and reserve a small time headway, without
     // alternating between a full stop and full speed in a queue.
     const leader=other.speed/max(.85,p.pace)
     rate=min(rate,clamp(leader+(ahead-1.05-.44*other.speed)*.69,0,1))
     if(!buddy&&ahead<1.07)offset=other.offset>0?-.92:.92
     else if(other.social||other.pause||other.browse){
       offset=(other.offset>0?-1:1)*clamp((4.4-ahead)*.55,0,1)
     }
   }
 }
 p.avoid=offset;p.passing=passing;p.follow=rate
}
export function updateCrowd(g,dt){
 const n=g.walkers=min(walkerCap[clamp(g.cpuPressure|0,0,3)],g.qualityLevel===0?24:48,round(.48*(g.shared?.density??g.density)))
 const warped=(g.crowdX-g.x)**2+(g.crowdZ-g.z)**2>132*132
 g.crowdX=g.x;g.crowdZ=g.z
 if(warped){
  resetCrowd(g)
 }else if(n){
  const i=g.crowdSlot++%n,p=g.crowd[i]
  if((p.partner<0||p.partner>i)&&(g.x-p.x)**2+(g.z-p.z)**2>129**2&&
     (p.partner<0||(g.x-g.crowd[p.partner].x)**2+(g.z-g.crowd[p.partner].z)**2>115**2)){
    placeGroup(g,i,false)
  }
 }
 const s=sin(g.a),c=cos(g.a),slide=g.slide||0
 const vx=g.walking?g.character.vx:g.speed*s+slide*c
 const vz=g.walking?g.character.vz:-g.speed*c+slide*s
 const ai=g.trafficAI
 for(let i=0;i<48;i++){
   const p=g.crowd[i]
   p.active=i<n
   if(!p.active){p.lag=0;continue}
   const dx=g.aboveStreet?1000:g.x-p.x,dz=g.z-p.z,d2=dx*dx+dz*dz
   p.lag+=dt
   if(d2>90*90&&((i+g.frame)&(g.cpuPressure>1?15:7)))continue
   const elapsed=p.lag;p.lag=0
   const u=p.u
   if(abs(u)>LIMIT-17&&p.dir*u>0)p.dir*=-1
   const node=round(u/132)*132,r=(node-u)*p.dir
   const phase=lightPhase(g.shared?.time??g.time,p.axis,p.axis?p.line:node,p.axis?node:p.line)
   if(p.cross&&(u-p.target)*p.dir>12.5)p.cross=false
   const curb=!p.cross&&r<13.25&&r>10
   const offRoad=!p.cross&&abs(node-u)>21
   const risk=ai?.seeded&&i<ai.current[2]?ai.current[947+i]:0
   watchStreet(g,p,i,elapsed,dx,dz,d2,vx,vz,risk,curb&&phase<walkUntil,offRoad)
   noticeStunt(g,p,i,elapsed)
   const danger=p.panic>0||p.retreat>0,alert=danger||p.notice>0
   const buddy=p.partner>=0&&p.partner<n?g.crowd[p.partner]:null
   if(((g.frame+i)&3)===0||d2>90*90)neighbour(g,p,i,buddy)
   const nearBuddy=buddy&&abs(buddy.u-p.u)<2.5&&!buddy.panic&&buddy.dir===p.dir
   const pairId=p.partner>i?i:p.partner
   const socialTime=(g.time+pairId*2.47+13)%23
   p.social=!!nearBuddy&&offRoad&&!alert&&!buddy.cross&&socialTime<3.55
   const peerChat=g.shared&&g.time<p.peerUntil
   const chatting=(peerChat||g.walking&&g.time<p.chatUntil&&d2<49)&&offRoad&&!alert
   if(chatting)p.social=true
   const speaking=chatting||p.social&&((socialTime<1.75)===(pairId===i))
   p.talk+=((speaking?1:0)-p.talk)*min(1,elapsed*7)
   const close=g.walking&&d2<3.4*3.4
   const watching=d2<(g.walking?8:16)**2&&g.v<1.75&&!alert&&offRoad
   p.cool=max(0,p.cool-elapsed)
   if(watching&&!p.cool)p.lookTime+=elapsed
   else p.lookTime=0
   if(p.lookTime>waveTime)p.cool=14+i%7
   const greet=watching&&i%5===2&&!p.social&&p.lookTime>0&&p.lookTime<waveTime
   p.pause=greet&&p.lookTime<1.63&&!close?1:0
   p.wave=greet?sin(PI*p.lookTime/waveTime):0
   // Walk releases in the first part of green. Once committed, pedestrians
   // keep moving to the far pavement while turning traffic yields to them.
   if(curb&&abs(node)<LIMIT&&phase<walkUntil&&!danger&&!p.recover&&!p.gate&&p.follow>.18){
     p.cross=true;p.target=node
   }
   p.wait=curb&&!p.cross
   transit(g,p,i,elapsed,offRoad&&!alert&&!p.sidestep,g.rain>.35)
   p.umbrella=!p.stop&&!danger&&g.rain>.35&&p.umbrellaUser&&!p.wave
   const jogging=runner(i,p,g.time)&&offRoad&&!alert&&!watching&&!buddy
   const reading=p.carry===2&&!jogging&&!alert&&!p.umbrella&&!p.social&&!watching&&!p.cross&&
     (p.wait||(g.time+i*1.3)%12<5)
   p.phone+=((reading?1:0)-p.phone)*min(1,elapsed*6.5)
   const narrow=p.axis&&p.side>0&&abs(u-node)>48
   const stagger=(narrow||p.detour||buddy?.detour)&&buddy?(p.pairOffset<0?.73:-.73):0
   const pace=nearBuddy&&offRoad?clamp(1+((buddy.u-u)*p.dir+stagger)*(narrow?.55:.1),.74,1.32):1
   const rhythm=1+.042*sin(g.time*1.29+i*8)+.025*sin(g.time*.69+i)
   const browseTime=(g.time+i*11.1)%(19+i%9)
   p.browse=!jogging&&!p.stop&&!buddy&&offRoad&&!alert&&!watching&&!p.social&&p.follow>.71&&
     browseTime<.67+(i%4)*.26&&abs(p.u-node)>27
   const stand=p.wait||p.social||p.pause||p.browse||!danger&&p.startle>.25
   const hurry=danger?3.47+(i%6)*.161:jogging?(2.39+.11*(i%5))*rhythm:p.pace*pace*rhythm*(p.umbrella?1:g.rain>.35?1.46:1)
   const lanePace=min(p.follow,reading?.78:1,1-p.caution*.88)
   const crossing=1.69+(p.pace-1.12)*.87+(g.rain>.35?.13:0)
   let target=p.cross?(danger?3.86:crossing*max(.73,p.follow)):stand?0:hurry*(danger?max(.52,lanePace):lanePace)
   if(p.stop)target=min(target,max(0,3*(p.seat-p.u)*p.dir))
   if(p.cross&&nearBuddy&&stagger&&!danger){
     target*=clamp(1+((buddy.u-u)*p.dir+stagger)*.47,.79,1.16)
   }
   if(!p.cross&&!danger&&r>13.25&&r<16&&(phase>=walkUntil||p.recover)){
     target=min(target,Math.sqrt(5.2*(r-13.21)))
   }
   p.gait=danger?'Flee':p.wait?'Wait':p.social?'Chat':p.wave?'Wave':p.cross?'Cross':reading?'Phone':stand?'Wait':target>1.9?'Jog':'Walk'
   if(p.sit>.25)p.gait='Sit'
   // Decelerate through a U-turn instead of sliding backwards at full speed.
   const heading=face(p),alignment=cos(heading-p.angle)
   if(!p.cross&&alignment<0)target=0
   p.speed+=clamp(target-p.speed,-elapsed*(danger?7:3.9),elapsed*(danger?6.8:p.cross?3.23:2.35))
   let step=p.speed*elapsed*(p.cross?1:max(0,alignment))
   if(p.wait)step=min(step,max(0,r-12.63))
   if(p.stop)step=min(step,max(0,(p.seat-p.u)*p.dir))
   if(p.wait&&step===0)p.speed=0
   p.u+=p.dir*step
   const v=clamp((23-abs(r))/11,0,1),k=v*v*(3-2*v)
   const group=buddy?p.pairOffset*(1-.27*k):0
   // Align with the painted crosswalk between 10.9 and 14.35 m.
   // Near the player, ease a half-step away without pushing the driver.
   const away=p.sidestep||(!p.cross&&danger?.83:0)
   let shift=away-k*.48+.12*sin(p.u*.057+i)+group+p.avoid
   if(nearBuddy&&!danger&&!p.sidestep){
     // Keep a shoulder between companions, including when the group passes
     // an opposing walker or waits together at the lights.
     const divider=-k*.42
     shift=group>0?max(divider+.44,shift):min(divider-.44,shift)
   }
   if(p.passing&&!danger&&!p.sidestep){
     const side=p.dir*.64+(buddy?p.pairOffset*.64:0)-.11*k
     shift+=(side-shift)*p.passing
   }
   if(p.detour)shift=p.detour>0?max(shift,p.detour):min(shift,p.detour)
   shift=clamp(shift,p.cross?-1.75:-1.17,1.22)
   if(p.stop)shift=-1.59
   const lateral=elapsed*(danger?3.54:p.sidestep?1.72:.97)
   p.offset+=clamp((shift-p.offset)*min(1,elapsed*5.7),-lateral,lateral)
   const lane=p.stop?p.line+p.side*p.offset:sidewalk(p)
   const sideTravel=lane-(p.axis?p.x:p.z)
   p.x=p.axis?lane:p.u;p.z=p.axis?p.u:lane
   p.foot=clamp((abs(node-p.u)-10.3)*1.25,0,1)*.157
   let gaze=0
   if(p.notice)gaze=Math.atan2(p.watchX-p.x,p.z-p.watchZ)-heading
   else if(chatting)gaze=peerChat?Math.atan2(p.peerX-p.x,p.z-p.peerZ)-heading:Math.atan2(dx,-dz)-heading
   else if(p.social&&buddy)gaze=Math.atan2(buddy.x-p.x,p.z-buddy.z)-heading
   else if(watching||danger||d2<108)gaze=Math.atan2(dx,-dz)-heading
   else if(nearBuddy&&socialTime<5.7)gaze=Math.atan2(buddy.x-p.x,p.z-buddy.z)-heading
   else if(p.wait)gaze=sin(g.time*2.1+i)*.86
   else if(p.browse)gaze=(p.axis?-1:1)*p.dir*p.side*1.37
   else gaze=.17*sin(g.time*.85+i*8)
   gaze=Math.atan2(sin(gaze),cos(gaze))
   const bank=clamp(sideTravel/max(.01,step+elapsed*.8),-.65,.65)*p.dir*(p.axis?-1:1)
   const focus=(p.social||p.pause||p.browse) ? .78 : p.notice&&!danger&&!p.cross ? .35 : 0
   p.turn+=(bank+gaze*focus-p.turn)*min(1,elapsed*5.2)
   const yaw=p.stop&&abs(p.seat-p.u)<.2?Math.atan2(p.stop.dx,-p.stop.dz)-p.angle:heading+p.turn-p.angle
   p.angle+=clamp(Math.atan2(sin(yaw),cos(yaw)),-elapsed*8.1,elapsed*8.1)
   p.look+=(-clamp(gaze-p.turn,-.8,.8)-p.look)*min(1,elapsed*6.8)
   p.phase+=elapsed*min(11,p.speed*3.1)
 }
}
export {trafficSpeed} from './street-driver.js'

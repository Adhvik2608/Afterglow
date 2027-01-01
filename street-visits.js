import {visitAt,visitSlots,streetSlots} from './visits.js'
import {gaitState} from './gait.js'
import {heightAt} from './terrain.js'
const {sin,cos,PI,min,max,abs,round,hypot,atan2}=Math
const clamp=(v,a,b)=>max(a,min(b,v))
const ease=t=>t<=0?0:t>=1?1:t*t*(3-2*t)
const maxDoors=6
export const streetCapacity=48+visitSlots*maxDoors

// A front door's local coordinates are along the pavement and into the
// building. Restrict each excursion to its own side of the intersection.
function excursion(place,places,p,surfaces){
 const a=place.a??PI/2,c=cos(a),s=sin(a)
 const x=place.x,z=place.z,alongX=abs(c)>abs(s)
 const u=alongX?x:z,sign=p.side*(alongX?c:s)
 const node=132*round(u/132)
 const next=node+(sign*(node-u)>0?0:132*Math.sign(sign))
 const limit=max(1.15,min(18,abs(next-u)-10.38))
 let distance=min(limit,(p.slot===2?12.1:15.7)+(p.actorId%7)*.24)
 // Pause by a window of the next storefront on this stretch of sidewalk.
 // Never connect to a shop across the carriageway or around a blind corner.
 let best=25
 for(let i=0;i<places.length;i++){
   const v=places[i]
   if(v===place||v.outdoor||!streetSlots(v)||cos((v.a??PI/2)-a)<.98)continue
   const dx=v.x-x,dz=v.z-z,d=(dx*c+dz*s)*p.side
   if(d<6||d>best||abs(dx*s-dz*c)>1.5||abs((v.floor??0)-(place.floor??0))>.45)continue
   best=d
   distance=min(limit,d-(p.slot===2?3.35:2.21))
 }
 const lane=p.lane
 let floor=place.floor??heightAt(x,z)
 p.heights.fill(floor)
 if(!surfaces)return distance
 // Trace the route once per occupied doorway, stopping short of a wall,
 // drop, or shoreline. Reuse the sampled floor for all subsequent frames.
 for(let k=1;k<=Math.ceil(distance);k++){
   const u=x+lane*s+c*p.side*(k-1),v=z-lane*c+s*p.side*(k-1)
   const dx=c*p.side,dz=s*p.side
   const hit=surfaces.probe(u,v,floor,dx*1.32,dz*1.32,.36)
   if(hit.wall>floor+.14)return max(.54,k-1)
   const next=surfaces.probe(u+dx,v+dz,floor,0,0,.36)
   if(next.water||abs(next.floor-floor)>.36||next.above<floor+1.62)return max(.54,k-1)
   p.heights[k]=floor=next.floor
 }
 return distance
}
function newTrip(){
 return {visitGait:gaitState(),heights:new Float32Array(20),placeId:null,phone:0,look:0,talk:0,wave:0,umbrella:false}
}
// An open garden has no interior cut. Turn from the sidewalk through the
// two gateposts, follow the paved path and look around before returning.
function gardenStroll(place,clock,p){
 const phase=(clock+place.id%32)%32,returning=phase>=16
 const t=phase%16,u=clamp(t/13,0,1)
 const d=15.6*ease(returning?1-u:u)-4.5
 const bend=Math.sqrt(d*d+.36),v=.5*(1+d/bend)
 const ahead=.5*(d+bend)-1.16,across=.5*(bend-d)-.33
 const angle=place.a??PI/2,s=sin(angle),c=cos(angle)
 p.x=place.x+ahead*s+across*c;p.z=place.z-ahead*c+across*s
 p.floor=place.floor??.154
 p.angle=angle+atan2(v-1,v)+(returning?PI:0)+PI*ease((t-13.5)/2)
 p.speed=15.6*6*u*(1-u)*hypot(v,1-v)/13
 p.phase=d*4.3;p.look=.21*sin(clock*.82)
 p.stage='stroll';p.inside=p.queue=false
 p.phone=p.wave=p.talk=p.door=p.carry=0
 p.intoX=c;p.intoZ=s;p.forward=0
 if(p.placeId!==place.id){p.placeId=place.id;p.visitGait.initialized=false}
 return p
}
// Walk, briefly queue at the side of the doorway, then turn in a shallow
// arc. A departing shopper takes the reverse path and looks at a window.
export function streetPose(place,places,clock,slot,p=newTrip(),surfaces){
 if(slot>=streetSlots(place))return null
 visitAt(place,clock,slot,p)
 if(place.outdoor)return gardenStroll(place,clock,p)
 if(p.inside)return null
 if(p.placeId!==place.id){
   p.lane=slot===2?.095:.196
   p.placeId=place.id;p.distance=excursion(place,places,p,surfaces)
   p.visitGait.initialized=false
 }
 const a=place.a??PI/2,c=cos(a),s=sin(a),depth=place.depth??1.35
 const u=p.progress,side=p.side,reach=min(.98,p.distance*.75)
 const arc=p.stage==='enter'||p.stage==='leave'
 const waiting=p.stage==='away',coming=p.stage==='arrive'||p.stage==='enter'
 const lane=p.lane
 let along,forward,angle,speed
 p.queue=false
 if(arc){
   const t=coming?u:1-u
   along=reach*(1-t)**2
   forward=lane+(depth-lane)*t*t
   angle=atan2(-side*reach*(1-t),(depth-lane)*t)+(coming?0:PI)
   speed=2*hypot(reach*(1-t),(depth-lane)*t)/1.85
 }else if(waiting){
   along=p.distance;forward=lane
   angle=side*PI*.5*(1-ease(u*4)-ease(u*4-3))
   speed=0
 }else{
   const length=p.distance-reach
   const queue=coming&&slot===1?.19:0
   const t=clamp((coming?1-u:u)-queue,0,1-queue)/(1-queue)
   // Trapezoidal pacing softens the first and last stride.
   const ramp=.093
   const travel=(t<ramp?t*t/(2*ramp):t>1-ramp?1-ramp-(1-t)**2/(2*ramp):t-ramp*.5)/(1-ramp)
   p.queue=coming&&u>=1-queue
   along=reach+length*travel
   forward=lane+.075*sin(PI*travel)*sin(along*1.16+p.actorId)
   angle=side*(coming?-PI/2:PI/2)
   speed=length/(10.8*(1-queue)*(1-ramp))*min(1,t/ramp,(1-t)/ramp)
 }
 p.angle=a+angle;p.speed=speed
 p.x=place.x+side*along*c+forward*s
 p.z=place.z+side*along*s-forward*c
 const k=along|0
 p.floor=p.heights[k]+(p.heights[k+1]-p.heights[k])*(along-k)
 p.phase=(coming?-1:1)*(along-forward)*4.35
 p.look=(waiting?.31:.09)*sin(clock*.96+p.actorId)+side*(p.queue?.48:0)
 p.phone=p.carry===2&&waiting?ease(u*6)*ease((1-u)*6):0
 p.wave=p.carry!==2&&waiting&&slot===0?ease(1-abs(u-.52)*7):0
 p.talk=waiting&&slot===0?.38*ease(1-abs(u-.57)*6):0
 p.door=arc?coming?u:1-u:0
 p.intoX=s;p.intoZ=-c;p.forward=forward
 return p
}
const sets=new WeakMap()
function makeSet(){
 return {
   crowd:new Array(streetCapacity),walkers:0,cpuPressure:0,
   doors:new Array(maxDoors),dist:new Float64Array(maxDoors),
   bystanders:Array.from({length:48},()=>({})),
   guests:Array.from({length:maxDoors},()=>({id:null,actors:Array.from({length:visitSlots},newTrip)}))
 }
}
function pickDoors(pool,g,places){
 const cap=g.cpuPressure>=2?2:g.qualityLevel===0?3:maxDoors
 let n=0
 for(let i=0;i<places.length;i++){
   const a=places[i]
   if(!a||!streetSlots(a))continue
   const d=(g.x-a.x)**2+(g.z-a.z)**2
   if(d>55**2||n===cap&&d>=pool.dist[n-1])continue
   let pos=min(n,cap-1)
   while(pos>0&&pool.dist[pos-1]>d){
     pool.dist[pos]=pool.dist[pos-1];pool.doors[pos]=pool.doors[pos-1]
     pos--
   }
   pool.doors[pos]=a;pool.dist[pos]=d;n=min(cap,n+1)
 }
 return n
}
function guestGroup(pool,place,n){
 let free
 for(let i=0;i<maxDoors;i++){
   const group=pool.guests[i]
   if(group.id===place.id)return group.actors
   let used=false
   for(let j=0;j<n;j++)if(group.id===pool.doors[j].id){used=true;break}
   if(!used)free=group
 }
 free.id=place.id
 return free.actors
}
// Render-only offsets leave pathfinding, the AI worker and player controls
// untouched. A passerby keeps to the outside of the entrance apron.
function clearThreshold(p,index,pool,n){
 for(let i=0;i<n;i++){
   const place=pool.doors[i],dx=p.x-place.x,dz=p.z-place.z
   if(abs(dx)>8||abs(dz)>8)continue
   const a=place.a??PI/2,s=sin(a),c=cos(a),forward=dx*s-dz*c,along=dx*c+dz*s
   if(forward<-.27||forward>4||abs(along)>7.1)continue
   const apron=ease((7.1-abs(along))/1.35)
   const shift=-max(0,forward+.21)*apron
   const wait=p.speed<.3?max(0,1.13-abs(along))*(along<0?-1:1):0
   const next=Object.assign(pool.bystanders[index],p)
   next.x+=s*shift+c*wait;next.z+=-c*shift+s*wait
   const b=p.contactBody
   if(b&&b.x===p.x&&b.z===p.z){next.x=b.x;next.z=b.z}
   return next
 }
 return p
}
function sidestep(p,x,z,radius){
 const dx=x-p.x,dz=z-p.z
 if(abs(dx)>radius||abs(dz)>radius||p.door>.68)return
 const t=ease(1-hypot(dx,dz)/radius)*ease(1-p.door/.68)
 // Step nearer the window to pass others; the curb stays on the other side.
 const delta=min(.58,max(0,.68-p.forward))*t
 p.x+=p.intoX*delta;p.z+=p.intoZ*delta;p.forward+=delta
}
export function streetRoster(g,physics=false){
 const places=g.cityPlaces
 if(!places?.length||(g.shared?.density??g.density)===0||!Number.isFinite(g.cityTime))return g
 let pool=sets.get(g)
 if(!pool){pool=makeSet();sets.set(g,pool)}
 const n=pickDoors(pool,g,places)
 pool.cpuPressure=g.cpuPressure
 pool.walkers=g.walkers||0
 for(let i=0;i<g.walkers;i++)pool.crowd[i]=clearThreshold(g.crowd[i],i,pool,n)
 for(let j=0;j<n;j++){
   const place=pool.doors[j],group=guestGroup(pool,place,n)
   const slots=streetSlots(place)
   for(let slot=0;slot<slots;slot++){
     const p=streetPose(place,places,g.shared?.time??g.cityTime,slot,group[slot],g.surfaces)
     if(!p)continue
     // Include customers on their way in and out in the street response.
     // Keep their door timetable synchronized with the indoor queue.
     const e=g.incident,age=e?g.time-e.time:10
     p.startle=p.brace=0
     if(e&&age>=0&&age<3.5){
       const dx=e.x-p.x,dz=e.z-p.z,r=hypot(dx,dz)
       const t=age-.08-.012*r-.04*slot
       const strength=ease(1-r/28)*ease(e.deltaV/14)*ease(t*8)
       p.startle=strength*ease(1-t)
       p.brace=strength*ease(1-t*.62)
       const delta=atan2(dx,-dz)-p.angle
       p.look-=clamp(atan2(sin(delta),cos(delta)),-.9,.9)*strength*ease(1-t*.34)
       p.wave*=1-strength;p.phone*=1-strength
     }
     sidestep(p,g.x,g.z,g.walking?1.36:2.45)
     if(g.walking&&g.park)sidestep(p,g.park.x,g.park.z,2.1)
     if(g.shared)for(const b of g.shared.obstacles)sidestep(p,b.x,b.z,b.walker?1.36:2.45)
     for(let i=0;i<pool.walkers;i++){
        const v=pool.crowd[i]
        sidestep(p,v.x,v.z,1.19)
     }
     // The door choreographer computes a fresh pose at draw time. Preserve
     // the corrected capsule centre for this tick, including step-aside hits.
     const b=p.contactBody
     if(!physics&&b&&b.time===g.time&&b.id===p.actorId){p.x=b.x;p.z=b.z}
     pool.crowd[pool.walkers++]=p
   }
 }
 return pool
}

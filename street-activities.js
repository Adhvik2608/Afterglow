// Share the actual transit shelter transforms with the streetscape. The
// nine nearby blocks only need scanning once per player block change.
import {streetPlan} from './street-scene.js'
const {min,max,abs,atan2,floor}=Math
function stops(g){
 const i=floor(g.x/132),j=floor(g.z/132)
 const q=g.transit??={i:NaN,j:NaN,list:[]}
 if(i===q.i&&j===q.j)return q.list
 q.i=i;q.j=j;q.list.length=0
 for(let u=i-1;u<=i+1;u++)for(let v=j-1;v<=j+1;v++)
   for(const item of streetPlan(u,v))if(item.name==='bus')q.list.push(item)
 q.list.sort((a,b)=>(a.x-g.x)**2+(a.z-g.z)**2-(b.x-g.x)**2-(b.z-g.z)**2)
 return q.list
}
export function resetActivity(p){
 p.stop=null;p.sit=p.rest=p.restAfter=p.shelter=0
}
function seat(p,stop,i){
 p.stop=stop;p.seat=(p.axis?stop.z:stop.x)+(i%2?1.08:-1.08)
 p.rest=7.5+i%7
}
export function seatAtSpawn(g){
 if(!g.roam||g.x>6600)return
 const bus=stops(g)[0]
 if(!bus||(bus.x-g.x)**2+(bus.z-g.z)**2>74**2)return
 const p=g.crowd[8]
 p.axis=!!bus.dx;p.side=bus.dx||bus.dz
 p.line=(p.axis?bus.x:bus.z)+1.905*p.side
 seat(p,bus,8)
 p.sit=1;p.offset=-1.59;p.u=p.seat
 p.x=p.axis?p.line+p.side*p.offset:p.u;p.z=p.axis?p.u:p.line+p.side*p.offset
 p.angle=atan2(bus.dx,-bus.dz);p.pause=1;p.gait='Sit'
}
// A walker approaches the free end of a bench, faces away from the back
// rest and bends at the knees. A warning cuts a break short.
export function transit(g,p,i,dt,safe,rain){
 if(!g.roam)return
 p.restAfter=max(0,p.restAfter-dt)
 if(!safe){
   p.rest=0;p.stop=null;p.shelter=0;p.sit=max(0,p.sit-5*dt)
   p.restAfter=max(p.restAfter,2)
   return
 }
 if(!p.stop&&!p.restAfter&&!p.sit&&p.partner<0&&i>=5&&(rain||i%4===0)){
   for(const b of stops(g)){
     if(!!b.dx!==p.axis||(b.dx||b.dz)!==p.side)continue
     const along=(p.axis?b.z:b.x)+(i%2?1.08:-1.08)
     if(abs((p.axis?b.x:b.z)-p.line)>2.2||(along-p.u)*p.dir<0||abs(along-p.u)>4.4)continue
     let free=true
     for(let k=0;k<g.walkers;k++){
       const q=g.crowd[k]
       if(q!==p&&q.stop&&q.line===p.line&&abs(q.seat-along)<1.6){free=false;break}
     }
     if(free){seat(p,b,i);break}
   }
 }
 if(p.stop){
   const ready=abs(p.u-p.seat)<.15&&p.offset< -1.39
   if(ready){
     p.rest=max(0,p.rest-dt)
     if(rain)p.shelter=min(1,p.shelter+dt)
   }
   p.sit=min(1,max(0,p.sit+dt*(ready&&p.rest>0?1.66:-2.1)))
   if(!p.rest&&!p.sit){p.stop=null;p.shelter=0;p.restAfter=34}
 }else if(p.sit)p.sit=max(0,p.sit-2*dt)
}
export function noticeStunt(g,p,i){
 const miss=g.nearMiss&&(!g.jumpWitness||g.nearMiss.time>g.jumpWitness.time)
 const e=miss?g.nearMiss:g.jumpWitness
 if(!e||p.panic||g.time-e.time>1.1||g.time-e.time<.06+i%6*.042)return
 const x=miss?e.x:g.x,z=miss?e.z:g.z
 if((x-p.x)**2+(z-p.z)**2>(miss?20:37)**2)return
 p.notice=max(p.notice,.84);p.watchX=x;p.watchZ=z
 if(!p.cross)p.startle=max(p.startle,miss?.37:.29)
}
export function runner(i,p,time){
 return p.partner<0&&i%6===0&&i!==0&&!p.stop&&!p.umbrella&&
   ((time+i*3.83)%47)<29
}

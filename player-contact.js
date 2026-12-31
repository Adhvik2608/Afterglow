import {vehicleImpact} from './impacts.js'
import roster from './vehicles.json' with {type:'json'}
// Collide against a proxy, never against interpolation history. Each
// participant keeps its own predicted half of the equal/opposite impulse.
export function convoyContact(g,now){
 const pool=g.meet?.peers
 if(!pool||g.walking||g.room||g.garage)return
 for(let i=0;i<pool.list.length;i++){
   const p=pool.list[i]
   if(p.touching&&((g.x-p.x)**2+(g.z-p.z)**2>5.2**2||!p.show||p.motion?.cut))p.touching=false
   if(!p.show||p.motion?.cut||!p.session||now-p.seen>440||i===g.shared.self||
     Math.abs(g.vehicleY-p.vehicleY)>1.4||(p.x-g.x)**2+(p.z-g.z)**2>21)continue
   const c=p.proxy??={}
   c.seatIndex=i;c.x=p.x;c.z=p.z;c.a=p.a;c.v=p.v;c.vehicle=roster[p.id];c.parked=p.walk
   c.slide=p.netSlide||0;c.yawRate=p.netYaw||0;c.cooling=p.touching||now-p.lastContact<(p.fast?560:1050)
   const dv=vehicleImpact(g,c)
   if(dv>1.1){
     p.touching=true;p.lastContact=now;p.estimate={at:now,vx:c.ownX,vz:c.ownZ,yaw:c.ownYaw}
     p.correction=null
   }
 }
}

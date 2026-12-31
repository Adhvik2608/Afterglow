// Offset the entire shoulder ray, then shorten the boom before the closest
// obstruction. Retraction for a wall is immediate, release is damped.
import {castSolids} from './solid-contact.js'
const {sin,cos,atan2,exp,hypot,max,min,ceil}=Math
const lengths=[5.5,2.54,8.6,0],lenses=[53,60,64,74]
export function footCamera(cam,g,cx,cz,baseY,dt,aspect,settings={}){
 const p=g.character,view=p.pov||0
 const yaw=p.yaw??g.a,pitch=p.pitch??.19
 const follow=g.stable?1:1-exp(-23*dt)
 const diff=yaw-(p.viewYaw??yaw)
 const theta=p.viewYaw=(p.viewYaw??yaw)+atan2(sin(diff),cos(diff))*follow
 const phi=p.viewPitch=(p.viewPitch??pitch)+(pitch-(p.viewPitch??pitch))*follow
 const ease=1-exp(-12*dt)
 const lerp=(a,b)=>a===undefined||Math.abs(a-b)<.001?b:a+(b-a)*ease
 const arm=p.boom=lerp(p.boom,lengths[view])
 const side=p.shoulder=lerp(p.shoulder,view===1?.55:0)
 const first=p.first=lerp(p.first,view===3?1:0)
 const recovery=p.ragdoll?.weight||0
 const eye=baseY-.38*recovery+(p.mode==='Swim'?.61:1.86-.24*first-.39*side)+(.55+.45*first)*p.height-.24*p.crouch
 const tx=-sin(theta)*cos(phi),tz=cos(theta)*cos(phi),ty=sin(phi)
 const dx=arm*tx+side*cos(theta),dz=arm*tz+side*sin(theta),dy=arm*ty
 const len=hypot(dx,dy,dz),steps=ceil(len/.22)
 let reach=len
 for(let i=0;i<steps;i++){
   const k=i/steps,x=cx+k*dx,z=cz+k*dz,y=eye+k*dy
   const hit=g.surfaces.probe(x,z,y-.13,dx/steps,dz/steps,.26,.26)
   if(hit.wall>y-.12||hit.floor>y-.1||hit.above<y+.12){
     reach=max(0,len*k-.16);break
   }
 }
 const cache=g.surfaces.roadside?.(cx,cz),block=p.viewBlock??={}
 if(cache&&castSolids(block,cache,cx,cz,eye,dx,dz,dy,.155,.135,-.135))reach=min(reach,max(0,block.t*len-.04))
 const prev=p.arm??reach
 p.arm=min(reach,prev+(reach-prev)*ease)
 const k=len>0?p.arm/len:0
 cam.position.set(cx+k*dx,eye+k*dy,cz+k*dz)
 cam.lookAt(cam.position.x-tx,cam.position.y-ty,cam.position.z-tz)
 p.lens=lerp(p.lens,settings['fov'+view]||lenses[view])
 cam.fov=p.lens+max(0,1.42-aspect)*22
 cam.updateProjectionMatrix()
}
export function plus(c,w,h){
 c.save();c.translate(w*.5,h*.5)
 c.beginPath();c.moveTo(0,-6);c.lineTo(0,6);c.moveTo(-6,0);c.lineTo(6,0)
 c.strokeStyle='#08101dc9';c.lineWidth=3.5;c.stroke()
 c.strokeStyle='#fff';c.lineWidth=1.6;c.stroke();c.restore()
}

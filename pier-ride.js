// Keep the camera on one of the existing, gravity-levelled cabin transforms.
import {CABINS} from './landmarks.js'
const {sin,cos,PI,round,floor,min,max}=Math,pitch=2*PI/CABINS
export const wheelSpeed=.113
export function boardWheel(p,time){
 const phase=round((-PI/2-time*wheelSpeed)/pitch)*pitch
 return {x:floor(p.x/132)*132+66,z:floor((p.z-1)/132)*132+48.5,phase,yaw:0,pitch:0,view:0,start:time}
}
export function turnHead(r,x,y){
 r.yaw+=x*.004;r.pitch=min(.7,max(-.72,r.pitch-y*.004))
}
export function wheelView(c,g,aspect){
 const r=g.wheelTrip,a=r.phase+g.time*wheelSpeed
 const x=r.x+24.9*cos(a),y=31+24.9*sin(a)-1.1,z=r.z
 c.fov=r.view===1?72:60;c.aspect=aspect;c.updateProjectionMatrix()
 if(r.view===1){
   c.position.set(x,y,z+1.78)
   c.lookAt(x+sin(r.yaw),y+r.pitch-.24,z+1.78+cos(r.yaw))
 }else{
   const d=r.view===2?66:13.4,t=r.yaw+(r.view===2?.47:.31)
   c.position.set(x+d*sin(t),max(4,y+2.5+d*r.pitch),z+d*cos(t))
   c.lookAt(r.view===2?r.x:x,r.view===2?30:y,r.z)
 }
}
export function wheelPlan(c,g,w,h){
 const r=g.wheelTrip,a=r.phase+g.time*wheelSpeed
 const grad=c.createLinearGradient(0,0,0,h)
 grad.addColorStop(0,'#081127');grad.addColorStop(.66,'#813757');grad.addColorStop(1,'#0d6276')
 c.save();c.fillStyle=grad;c.fillRect(0,0,w,h)
 c.fillStyle='#172039'
 for(let i=0;i<w;i+=23)c.fillRect(i,h*(.59+.12*sin(i*7)),22,h*.36)
 c.fillStyle='#0b253d';c.fillRect(0,h*.8,w,h*.2)
 c.translate(w*.5,h*.5);const s=min(w,h)*.013
 c.scale(s,s);c.strokeStyle='#ffb673';c.lineWidth=.35
 for(const radius of [5,22,24.9]){c.beginPath();c.arc(0,0,radius,0,PI*2);c.stroke()}
 for(let i=0;i<CABINS;i++){
   const t=a+i*pitch,x=cos(t)*24.9,y=-sin(t)*24.9
   c.beginPath();c.moveTo(0,0);c.lineTo(x,y);c.stroke()
   c.fillStyle=i?'#55cbd3':'#fff9be';c.fillRect(x-1.6,y,3.2,2.6)
   if(!i){c.beginPath();c.arc(x,y+1.3,3.4,0,7);c.stroke()}
 }
 c.restore()
}

import {Vector3} from 'three'
import {projectMarker} from './city-projection.js'
import {heightAt} from './terrain.js'
const v=new Vector3()
export function locateNames(g,camera,flat){
 const pool=g.meet?.peers
 if(!pool||!g.shared)return
 for(let i=0;i<pool.list.length;i++){
   const p=pool.list[i]
   p.label=false
   if(!pool.rendered[i]||!p.show||p.flags&8)continue
   const x=p.walk?p.wx:p.x,z=p.walk?p.wz:p.z
   const d=Math.hypot(x-g.x,z-g.z)
   if(d>105)continue
   if(!flat){
     projectMarker(x,z,v)
     v.y=p.walk?(p.floorY??heightAt(x,z))+p.wy+2.34:(p.vehicleY??heightAt(x,z))+(p.id===24?2.95:p.id===25?2.27:2.03)
     v.project(camera)
     if(v.z>=1||v.z< -1)continue
     p.lx=.5+.5*v.x;p.ly=.5-.5*v.y
   }else{
     const {b,s,rotation,W,H}=flat
     const u=x-b.x,w=z-b.z
     p.lx=.5+(u*Math.cos(rotation)-w*Math.sin(rotation))*s/W
     p.ly=.5+((w*Math.cos(rotation)+u*Math.sin(rotation)-(p.walk?1.3:2.6))*s-6)/H
   }
   p.label=p.lx>.03&&p.lx<.97&&p.ly>.04&&p.ly<.99;p.labelDist=d
 }
}
const visible=[]
export function drawNames(c,g,W,H){
 const pool=g.meet.peers
 visible.length=0
 for(let i=0;i<pool.list.length;i++){
   const p=pool.list[i]
   if(p.label&&p.show&&pool.rendered[i]){p.slot=i;visible.push(p)}
 }
 if(!visible.length)return
 visible.sort((a,b)=>a.labelDist-b.labelDist)
 c.save();c.textAlign='left';c.textBaseline='middle'
 const ct=Math.min(W<700?6:12,visible.length)
 for(let i=0;i<ct;i++){
   const p=visible[i],size=W<700?11:p.labelDist<30?14:12
   const who=p.name||'Driver',seat=String(p.slot+1).padStart(2,'0')
   c.font='700 '+size+'px Barlow,sans-serif'
   const w=Math.ceil(Math.min(127,c.measureText(who).width))+47
   const x=Math.round(Math.max(4,Math.min(W-w-4,W*p.lx-w*.5)))
   let y=Math.round(H*p.ly)-27
   for(let j=0;j<i;j++){
     const q=visible[j]
     if(x<q.tx+q.tw+3&&q.tx<x+w+3&&Math.abs(y-q.ty)<26)y=q.ty-27
   }
   p.tx=x;p.ty=y;p.tw=w
   if(y<5)continue
   c.globalAlpha=Math.max(.5,1-p.labelDist*.0045)
   const accent=p.walk?'#ffbb69':'#74f4ec'
   c.fillStyle='#06101eee';c.beginPath();c.roundRect(x,y,w,23,6);c.fill()
   c.fillStyle=accent;c.beginPath();c.roundRect(x+3,y+3,24,17,4);c.fill()
   c.fillStyle='#071523';c.fillText(seat,x+7,y+12,17)
   c.fillStyle='#fff';c.fillText(who,x+34,y+12,127)
   c.fillStyle=accent;c.beginPath();c.moveTo(x+w/2-4,y+24);c.lineTo(x+w/2+4,y+24);c.lineTo(x+w/2,y+28);c.fill()
 }
 c.restore()
}

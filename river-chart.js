// The full atlas, its river inset, and the driving radar use the same banks,
// lot footprints, junctions and centreline samples as the playable world.
import {bankX,inRiver,riverLand,riverRoads,riverStops,riverTowers,riverJunctions} from './river-plan.js'
import {riverPath} from './river-route.js'
const {abs,max,min,hypot,PI}=Math
const clamp=(n,l,h)=>max(l,min(h,n))
const scale=.265,edge=987,cx=13656
const centerX=p=>clamp(p.x,8350,18860)
const center=mark=>clamp(mark.z,-4380,4380)
const water='#095775',ink='#091d30',aqua='#77faec',gold='#ffb069'
export function nearestStop(x,z){
 let closest=riverStops[0],best=Infinity
 for(const p of riverStops){
   const d=(x-p.x)**2+(z-p.z)**2
   if(d<best){closest=p;best=d}
 }
 return closest
}
export function riverClick(x,y,mark){
 if(x>=edge)return nearestStop(cx+(x-1072)/.0105,(y-580)/.077)
 return nearestStop(centerX(mark)+(x-edge*.5)/scale,center(mark)+(y-580)/scale)
}
export function riverRoute(g,to){
 return (to?.river||inRiver(g.x,g.z)||to&&inRiver(to.x,to.z))&&to?riverPath(g,to):null
}
function text(c,s,x,y,size,col,width=800){
 c.font='700 '+size+'px "Barlow Condensed",sans-serif'
 c.textAlign='center';c.textBaseline='middle';c.fillStyle=col;c.fillText(s,x,y,width)
}
function dot(c,x,y,r,col){
 c.beginPath();c.arc(x,y,r,0,PI*2);c.fillStyle=col;c.fill()
}
function stroke(c,col,w){
 c.strokeStyle=col;c.lineWidth=w;c.stroke()
}
function bank(c,side,z0,z1,step,inset=0){
 for(let z=z0;z<z1;z+=step)c.lineTo(bankX(z,side)+side*inset,z)
 c.lineTo(bankX(z1,side)+side*inset,z1)
}
function banks(c,z0,z1,step,pad){
 bank(c,-1,z0,z1,step,pad)
 for(let z=z1;z>z0;z-=step)c.lineTo(bankX(z,1)+pad,z)
 c.closePath()
}
let contour
function relief(c,z0,z1,scale){
 // Sample actual elevations once. Retain the line segments, not a texture.
 if(!contour){
   contour=[]
   const heights=(x,z)=>riverLand(x,z,0)
   const step=70
   for(let z=-6510;z<6545;z+=step){
     let a=heights(6720,z),b=heights(6720,z+step)
     for(let x=6720;x<20690;x+=step){
       const d=heights(x+step,z),e=heights(x+step,z+step)
       const high=max(a,b,d,e)
       for(let h=3*Math.ceil(min(a,b,d,e)/3);h<=high;h+=3){
         let u,v
         function add(x1,z1,x2,z2,l,r){
           if((l<h)===(r<h))return
           const t=(h-l)/(r-l),px=x1+t*(x2-x1),pz=z1+t*(z2-z1)
           if(u===undefined){u=px;v=pz}
           else{contour.push(u,v,px,pz);u=undefined}
         }
         add(x,z,x+step,z,a,d);add(x+step,z,x+step,z+step,d,e)
         add(x+step,z+step,x,z+step,e,b);add(x,z+step,x,z,b,a)
       }
       a=d;b=e
     }
   }
 }
 c.beginPath()
 for(let k=0;k<contour.length;k+=4){
   const z=contour[k+1]
   if(z<z0-75||z>z1+75)continue
   c.moveTo(contour[k],z);c.lineTo(contour[k+2],contour[k+3])
 }
 stroke(c,'#85ae8b48',1.6/scale)
}
let chunks
function streets(c,x,z,r,scale,mode){
 if(!chunks){
   chunks=[]
   for(const road of riverRoads()){
     const pts=road.points
     for(let i=0;i<pts.length-1;i+=24){
       const last=min(pts.length-1,i+24)
       chunks.push({road,first:i,last,p:pts[(i+last)>>1]})
     }
   }
 }
 for(let main=0;main<=1;main++){
   c.beginPath()
   for(const part of chunks){
     if(abs(part.p.z-z)>r+142||abs(part.p.x-x)>r+142)continue
     const road=part.road
     if(+(road.width>=18)!==main)continue
     const p=road.points
     c.moveTo(p[part.first].x,p[part.first].z)
     for(let k=part.first+1;k<=part.last;k++)c.lineTo(p[k].x,p[k].z)
   }
   const width=max(main?19:15,(mode===0?main?4:3:mode===1?main?2.7:1.6:main?8:5)/scale)
   stroke(c,'#071929',width+max(2,mode===2?4:1.6)/scale)
   stroke(c,main?'#fbd19e':mode===0?'#a5bad1':'#a6c4c8',width)
   if(mode===2&&main){c.setLineDash([22,19]);stroke(c,'#a67853',1.3/scale);c.setLineDash([])}
 }
 if(mode===2)for(const j of riverJunctions())dot(c,j.x,j.z,12,'#fff4d7')
}
// mode 0 radar, 1 overview, 2 street atlas. Context units are metres.
export function riverLayer(c,x,z,r,scale,mode){
 const z0=max(-6550,z-r-20),z1=min(6550,z+r+20)
 if(z1<=z0||x+r<6611||x-r>20700)return
 c.save()
 c.beginPath();c.rect(6611.5,z0,14088.5,z1-z0);c.clip()
 c.fillStyle='#223d42';c.fillRect(6611.5,z0,14088.5,z1-z0)
 if(mode){
   const g=c.createLinearGradient(6612,0,20700,0)
   g.addColorStop(0,'#263845');g.addColorStop(.5,'#1b3c49')
   g.addColorStop(.86,'#27544d');g.addColorStop(1,'#385f4f')
   c.fillStyle=g;c.fillRect(6611.5,z0,14088.5,z1-z0)
   relief(c,z0,z1,scale)
 }
 const step=mode===1?38:13
 c.beginPath();banks(c,z0,z1,step,54)
 c.fillStyle='#287065';c.fill()
 c.beginPath();banks(c,z0,z1,step,0)
 c.fillStyle=water;c.fill()
 stroke(c,'#65ddd899',(mode===2?3:1.3)/scale)
 if(mode===2){
   for(const side of [-1,1]){
     c.beginPath();bank(c,side,z0,z1,step,-29);stroke(c,'#70d9f05c',1.6/scale)
   }
   for(const p of riverTowers(x,z,r*1.45)){
     if(abs(p.z-z)>r+30)continue
     c.save();c.translate(p.x,p.z);c.rotate(-p.a)
     c.fillStyle=p.h>75?'#7d9ba6':'#526f7c';c.fillRect(-p.w*.5,-p.d*.5,p.w,p.d)
     c.restore()
   }
 }
 c.lineJoin=c.lineCap='round'
 streets(c,x,z,r,scale,mode)
 c.restore()
}
export function routeLine(c,path,scale,detail=false,viewer,range){
 if(!path)return
 c.beginPath()
 for(const p of path.points){
   c.lineTo(p.x,p.z)
   if(viewer&&max(abs(viewer.x-p.x),abs(viewer.z-p.z))>range*1.45)break
 }
 c.lineCap=c.lineJoin='round'
 stroke(c,'#052738',(detail?11:5)/scale);stroke(c,aqua,(detail?6:2.8)/scale)
}
function inset(c,mark){
 const z=center(mark),x=1072
 c.fillStyle='#0a1a29';c.fillRect(edge,0,1160-edge,1160)
 c.strokeStyle='#65899a70';c.lineWidth=2;c.strokeRect(edge,0,1160-edge,1160)
 text(c,'FULL REACH',x,42,24,'#9ebccc')
 c.save();c.translate(x,580);c.scale(.0105,.077);c.translate(-cx,0)
 c.beginPath();banks(c,-6540,6540,40,7);c.fillStyle='#3593ad';c.fill()
 for(const road of riverRoads()){
   c.beginPath()
   for(let i=0;i<road.points.length;i+=6)c.lineTo(road.points[i].x,road.points[i].z)
   stroke(c,'#546979',28)
 }
 c.restore()
 c.fillStyle='#a5f4fa16';c.strokeStyle='#91b8c9';c.lineWidth=1.6
 const top=580+(z-580/scale)*.077,h=1160/scale*.077
 const l=x+(centerX(mark)-cx-edge*.5/scale)*.0105,d=edge/scale*.0105
 c.fillRect(l,top,d,h);c.strokeRect(l,top,d,h)
 for(const p of riverStops){
   const px=x+(p.x-cx)*.0105,py=580+p.z*.077
   dot(c,px,py,p===mark?9:6,ink);dot(c,px,py,p===mark?6:3.5,p===mark?gold:'#daf7ff')
 }
 text(c,'13.1 KM',x,1118,24,'#acc3d2')
}
export function arrow(c,x,y,a,size=1){
 c.save();c.translate(x,y);c.rotate(a||0);c.scale(size,size)
 dot(c,0,0,25,'#40ece841')
 c.beginPath();c.moveTo(0,-23);c.lineTo(15,16);c.lineTo(0,10);c.lineTo(-15,16);c.closePath()
 c.fillStyle='#47e4de';c.fill();stroke(c,ink,8);stroke(c,'#f7ffff',4);c.restore()
}
export function riverChart(c,g,mark,path){
 const z=center(mark),cx=centerX(mark)
 c.save()
 c.fillStyle='#132f41';c.fillRect(0,0,1160,1160)
 c.translate(edge/2,580);c.scale(scale,scale);c.translate(-cx,-z)
 const span=580/scale
 c.beginPath()
 for(let j=-49;j<50;j++){
   c.moveTo(6300,j*132);c.lineTo(6612,j*132)
 }
 c.moveTo(6600,-6600);c.lineTo(6600,6600)
 c.moveTo(6468,-6600);c.lineTo(6468,6600);stroke(c,'#53738a',12)
 riverLayer(c,cx,z,span,scale,2)
 routeLine(c,path,scale,true)
 c.restore()
 for(const p of riverStops){
   const x=edge*.5+(p.x-cx)*scale,y=580+(p.z-z)*scale
   if(x<0||x>edge||y<0||y>1160)continue
   const title=p.name.toUpperCase(),on=p===mark
   c.font='700 29px "Barlow Condensed",sans-serif'
   const w=min(285,c.measureText(title).width+38)
   const lx=clamp(x,14+w*.5,edge-14-w*.5),ly=y<112?y+62:y-64
   c.fillStyle=on?gold:'#0b2032ee'
   c.beginPath();c.roundRect(lx-w*.5,ly-23,w,46,7);c.fill()
   text(c,title,lx,ly,29,on?ink:'#f1fafa',w-20)
   dot(c,x,y,on?28:22,ink);dot(c,x,y,on?23:17,on?gold:'#dbeef3')
   text(c,String(riverStops.indexOf(p)+1),x,y+1,on?32:26,ink)
 }
 arrow(c,edge*.5+(g.x-cx)*scale,580+(g.z-z)*scale,g.a)
 inset(c,mark)
 c.fillStyle='#0b1d2bed';c.fillRect(19,1070,196,70)
 c.fillStyle='#eaf6ff';c.fillRect(50,1120,500*scale,5)
 text(c,'500 M',117,1097,22,'#d8e8ec')
}

export function makeRiverRadar(g){
 let pin=null,path=null,x=Infinity,z=Infinity
 return function radar(c,scale,range,destination){
   if(g.x>6611-range*1.4&&g.x<20700+range*1.4){
     riverLayer(c,g.x,g.z,range*1.33,scale,0)
     for(const stop of riverStops){
       if(abs(g.x-stop.x)>range||abs(g.z-stop.z)>range)continue
       dot(c,stop.x,stop.z,5/scale,ink);dot(c,stop.x,stop.z,3.3/scale,gold)
     }
   }
   if(!destination||!destination.river&&!inRiver(destination.x,destination.z)&&!inRiver(g.x,g.z))return false
   if(pin!==destination||(g.x-x)**2+(g.z-z)**2>24**2){
     pin=destination;x=g.x;z=g.z;path=riverPath(g,pin)
   }
   if(!path)return false
   routeLine(c,path,scale,false,g,range)
   let next=pin
   for(const p of path.points)if((p.x-g.x)**2+(p.z-g.z)**2>38**2){next=p;break}
   if(hypot(pin.x-g.x,pin.z-g.z)>38){
     c.save();c.translate(g.x,g.z);c.rotate(Math.atan2(next.x-g.x,g.z-next.z));c.scale(1/scale,1/scale)
     c.beginPath();c.moveTo(-6,-20);c.lineTo(0,-27);c.lineTo(6,-20);stroke(c,aqua,4);c.restore()
   }
   const f=min(1,range/max(1,abs(pin.x-g.x),abs(pin.z-g.z)))
   dot(c,g.x+(pin.x-g.x)*f,g.z+(pin.z-g.z)*f,5/scale,aqua)
   return true
 }
}

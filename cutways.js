// Centreline templates in local metres. The curved park bypasses use the
// gaps between actual tree trunks, the paired lanterns and the basin.
import {district,ROAD,gardenLot} from './districts.js'
import {hash} from './exterior-grid.js'
import {roadHeight} from './elevation.js'
const {abs,sin,min,max,floor,ceil,hypot,atan2,PI}=Math
const clamp=t=>min(1,max(0,t))
const smooth=t=>{t=clamp(t);return t*t*(3-2*t)}
function curve(points,mirror){
 const line=[]
 for(let i=0;i<points.length-2;i+=6){
   const [a,b,c,d,e,f,g,h]=points.slice(i,i+8)
   const n=ceil((hypot(c-a,d-b)+hypot(e-c,f-d)+hypot(g-e,h-f))/3.8)
   for(let k=+!!i;k<=n;k++){
     const t=k/n,u=1-t
     const x=u*u*u*a+3*u*u*t*c+3*u*t*t*e+t*t*t*g
     const z=u*u*u*b+3*u*u*t*d+3*u*t*t*f+t*t*t*h
     line.push({x,z:mirror?130-z+2*smooth(1-z/20):z+2*smooth((z-110)/20)})
   }
 }
 let s=0
 for(let i=0;i<line.length;i++){
   const p=line[i],prev=line[max(0,i-1)],next=line[min(i+1,line.length-1)]
   s+=hypot(p.x-prev.x,p.z-prev.z);p.s=s;p.a=atan2(next.x-prev.x,prev.z-next.z)
   if(i)p.a+=Math.round((prev.a-p.a)/(2*PI))*2*PI
 }
 return {line,length:s}
}
const shapes=[]
for(const points of [
 [0,43,32,43,46.8,43,46.8,14,46.8,9,46.8,5,46.8,0],
 [0,43,24,43,47,43,65,35,84,26,82.5,26,82.5,10,82.5,6,82.5,3,82.5,0],
 [132,37,111,37,93.3,27,93.3,14,93.3,9,93.3,4,93.3,0],
 [34.8,0,34.8,40,40.5,34,40.5,65,40.5,96,46.8,90,46.8,130]
]){
 shapes.push(curve(points,false),curve(points,true))
}
const width=5.6,speed=13
const roads=[],cells=new Map()
function grade(x,z,s,total){
 const edge=min(x-ROAD*floor(x/ROAD),ROAD*ceil(x/ROAD)-x,z-ROAD*floor(z/ROAD),ROAD*ceil(z/ROAD)-z)
 const rise=smooth((edge-7.4)/3.6)
 const surface=.173+.043*sin(PI*s/total)
 return rise===1?surface:(1-rise)*roadHeight(x,z)+rise*surface
}
function add(i,j,k){
 const shape=shapes[k],length=shape.length,points=[]
 const cx=ROAD*i,cz=ROAD*j
 for(const p of shape.line){
   const x=cx+p.x,z=cz+p.z
   points.push({x,z,a:p.a,s:p.s,y:grade(x,z,p.s,length)})
 }
 const middle=points[points.length>>1]
 const road={i,j,k,id:roads.length,x:middle.x,z:middle.z,district:district(cx+66,cz+66),points,length,width,speed}
 roads.push(road);cells.set(i+j*128,road)
}
for(let i=-49;i<49;i++)for(let j=-49;j<49;j++){
 if(!gardenLot(i,j)||i>=9&&i<=16&&j>=-34&&j<=-30)continue
 add(i,j,hash(i,j)%shapes.length)
}
export function cutways(){return roads}
export function cutwayCell(i,j){if(abs(i)<=49&&abs(j)<=49)return cells.get(i+j*128)}
function find(line,x,z,limit,out){
 let best=limit*limit,index=-1,t=0
 for(let i=1;i<line.length;i++){
   const p=line[i-1],q=line[i]
   if(abs(x-p.x)>limit+abs(q.x-p.x)||abs(z-p.z)>limit+abs(q.z-p.z))continue
   const dx=q.x-p.x,dz=q.z-p.z
   const f=clamp(((x-p.x)*dx+(z-p.z)*dz)/(dx*dx+dz*dz))
   const d=(p.x+dx*f-x)**2+(p.z+dz*f-z)**2
   if(d<=best){best=d;index=i;t=f}
 }
 if(index<0)return false
 if(!out)return true
 const p=line[index-1],q=line[index]
 out.s=p.s+t*(q.s-p.s);out.distance=Math.sqrt(best)
 out.x=p.x+(q.x-p.x)*t;out.z=p.z+(q.z-p.z)*t
 out.a=p.a+(q.a-p.a)*t
 return true
}
export function cutwayAt(x,z,out){
 if(abs(x)>=6600||abs(z)>=6600)return null
 const i=floor(x/ROAD),j=floor(z/ROAD),key=i+128*j
 let road=cells.get(key)
 if(!road||!find(road.points,x,z,width*.5,out??={})){
   if(x===i*ROAD)road=cells.get(key-1)
   else if(z===j*ROAD)road=cells.get(key-128)
   else return null
   if(!road||!find(road.points,x,z,width*.5,out??={}))return null
 }
 out.road=road;out.y=grade(x,z,out.s,road.length)
 return out
}
// This mask lets one instanced garden mesh keep all foliage except for
// the tufts that would project through its particular road surface.
export function parkLaneMask(x,z,margin){
 let mask=0
 for(let k=0;k<shapes.length;k++)if(find(shapes[k].line,x,z,width*.5+margin))mask|=1<<k
 return mask
}
export {grade as cutwayGrade}

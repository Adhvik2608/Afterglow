// One pooled ribbon batch. Rebuild on block changes only, in logical city metres.
import * as T from 'three'
import {cutwayCell,cutwayGrade} from './cutways.js'
const {cos,sin,min,max,floor}=Math
const asphalt=new T.Color(0x474958),edge=new T.Color(0x919195),white=new T.Color(0xeee8de),yellow=new T.Color(0xfbbd5b)
export function cutwayScene(scene){
 const geo=new T.BufferGeometry(),position=new T.BufferAttribute(new Float32Array(3*16384),3)
 const tint=new T.BufferAttribute(new Uint8Array(3*16384),3,true)
 const index=new Uint16Array(24576)
 for(let i=0,k=0;i<index.length;i+=6,k+=4){
   index[i]=k;index[i+1]=k+1;index[i+2]=k+2
   index[i+3]=k+2;index[i+4]=k+1;index[i+5]=k+3
 }
 geo.setAttribute('position',position.setUsage(T.DynamicDrawUsage))
 geo.setAttribute('color',tint.setUsage(T.DynamicDrawUsage))
 geo.setIndex(new T.BufferAttribute(index,1))
 const material=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1})
 const mesh=new T.Mesh(geo,material)
 mesh.name='Park connectors';mesh.visible=false;mesh.frustumCulled=false
 scene.add(mesh)
 let cx,cz,vertices=0,segments=0,closed=false
 const a={},b={}
 function point(out,p,q,s){
   const t=(s-p.s)/(q.s-p.s),angle=p.a+t*(q.a-p.a)
   out.x=p.x+(q.x-p.x)*t;out.z=p.z+(q.z-p.z)*t
   out.s=s;out.c=cos(angle);out.d=sin(angle)
 }
 function vertex(p,w,len,c,h){
   const x=p.x+w*p.c,z=p.z+w*p.d
   position.setXYZ(vertices,x,cutwayGrade(x,z,p.s,len)+h,z)
   tint.setXYZ(vertices++,c.r,c.g,c.b)
 }
 function band(l,r,len,c,h=.018){
   vertex(a,l,len,c,h);vertex(a,r,len,c,h);vertex(b,l,len,c,h);vertex(b,r,len,c,h)
 }
 function draw(road){
   const {length,points,width}=road,w=width/2
   for(let i=1;i<points.length;i++){
     const p=points[i-1],q=points[i],stop=min(length-7.55,q.s)
     let s=max(p.s,7.55)
     while(s<stop){
       const apron=s<12||stop>length-12
       const end=min(stop,s+(apron?.88:4))
       point(a,p,q,s);point(b,p,q,end)
       band(-w,w,length,asphalt)
       if(s>=9&&s<length-9){
         band(-w-.24,-w,length,edge);band(w,w+.24,length,edge)
         band(-w+.16,-w+.28,length,white,.028);band(w-.28,w-.16,length,white,.028)
         if(i%2)band(-.07,.07,length,yellow,.028)
       }
       segments++;s=end
     }
   }
 }
 function update(g,q){
   if(closed)return 0
   const x=floor(g.x/132),z=floor(g.z/132)
   if(cx!==x||cz!==z){
     cx=x;cz=z;vertices=segments=0
     for(let i=x-3;i<=x+3;i++)for(let j=z-3;j<=z+3;j++){
       const road=cutwayCell(i,j)
       if(road)draw(road)
     }
     mesh.visible=vertices>0
     geo.setDrawRange(0,vertices*1.5)
     for(const attr of [position,tint]){
       attr.clearUpdateRanges();attr.addUpdateRange(0,vertices*3);attr.needsUpdate=true
     }
   }
   const day=g.day??1,level=.48+.52*day-.11*(g.rain||0)
   material.color.setRGB(level,level,level+.16*(1-day))
   if(mesh.visible&&Number.isFinite(q?.instances))q.instances++
   return segments
 }
 update.dispose=()=>{
   if(closed)return
   closed=true;scene.remove(mesh);geo.dispose();material.dispose()
 }
 return update
}

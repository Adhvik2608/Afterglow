// One placement rule shared by the renderer and the vehicle sweeps. No
// dependence on current camera direction, AI population or the GPU LOD.
import {outskirtsHeight} from './outskirts.js'
import {nearRiverRoad,riverTowers,inRiver,riverRoads,riverSample,riverJunctions} from './river-plan.js'
const {sin,cos,abs}=Math
let links
export function riverPlanting(X,Z,radius){
 const roads=riverRoads()
 links??=roads.map(r=>riverJunctions().filter(j=>j.road===r.id||j.cross===r.id).map(j=>r.along?j.s:j.t))
 const lots=riverTowers(X,Z,radius+96),point={},near={},groups=[]
 for(const r of roads){
   for(let i=0;i<r.points.length;i+=22){
     const a=r.points[i]
     if((a.x-X)**2+(a.z-Z)**2>(radius+211)**2)continue
     for(let k=0;k<10;k++){
       const s=a.s+k*19.8
       if(s>r.length||links[r.id].some(v=>abs(v-s)<25))continue
       for(const side of [-1,1]){
         const seed=abs(sin((i+k)*313.1+side*3.91+r.id*213.7))
         const p=riverSample(r,s,side*(r.width/2+4.8+seed*5),point)
         const d=(p.x-X)**2+(p.z-Z)**2
         if(d>radius*radius||!inRiver(p.x,p.z))continue
         const h=outskirtsHeight(p.x,p.z)
         if(h<.2||abs(h-p.y)>1.3||nearRiverRoad(p.x,p.z,near).edge<4)continue
         if(lots.some(b=>(b.x-p.x)**2+(b.z-p.z)**2<(b.d*.5+7)**2))continue
         groups.push({x:p.x,z:p.z,h,d,s,a:p.a,f:seed>.35?.86+.55*seed:0})
       }
     }
   }
 }
 return groups.sort((a,b)=>a.d-b.d)
}
export function shrubs(p,n,visit){
 for(let j=0;j<n;j++){
   const f=(j-2.5)*1.52,t=sin(j*91+p.s)*.76
   const x=p.x+sin(p.a)*f+cos(p.a)*t,z=p.z-cos(p.a)*f+sin(p.a)*t
   visit(x,z,outskirtsHeight(x,z),.82+.53*abs(t),p.s+j,j)
 }
}
export function riverStreets(X,Z,add){
 for(const p of riverPlanting(X,Z,24)){
   if(p.f)add(p.x,p.z,p.h,.166*p.f,6*p.f,'wood')
   shrubs(p,6,(x,z,y,f)=>add(x,z,y,f*1.1,.24+.72*f,'brush'))
 }
 for(const r of riverRoads()){
   for(let i=0;i<r.points.length-1;i+=23){
     const pts=r.points,last=Math.min(i+23,pts.length-1),a=pts[i]
     if((a.x-X)**2+(a.z-Z)**2>(pts[last].s-a.s+48)**2)continue
     for(let s=Math.ceil(a.s/36)*36;s<pts[last].s;s+=36){
       if(links[r.id].some(v=>abs(v-s)<21))continue
       for(const side of [-1,1]){
         const p=riverSample(r,s,side*(r.width*.5+.6))
         add(p.x,p.z,p.y,.145,8.5,'metal')
       }
     }
   }
 }
 for(const j of riverJunctions()){
   if((j.x-X)**2+(j.z-Z)**2>60**2)continue
   for(const along of [true,false])for(const side of [-1,1]){
     const r=riverRoads()[along?j.road:j.cross]
     const p=riverSample(r,(along?j.s:j.t)-side*15.5,side*(r.width*.5+1.3))
     add(p.x,p.z,p.y,.145,6.6,'metal')
   }
 }
}


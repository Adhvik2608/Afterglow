import {collectWalls} from './solid-contact.js'
import {bridgeSolids} from './bridge-solids.js'
import {riverTowers} from './river-plan.js'
import {terraceProps} from './terrace.js'
import {streetPlan} from './street-scene.js'
import {riverStreets} from './river-planting.js'
import {cutwayCell} from './cutways.js'
// Collision geometry belongs to a template, independent of the current view.
// Only touched templates acquire a spatial index, shared by all their instances.
import {cutwayAt} from './cutways.js'
const roadProbe={}
import {blockType,hash,landmarkType} from './exterior-grid.js'
import {kindAt} from './addresses.js'
import {addressLot,gardenLot} from './districts.js'
import {kit} from './exterior-kit.js'
import {parkKit} from './gardens.js'
import {roadHeight} from './elevation.js'
import {heightAt} from './terrain.js'
import {riverContact} from './river-contact.js'
import {inRiver} from './river-plan.js'
import {outskirtsHeight} from './outskirts.js'
const {max,min,abs,floor,sin,cos}=Math
const key=(i,j)=>i+4096*j
const counts={hills:3,canyon:3,downtown:3,suburban:2,bridge:2,port:2,deco:2,summit:2}
class Index {
 constructor(geometry){
  this.bins=new Map()
  const p=geometry.attributes.position,detail=geometry.attributes.detail
  const ids=geometry.index?.array,n=ids?.length??p.count
  for(let k=geometry.userData?.movableIndices||0;k<n;k+=3){
    if(geometry.userData?.cards?.has(k))continue
   const a=ids?ids[k]:k,b=ids?ids[k+1]:k+1,c=ids?ids[k+2]:k+2
    if(detail&&detail.getZ(a)>=4.5)continue
    const x=p.getX(a),y=p.getY(a),z=p.getZ(a),X=p.getX(b),Y=p.getY(b),Z=p.getZ(b),u=p.getX(c),v=p.getY(c),w=p.getZ(c)
    const low=min(y,Y,v),high=max(y,Y,v)
    if(high< -1.6)continue
    const dx=X-x,dz=Z-z,ex=u-x,ez=w-z,det=dx*ez-dz*ex
    const left=min(x,X,u),right=max(x,X,u),near=min(z,Z,w),far=max(z,Z,w)
    const steep=abs(det)<.00001
    if(steep&&(high-low<.17||right-left+far-near<.055))continue
    // A vertical triangle projects to a line. Keep the longest edge.
    let ax=x,az=z,bx=X,bz=Z
    if(steep){
      const ab=dx*dx+dz*dz,ac=ex*ex+ez*ez,bc=(X-u)**2+(Z-w)**2
      if(ac>=ab&&ac>=bc){bx=u;bz=w}
      else if(bc>ab){ax=u;az=w}
    }
    const t={x,y,z,dx,dz,ex,ez,dy:Y-y,ey:v-y,det,steep,low,high,ax,az,bx:bx-ax,bz:bz-az}
    for(let i=floor((left-.9)/6);i<=floor((right+.9)/6);i++)
      for(let j=floor((near-.9)/6);j<=floor((far+.9)/6);j++){
        const id=key(i,j)
        let bin=this.bins.get(id)
        if(!bin)this.bins.set(id,bin=[])
        bin.push(t)
      }
  }
 }
 trace(hit,x,z,vx,vz,c,sine){
   const bin=this.bins.get(key(floor(x/6),floor(z/6)))
   if(!bin)return
   for(let k=0;k<bin.length;k++){
     const t=bin[k]
     if(t.steep){
       if(t.high<=hit.y+.08||t.low>hit.y+hit.head)continue
       const d=vx*t.bz-vz*t.bx
       if(abs(d)<1e-10)continue
       const a=t.ax-x,b=t.az-z,s=(a*t.bz-b*t.bx)/d
       if(s<=.00001||s>1)continue
       const u=(a*vz-b*vx)/d
       if(u<0||u>1)continue
       // The angular transform used by core models and repeated blocks
       // maps world -> local. Use its transpose for world-space normals.
       const normal=(d<0?1:-1)/Math.sqrt(t.bx*t.bx+t.bz*t.bz)
       hit.barrier(t.high,s,normal*(c*t.bz-sine*t.bx),-normal*(c*t.bx+sine*t.bz))
     }else{
       const a=x-t.x,b=z-t.z
       const u=(a*t.ez-b*t.ex)/t.det,v=(b*t.dx-a*t.dz)/t.det
       if(u<-.00001||v<-.00001||u+v>1.00001)continue
       hit.support(t.y+u*t.dy+v*t.ey)
     }
   }
 }
}
export class Surfaces {
 constructor(){
   this.core=new Map();this.propBins=new Map()
   this.sources=new Map();this.layoutCache=new Map()
   this.nearby={x:Infinity,z:Infinity,rigid:[],brush:[]}
   this.indices=new WeakMap()
 }
 register(name,style,geometry){this.sources.set(name+style,geometry)}
 addCore(geo,x=0,z=0,angle=0){
   this.nearby.x=Infinity
   if(!geo.boundingBox)geo.computeBoundingBox()
   const s=sin(angle),c=cos(angle),b=geo.boundingBox
   const item={geo,x,z,s,c}
   for(const p of geo.userData?.props||[]){
     const u=x+c*p.x+s*p.z,v=z-s*p.x+c*p.z
     const bin=key(floor(u/32),floor(v/32))
     if(!this.propBins.has(bin))this.propBins.set(bin,[])
     this.propBins.get(bin).push({...p,x:u,z:v})
   }
   const cx=(b.max.x+b.min.x)/2,cz=(b.max.z+b.min.z)/2
   const w=(b.max.x-b.min.x)/2,d=(b.max.z-b.min.z)/2
   const X=x+c*cx+s*cz,Z=z-s*cx+c*cz,W=abs(w*c)+abs(d*s)+1,D=abs(w*s)+abs(d*c)+1
   for(let i=floor((X-W)/32);i<=floor((X+W)/32);i++)
    for(let j=floor((Z-D)/32);j<=floor((Z+D)/32);j++){
      const id=key(i,j)
      let arr=this.core.get(id)
      if(!arr)this.core.set(id,arr=[])
      arr.push(item)
    }
 }
 trace(geo,x,z,dx,dz,c=1,s=0){
   let index=this.indices.get(geo)
   if(!index){index=new Index(geo);this.indices.set(geo,index)}
   index.trace(this,x,z,dx,dz,c,s)
 }
 barrier(h,t,nx,nz){
   // Keep the original maximum wall height for climbers. A car needs
   // the first blocking face along its sweep, independent of draw order.
   this.wall=max(this.wall,h)
   if(t>=this.wallT||h<=this.y+this.step)return
   this.wallT=t;this.wallNX=nx;this.wallNZ=nz
 }
 support(h){
   this.top=max(this.top,h)
   if(h<=this.y+this.step)this.floor=max(this.floor,h)
   else this.above=min(this.above,h)
 }
 layout(name,i,j){
   const id=key(i,j)
   let mat=this.layoutCache.get(id)
   if(mat)return mat
     const k=hash(i,j),reserved=addressLot(i,j)
     let style=(k>>>7)%(counts[name]||1)
     if(name==='port'&&reserved)style=1
     if(name==='beach'||name==='coast')style=k%5===3?1:0
     if(name==='summit')style=i===-21?0:1
     if(name==='deco')style=j&1
     const turn=reserved||name==='downtown'||name==='suburban'||name==='park'||landmarkType(i,j)?0:(k>>>12)%4
     const c=turn===0?1:turn===2?-1:0,s=turn===1?1:turn===3?-1:0
   this.layoutCache.set(id,mat={style,c,s})
   return mat
 }
 // Use the same indexed wall faces at every visual detail level.
 wallsNear(X,Z){
   const walls=collectWalls(X,Z)
   const seen=new Set(),items=new Set()
   const collect=(geo,x,z,c,s)=>{
     let idx=this.indices.get(geo)
     if(!idx){idx=new Index(geo);this.indices.set(geo,idx)}
     const u=(X-x)*c-(Z-z)*s,v=(X-x)*s+(Z-z)*c
     seen.clear()
     for(let i=floor((u-21)/6);i<=floor((u+21)/6);i++)
       for(let j=floor((v-21)/6);j<=floor((v+21)/6);j++){
         const bin=idx.bins.get(key(i,j))
         if(!bin)continue
         for(const t of bin){
           if(!t.steep||seen.has(t))continue
           seen.add(t)
           const a=x+c*t.ax+s*t.az,b=z-s*t.ax+c*t.az
           walls.add(a,b,a+c*t.bx+s*t.bz,b-s*t.bx+c*t.bz,t.low,t.high)
         }
       }
   }
   if(X>6578&&X<10300&&abs(Z)<6900){
     bridgeSolids(X,Z,walls)
     for(const t of riverTowers(X,Z,80))walls.box(t.x,t.z,sin(t.a),cos(t.a),t.w*.5,t.d*.5,t.y-2,t.y+t.h)
   }
   if(abs(X)>6621||abs(Z)>6621)return walls.list
   for(let i=floor((X-21)/32);i<=floor((X+21)/32);i++)
     for(let j=floor((Z-21)/32);j<=floor((Z+21)/32);j++){
       const bin=this.core.get(key(i,j))
       if(bin)for(const item of bin)items.add(item)
     }
   for(const a of items)collect(a.geo,a.x,a.z,a.c,a.s)
   for(let i=floor((X-21)/132);i<=floor((X+21)/132);i++)
     for(let j=floor((Z-21)/132);j<=floor((Z+21)/132);j++){
       const name=blockType(i,j)
       if(addressLot(i,j))walls.box(i*132+16.075,j*132+66,0,1,4.525,6.55,0,kindAt(i,j)===0?6.61:4.29)
       if(['core','end','ridge','dune'].includes(name))continue
       const {style,c,s}=this.layout(name,i,j)
       collect(this.source(name,style),132*i+66-66*(c+s),132*j+66-66*(c-s),c,s)
     }
   return walls.list
 }
 // Reuse a small local list. The inner 8 m travel margin leaves room for
 // the longest body, front corners, a shrub radius and one sweep step.
 roadside(X,Z){
   const cache=this.nearby
   if((X-cache.x)**2+(Z-cache.z)**2<64)return cache
   cache.walls=this.wallsNear(X,Z)
   cache.x=X;cache.z=Z;cache.rigid.length=cache.brush.length=0
   const add=(x,z,y,r,h,type)=>{
     if((x-X)**2+(z-Z)**2>18*18)return
     const list=type==='brush'?cache.brush:cache.rigid
     list.push({x,z,y,r,h,type})
   }
   if(X>6578&&X<10300&&abs(Z)<6900){riverStreets(X,Z,add);terraceProps(X,Z,add)}
   if(abs(X)>6620||abs(Z)>6620)return cache
   for(let i=floor((X-18)/32);i<=floor((X+18)/32);i++)for(let j=floor((Z-18)/32);j<=floor((Z+18)/32);j++){
     const bin=this.propBins.get(key(i,j))
     if(bin)for(const p of bin)add(p.x,p.z,p.y,p.r,p.h,p.type)
   }
   for(let i=floor((X-18)/132);i<=floor((X+18)/132);i++)for(let j=floor((Z-18)/132);j<=floor((Z+18)/132);j++){
     const name=blockType(i,j)
     if(name==='end')continue
     if(name!=='core'&&name!=='ridge'&&name!=='dune'){
       for(const k of [28,104])for(const d of [11.26,120.74]){
         add(i*132+d,j*132+k,0,.08,8.5,'metal')
         add(i*132+k,j*132+d,0,.08,8.5,'metal')
       }
     }
     if(name!=='core'){
       const {style,c,s}=name==='ridge'||name==='dune'?{style:hash(i,j)%3,c:1,s:0}:this.layout(name,i,j)
       const props=this.source(name,style).userData?.props
       const lane=cutwayCell(i,j)
       if(props)for(const p of props){
         if(lane&&p.mask&(1<<lane.k))continue
         const u=p.x-66,v=p.z-66
         add(i*132+66+c*u+s*v,j*132+66-s*u+c*v,p.y,p.r,p.h,p.type)
       }
     }
     for(const o of streetPlan(i,j)){
       const {x,y,z,dx,dz}=o
       if(o.name==='bus'){
         for(let n=-7;n<=7;n++)add(x-dz*n*.317,z+dx*n*.317,y,.174,2.45,'metal')
         for(let k=-5;k<=5;k++)add(x+dx*.15-dz*k*.34,z+dz*.15+dx*k*.34,y,.215,.51,'metal')
       }else if(o.name==='hydrant')add(x,z,y,.18,.91,'metal')
       else if(o.name.startsWith('bistro')){
         add(x,z,y,.535,.777,'metal')
         add(x,z,y,.055,2.8,'metal')
         for(const k of [-1,1]){
           add(x-dz*k*.849,z+dx*k*.849,y,.29,.487,'metal')
           for(const edge of [-1,0,1])add(x-dz*k*1.036+dx*edge*.17,z+dx*k*1.036+dz*edge*.17,y,.103,.94,'metal')
         }
       }
       else if(o.name==='meter')add(x,z,y,.09,1.55,'metal')
       else if(o.name.startsWith('flag'))add(x,z,y,.115,5.8,'metal')
     }
   }
   return cache
 }
 source(name,style){
   const id=name+style
   let geo=this.sources.get(id)
   if(!geo){
     geo=name==='park'?parkKit().geometry:kit({},name,style)[0].make(null).geometry
     this.sources.set(id,geo)
   }
   return geo
 }
 template(name,style,x,z,dx,dz,c=1,s=0){
   this.trace(this.source(name,style),x,z,dx,dz,c,s)
 }
 // Reuse the result object. Callers consume values before the next probe.
 probe(x,z,y=0,dx=0,dz=0,step=.48,head=1.58){
   this.y=y;this.head=head;this.step=step
   this.wall=-Infinity;this.wallT=Infinity;this.wallNX=this.wallNZ=0;this.above=Infinity;this.water=false
   if(max(abs(x),abs(z))>6600){
     this.top=this.floor=outskirtsHeight(x,z)
     if(inRiver(x,z))riverContact(this,x,z,dx,dz)
     this.water=this.floor<-.88
     return this
   }
   const i=floor(x/132),j=floor(z/132),u=x-i*132,v=z-j*132
   const name=blockType(i,j),edge=min(u,v,132-u,132-v)
   const base=edge<=11.46?roadHeight(x,z):name==='core'?0:-1.6
   this.top=this.floor=base
   if(edge>9&&addressLot(i,j))this.door(i,j,u,v,dx,dz)
   {
     const group=this.core.get(key(floor(x/32),floor(z/32)))
     if(group)for(let n=0;n<group.length;n++){
       const a=group[n],X=x-a.x,Z=z-a.z
       this.trace(a.geo,X*a.c-Z*a.s,Z*a.c+X*a.s,dx*a.c-dz*a.s,dz*a.c+dx*a.s,a.c,a.s)
     }
   }
   if(name==='ridge'||name==='dune'){
     this.floor=max(this.floor,heightAt(x,z));this.top=max(this.floor,this.top)
   }else if(edge>9.5&&name!=='core'&&name!=='end'){
     const {style,c,s}=this.layout(name,i,j)
     this.template(name,style,66+(u-66)*c-(v-66)*s,66+(v-66)*c+(u-66)*s,dx*c-dz*s,dz*c+dx*s,c,s)
     if(name!=='park'&&name!=='suburban'&&name!=='downtown'&&edge<13)
       this.template('street',0,u,v,dx,dz)
   }
   const link=cutwayAt(x,z,roadProbe)
   if(link)this.support(link.y)
   this.water=this.floor<=-1.59||!link&&gardenLot(i,j)&&this.floor>.169&&this.floor<.183
   return this
 }
 door(i,j,u,v,dx,dz){
   if(u>23||abs(v-66)>9)return
   const roof=kindAt(i,j)===0?6.61:4.29
   const inside=u>=11.55&&u<=20.6&&abs(v-66)<=6.55
   if(inside)this.support(roof)
   if(this.y+.08<roof&&!inside&&u+dx>=11.55&&u+dx<=20.6&&abs(v+dz-66)<=6.55){
     const tx=dx?((dx>0?11.55:20.6)-u)/dx:-Infinity
     const tz=dz?((dz>0?59.45:72.55)-v)/dz:-Infinity
     if(tx>=tz)this.barrier(roof,max(0,tx),dx>0?-1:1,0)
     else this.barrier(roof,max(0,tz),0,dz>0?-1:1)
   }
 }
}

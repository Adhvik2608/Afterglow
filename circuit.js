import * as T from 'three'
import {venues} from './tracks.js'
export const clamp=(x,a,b)=>Math.min(b,Math.max(a,x)),mix=(a,b,t)=>a+(b-a)*t,wrap=(x,n)=>x<0?(x%n+n)%n:x%n
export function seeded(seed){return ()=>((seed=Math.imul(1664525,seed)+1013904223|0)>>>0)/4294967296}
export const V=(x,y,z)=>new T.Vector3(x,y,z)
function create(points,N,id,name,info=null){
 const path=new T.CatmullRomCurve3(points.map(([x,z,y=0])=>V(x,y,z)),true)
 path.arcLengthDivisions=6000
 if(info){
  const scale=info.length/path.getLength()
  for(const p of path.points){p.x*=scale;p.z*=scale}
  path.updateArcLengths()
 }
 const L=info?info.length:path.getLength(),samples=path.getSpacedPoints(N)
 const sc=N/L,x=samples.map(a=>a.x),z=samples.map(a=>a.z)
 const a=new Float32Array(N),k=new Float32Array(N)
 const heights=info?Float32Array.from(samples,p=>p.y):null
 const banks=info?new Float32Array(N+1):null
 for(let i=0;i<N;i++){
  const p=samples[(i-2+N)%N],q=samples[(i+2)%N]
  a[i]=Math.atan2(p.x-q.x,p.z-q.z)
 }
 for(let i=0;i<N;i++)k[i]=Math.atan2(Math.sin(a[(i+1)%N]-a[i]),Math.cos(a[(i+1)%N]-a[i]))
 function yaw(s){const u=wrap(s*sc,N),i=Math.floor(u);return a[i]+(u-i)*k[i]}
 function bend(s,w=13){return Math.sin(yaw(s-w)-yaw(s+w))/(w*2)}
 if(info){
  for(let i=0;i<N;i++){
   const arc=i/sc
   banks[i]=-Math.tanh(bend(arc,31)*89)*Math.tan(info.bank*Math.PI/180)
  }
  banks[N]=banks[0]
 }
 function pt(s,d=0,y=0){return write(V(),s,d,y)}
 function write(vec,s,d=0,y=0){
  const f=wrap(s*sc,N),i=Math.floor(f),r=f-i
  const dx=x[i+1]-x[i],dz=z[i+1]-z[i]
  if(info){
   y+=mix(heights[i],heights[i+1],r)+d*mix(banks[i],banks[i+1],r)
   const theta=a[i]+r*k[i]
   return vec.set(x[i]+r*dx+Math.cos(theta)*d,y,z[i]+r*dz-Math.sin(theta)*d)
  }
  return vec.set(x[i]+r*dx-dz*d*sc,y,z[i]+r*dz+dx*d*sc)
 }
 function heightAt(s,d=0){
   if(!info)return 0
   const f=wrap(s*sc,N),i=Math.floor(f),r=f-i
   return mix(heights[i],heights[i+1],r)+d*mix(banks[i],banks[i+1],r)
 }
 function pitch(s){return info?Math.atan((heightAt(s+4)-heightAt(s-4))*.125):0}
 function roll(s){
   if(!info)return 0
   const f=wrap(s*sc,N),i=Math.floor(f)
   return Math.atan(mix(banks[i],banks[i+1],f-i))
 }
 const map=Array.from({length:360},(_,i)=>pt(L*i/360))
 const xs=map.map(p=>p.x),zs=map.map(p=>p.z)
 let x0=Math.min(...xs),z0=Math.min(...zs),width=Math.max(...xs)-x0,height=Math.max(...zs)-z0
 return {write,pt,yaw,bend,N,L,map,x0,z0,width,height,id,name,info,points,pitch,roll,heightAt,
  trackWidth:info?.trackWidth||14,country:info?.country||'Vesper Bay',preset:info?.preset||'rain',zones:info?.zones||[],pit:info?.pit||null}
}
export const stadiumRoute=create([[0,0],[1,-135],[45,-219],[182,-245],[252,-196],[259,-130],[198,-42],[220,20],[347,38],[406,99],[398,207],[302,285],[204,283],[163,228],[168,153],[130,122],[59,175],[7,124]],2400,'vesper','Vesper GP')
stadiumRoute.zones=[[.005,.078],[.158,.212],[.578,.65]]
export const cityRoute=create([[0,0],[0,-105],[16,-176],[77,-226],[195,-242],[350,-242],[466,-240],[532,-208],[557,-141],[542,-69],[478,-18],[374,3],[341,49],[355,97],[463,117],[555,167],[567,242],[515,305],[412,314],[291,304],[223,255],[201,170],[171,109],[123,120],[95,189],[48,204],[5,170],[0,95]],3900,'city','Shore Drive')
export let active=stadiumRoute
export let {pt,yaw,bend,N,L,heightAt,pitch,roll}=active
export function routeLength(id){return id==='city'?cityRoute.L:venues.find(v=>v.id===id)?.length||stadiumRoute.L}
export function selectRoute(city=false,id='vesper'){
 const data=city?null:venues.find(v=>v.id===id)
 // The two original courses stay small for immediate menu previews.
 // All international courses replace the previous spline and its lookup tables.
 if(city)active=cityRoute
 else if(!data)active=stadiumRoute
 else if(active.id!==data.id)active=create(data.points,Math.ceil(data.length*1.3),data.id,data.name,data)
 ;({pt,yaw,bend,N,L,heightAt,pitch,roll}=active)
 return active
}
export function pointTo(vector,s,x=0,y=0){return active.write(vector,s,x,y)}

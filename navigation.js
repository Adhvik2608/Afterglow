// The 101 by 101 crossroads are implicit. Each junction is an integer index.
// The tunnel has its own node, so the driver cannot turn through a bridge.
import {cutways,cutwayAt} from './cutways.js'
const {abs,floor,round,hypot,max,min}=Math
const mouths=10202,tunnel=mouths-1,bridge=63+101*19,count=mouths+2*cutways().length
const cost=new Float64Array(count),parent=new Int16Array(count),done=new Uint8Array(count)
const heap=[],rank=[]
const grid=x=>max(-50,min(50,round(x/132)))
const node=(x,z)=>x+50+(z+50)*101
const X=i=>i===tunnel?13:i%101-50,Z=i=>i===tunnel?-31:floor(i/101)-50
function insert(id,key){
 let n=heap.length
 while(n){
   const prev=(n-1)>>1
   if(rank[prev]<=key)break
   heap[n]=heap[prev];rank[n]=rank[prev];n=prev
 }
 heap[n]=id;rank[n]=key
}
function take(){
 const top=heap[0],id=heap.pop(),key=rank.pop()
 if(heap.length){
   let k=0
   while(k*2+1<heap.length){
     let a=k*2+1
     if(a+1<heap.length&&rank[a+1]<rank[a])a++
     if(rank[a]>=key)break
     heap[k]=heap[a];rank[k]=rank[a];k=a
   }
   heap[k]=id;rank[k]=key
 }
 return top
}
function roadSpeed(x,z,nx,nz){
 if(z===nz&&z===-31&&min(x,nx)>=10&&max(x,nx)<=16)return 29
 if(z===nz&&z===-32&&min(x,nx)===10)return 6
 if(x===nx&&x===11&&min(z,nz)===-32)return 7
 return (x===nx?x:z)%4===0?18:12
}
// A junction on the lower carriageway has the same map coordinates as
// the deck, but connects only to the two north/south streets.
function junction(x,z,horizontal){
 const i=node(x,z)
 return i===bridge&&!horizontal?tunnel:i
}
// Keep ordinary grid neighbours implicit. Each bypass has one extra
// node at either end and short bidirectional links to the adjacent grid.
const links=new Map(),sections=new Map(),ports=[]
const section=(a,b)=>min(a,b)*mouths+max(a,b)
function connect(a,b,seconds){
 if(!links.has(a))links.set(a,[])
 if(!links.has(b))links.set(b,[])
 links.get(a).push({i:b,seconds});links.get(b).push({i:a,seconds})
}
for(const road of cutways()){
 const first=mouths+2*road.id
 for(let end=0;end<2;end++){
   const p=end?road.points.at(-1):road.points[0]
   const h=p.z%132===0,x=floor(p.x/132),z=floor(p.z/132)
   const nx=x+Number(h),nz=z+Number(!h)
   const a=junction(x,z,h),b=junction(nx,nz,h),speed=roadSpeed(x,z,nx,nz)
   const along=h?p.x:p.z,u=along-132*(h?x:z),i=first+end
   const key=section(a,b)
   if(!sections.has(key))sections.set(key,[])
   const stops=sections.get(key)
   for(const other of stops)connect(i,other.i,abs(along-other.along)/speed)
   stops.push({i,along})
   ports.push({road,p,s:end?road.length:0})
   connect(a,i,u/speed);connect(b,i,(132-u)/speed)
 }
 connect(first,first+1,road.length/road.speed)
}
function street(p){
 const link=cutwayAt(p.x,p.z)
 if(link&&min(link.s,link.road.length-link.s)>8){
   const {s,road,x,z}=link,i=mouths+road.id*2
   return {point:{x,z},road,s,access:link.distance,ends:[
     {i,seconds:s/road.speed},{i:i+1,seconds:(road.length-s)/road.speed}]}
 }
 const x=grid(p.x),z=grid(p.z)
 const dx=abs(p.x-1716),dz=abs(p.z+4092)
 let horizontal=abs(p.z-z*132)<abs(p.x-x*132)
 // At the crossing a lane offset can be larger than the distance to the
 // other road. Use the measured height when available, including y=0.
 const y=p.y??p.floorY??p.vehicleY??p.floor
 if(dx<10.4&&dz<48&&Number.isFinite(y))horizontal=y>=4
 const fixed=horizontal?z:x
 const along=max(-6600,min(6600,horizontal?p.x:p.z))
 const point=horizontal?{x:along,z:132*z}:{x:132*x,z:along}
 if(!horizontal&&x===13&&dz<48)point.tunnel=true
 const lo=floor(along/132),hi=Math.ceil(along/132)
 const speed=horizontal?roadSpeed(lo,z,hi,z):roadSpeed(x,lo,x,hi)
 const ends=[]
 function attach(k){
   const i=horizontal?junction(k,z,true):junction(x,k,false)
   ends.push({i,seconds:abs(along-k*132)/speed})
 }
 attach(lo)
 if(lo!==hi){
   attach(hi)
   const stops=sections.get(section(ends[0].i,ends[1].i))
   if(stops)for(const e of stops)ends.push({i:e.i,seconds:abs(along-e.along)/speed})
 }
 return {point,horizontal,fixed,along,ends,access:hypot(point.x-p.x,point.z-p.z)}
}
// Direct lane travel has no junction detour. Evaluate the speed on each
// traversed block so a genuinely faster parallel boulevard can still win.
function direct(a,b){
 if(a.road||b.road)return a.road===b.road?abs(a.s-b.s)/a.road.speed:Infinity
 if(a.horizontal!==b.horizontal||a.fixed!==b.fixed)return Infinity
 let at=min(a.along,b.along),end=max(a.along,b.along),total=0
 while(at<end){
   const k=floor(at/132),next=min(end,(k+1)*132)
   const v=a.horizontal?roadSpeed(k,a.fixed,k+1,a.fixed):roadSpeed(a.fixed,k,a.fixed,k+1)
   total+=(next-at)/v;at=next
 }
 return total
}
function trace(points,a,b){
 if(!a?.road||a.road!==b?.road)return
 const path=a.road.points
 if(a.s<b.s){
   for(const p of path)if(p.s>a.s&&p.s<b.s)line(points,p)
 }else{
   for(let k=path.length-1;k>=0;k--)if(path[k].s<a.s&&path[k].s>b.s)line(points,path[k])
 }
}
function line(points,p){
 const n=points.length,last=points[n-1],before=points[n-2]
 if(last&&p.x===last.x&&p.z===last.z){
   if(p.tunnel&&!last.tunnel)points[n-1]={...last,tunnel:true}
   return
 }
 if(before&&!last.tunnel){
   // Collinear is insufficient. Keep a reversal at an access point.
   const straight=before.x===p.x&&p.x===last.x||before.z===p.z&&p.z===last.z
   if(straight&&(last.x-before.x)*(p.x-last.x)+(last.z-before.z)*(p.z-last.z)>0)points.pop()
 }
 points.push(p)
}
export function fastest(from,to){
 const a=street(from),b=street(to)
 const estimate=i=>{
   const p=i>=mouths?ports[i-mouths].p:null
   return (abs((p?p.x:132*X(i))-b.point.x)+abs((p?p.z:132*Z(i))-b.point.z))/29
 }
 heap.length=rank.length=0;cost.fill(Infinity);done.fill(0)
 let best=direct(a,b),finish=-1
 for(const e of a.ends){
   cost[e.i]=e.seconds;parent[e.i]=-1;insert(e.i,e.seconds+estimate(e.i))
 }
 // The first destination junction popped may have the longer final leg.
 // Stop only once every remaining lower bound exceeds the complete trip.
 while(heap.length&&rank[0]<best){
   const u=take()
   if(done[u])continue
   done[u]=1
   for(const e of b.ends)if(u===e.i&&cost[u]+e.seconds<best-1e-9){
     best=cost[u]+e.seconds;finish=u
   }
   const edges=links.get(u)
   if(edges)for(const edge of edges){
     const v=edge.i,time=cost[u]+edge.seconds
     if(done[v]||time>=cost[v])continue
     parent[v]=u;cost[v]=time
     insert(v,time+estimate(v))
   }
   if(u>=mouths)continue
   const x=X(u),z=Z(u)
   for(let j=0;j<4;j++){
     const horiz=j<2
     if(u===bridge&&!horiz||u===tunnel&&horiz)continue
     const nx=x+(j===0?1:j===1?-1:0),nz=z+(j===2?1:j===3?-1:0)
     if(abs(nx)>50||abs(nz)>50)continue
     const v=junction(nx,nz,horiz)
     if(done[v])continue
     const time=cost[u]+132/roadSpeed(x,z,nx,nz)
     if(time>=cost[v])continue
     parent[v]=u;cost[v]=time
     insert(v,time+estimate(v))
   }
 }
 const points=[a.point.tunnel?{...from,tunnel:true}:from]
 let seconds=best
 const throughTunnel=finish<0&&!a.horizontal&&a.fixed===13&&min(a.along,b.along)<=-4092&&max(a.along,b.along)>=-4092
 if(finish<0&&!a.road&&max(a.access,b.access)<=10.8){
   const span=abs(b.along-a.along),d=hypot(to.x-from.x,to.z-from.z)
   seconds=span?best*d/span:d/12
   if(throughTunnel){
     const t=span?abs(a.along+4092)/span:0
     line(points,{x:from.x+t*(to.x-from.x),z:-4092,tunnel:true})
   }
 }else{
   seconds+=(a.access+b.access)/12
   line(points,a.point)
   if(throughTunnel)line(points,{x:1716,z:-4092,tunnel:true})
   const mid=[]
   for(let i=finish;i>=0;i=parent[i])mid.push(i)
   let prev=a
   for(let j=mid.length-1;j>=0;j--){
     const i=mid[j],port=i>=mouths?ports[i-mouths]:null
     trace(points,prev,port)
     line(points,port?port.p:{x:132*X(i),z:132*Z(i),tunnel:i===tunnel})
     prev=port
   }
   trace(points,prev,b)
   line(points,b.point)
 }
 line(points,to)
 const end=points.length-1
 if(end>0)points[end]=b.point.tunnel||points[end].tunnel?{...to,tunnel:true}:to
 let length=0
 for(let i=1;i<points.length;i++)length+=hypot(points[i-1].x-points[i].x,points[i-1].z-points[i].z)
 return {points,length,seconds}
}

// A shortest path over Aurora Reach's surveyed junctions. Costs use the
// distance along each ribbon, including bends and each western approach.
import {fastest} from './navigation.js'
import {riverJunctions,riverRoads,nearRiverRoad,inRiver,riverSample} from './river-plan.js'
const {abs,min,max,round,hypot}=Math
const grid=n=>min(6600,max(-6600,132*round(n/132)))
function snap(p,roads){
 if(!inRiver(p.x,p.z))return null
 const hit=nearRiverRoad(p.x,p.z)
 if(hit.id>=0&&hit.distance<40)return hit
 // A player can start on a riverbank or in the hills between two roads.
 let best=Infinity
 for(const row of roads)for(const q of row.points){
   const d=(q.x-p.x)**2+(q.z-p.z)**2
   if(d<best){best=d;hit.s=q.s;hit.id=row.id}
 }
 return hit
}
function gridPath(p,q){
 return fastest({x:p.x,z:p.z},{x:6600,z:q.z}).points.slice(1)
}
function cityCost(p,q){
 return abs(q.x-p.x)+abs(q.z-p.z)
}
let graph
function junctions(roads){
 const nodes=riverJunctions(),rows=roads.map(()=>[]),links=nodes.map(()=>[])
 for(let i=0;i<nodes.length;i++){
   const j=nodes[i]
   rows[j.road].push({i,s:j.s});rows[j.cross].push({i,s:j.t})
 }
 for(let id=0;id<rows.length;id++){
   const row=rows[id]
   row.sort((a,b)=>a.s-b.s)
   for(let j=1;j<row.length;j++){
     const a=row[j-1],b=row[j],d=b.s-a.s
     links[a.i].push({i:b.i,id,start:a.s,end:b.s,d})
     links[b.i].push({i:a.i,id,start:b.s,end:a.s,d})
   }
 }
 return {rows,links,nodes}
}
export function riverPath(from,to){
 const roads=riverRoads(),start=snap(from,roads),end=snap(to,roads)
 if(!start&&!end)return null
 const straight=hypot(from.x-to.x,from.z-to.z)
 if(straight<7)return {points:[{x:from.x,z:from.z},{x:to.x,z:to.z}],length:straight}
 const {rows,links,nodes}=graph??=junctions(roads)
 const first=nodes.length,last=first+1,adj=links.map(l=>l.slice())
 adj.push([],[])
 function attach(k,p,hit){
   function edge(i,id,start,end,approach=0){
     const d=abs(start-end)+approach
     adj[k].push({i,id,start,end,d})
     adj[i].push({i:k,id,start:end,end:start,d})
   }
   if(hit){
     for(const q of rows[hit.id])edge(q.i,hit.id,hit.s,q.s)
   }else{
     for(let id=4;id<roads.length;id++){
       if(!roads[id].bridge)continue
       const j=rows[id][0]
       edge(j.i,id,0,j.s,cityCost(p,roads[id].points[0]))
     }
   }
 }
 attach(first,from,start);attach(last,to,end)
 if(start&&start.id===end?.id)adj[first].push({i:last,id:start.id,start:start.s,end:end.s,d:abs(end.s-start.s)})
 const dist=new Float64Array(adj.length).fill(Infinity),done=new Uint8Array(adj.length)
 const parent=new Int16Array(adj.length),via=new Array(adj.length)
 dist[first]=0
 for(;;){
   let k=-1,least=Infinity
   for(let i=0;i<adj.length;i++)if(!done[i]&&dist[i]<least){k=i;least=dist[i]}
   if(k<0)return null
   if(k===last)break
   done[k]=1
   for(const road of adj[k])if(least+road.d<dist[road.i]){
     dist[road.i]=least+road.d;parent[road.i]=k;via[road.i]=road
   }
 }
 const legs=[]
 for(let k=last;k!==first;k=parent[k])legs.push(via[k])
 legs.reverse()
 const points=[{x:from.x,z:from.z}]
 if(!start)points.push(...gridPath(from,roads[legs[0].id].points[0]))
 for(const leg of legs){
   const road=roads[leg.id],sign=leg.end<leg.start?-1:1
   points.push(riverSample(road,leg.start))
   // Interpolate a centreline sample about every 12 m. Even a short leg
   // includes both ends so bridge ramps and feeder turns stay connected.
   for(let s=leg.start+12*sign;sign*(leg.end-s)>0;s+=12*sign)points.push(riverSample(road,s))
   points.push(riverSample(road,leg.end))
 }
 if(!end)points.push(...gridPath(to,roads[legs.at(-1).id].points[0]).reverse())
 points.push({x:to.x,z:to.z})
 let length=0
 for(let i=1;i<points.length;i++)length+=hypot(points[i].x-points[i-1].x,points[i].z-points[i-1].z)
 return {points,length}
}

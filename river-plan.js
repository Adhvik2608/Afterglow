// Aurora Reach. Metres, north is -Z. Terrain, the actual driving surface,
// the map and the traffic planner all sample this same centreline network.
const {sin,cos,atan2,hypot,min,max,abs,PI,floor}=Math
const clamp=(x,a,b)=>min(b,max(a,x))
const smooth=t=>{t=clamp(t,0,1);return t*t*(3-2*t)}
export const inRiver=(x,z)=>x>6611.5&&x<9950&&abs(z)<6550&&!(x<7040&&z>-55&&z<248)
export const channel=z=>8180+258*sin(z*.00152)+115*sin(z*.00379)+57*sin(z*.0069+.2)
export const bankX=(z,side)=>channel(z)+side*(115+32*sin(z*.0041+1.2)+22*cos(z*.0083)+18*sin(z*.0027+side*1.2))
const shoreDistance=(x,z)=>x<channel(z)?bankX(z,-1)-x:x-bankX(z,1)
function level(x,z){
 const rim=smooth((x-6611.5)/187)
 return rim*(3.8+.93*sin(.0037*x+.002*z)+1.17*sin(.0056*z-.0011*x)+
   (.28+.72*smooth((x-8700)/560))*7.2*smooth((x-8500)/950)*(.76+.63*sin(.0062*z+.004*x)))
}
export function riverLand(x,z,original){
 if(!inRiver(x,z))return original
 const inlet=smooth(max(x-7040,-55-z,z-248)/64)
 const edge=inlet*smooth((6550-abs(z))/245)*smooth((9950-x)/211)
 const r=shoreDistance(x,z)
 const h=-.92+(level(x,z)+.92)*smooth((r+8)/41)
 const bluff=28*smooth((x-9560)/400)*(.66+.23*cos(z*.023)+.29*sin(.025*x+.015*z))
 return original+edge*(h+bluff-original)
}
function spine(z,i){
 switch(i){
  case 0:return 7070+228*smooth((790-abs(z))/600)+122*sin(z*.0037)+114*sin(z*.0018-1.6)+61*sin(z*.0092)
  case 1:return bankX(z,-1)-120-66*sin(z*.0043-.62)
  case 2:return bankX(z,1)+129+72*sin(z*.0038+.54)
  default:return 9250+166*sin(z*.0042+2.1)+82*sin(z*.0081+1.5)
 }
}
const levels=[-6072,-5016,-3828,-3168,-2112,-1320,-660,0,792,1584,2640,3300,4620,5412,6072]
function lateral(x,i){
 const t=x-6611.5
 if(i===7)return -132*(1-smooth((t-395)/500))+57*sin((t-400)*.003)*smooth(t/650)-24*sin(t*.008)*smooth(t/320)
 return levels[i]+(116*sin(t*.0029+i*2.35)+47*sin(t*.0062+i)+38*sin(t*.0016-i*2))*smooth(t/390)
}
function viaduct(x,z){
 const distance=shoreDistance(x,z)
 return (8.8+2.4*cos(z*.002))*smooth((54-distance)/133)
}
let network,junctions,lotBins
const roadBins=new Map()
const cell=(x,z)=>floor(x/96)+512*floor(z/96)
function addBin(map,x,z,value){
 const key=cell(x,z)
 let bin=map.get(key)
 if(!bin)map.set(key,bin=[])
 bin.push(value)
}
function samplePoint(road,p,q,part,offset,out){
 const dx=q.x-p.x,dz=q.z-p.z,length=q.s-p.s
 out.a=atan2(dx,-dz);out.x=p.x+dx*part-dz/length*offset
 out.z=p.z+dz*part+dx/length*offset
 out.y=p.y+(q.y-p.y)*part
 return out
}
export function riverSample(road,s,offset=0,out={}){
 const points=road.points
 let l=0,r=points.length-1
 while(l+1<r){
   const j=(l+r)>>>1
   if(points[j].s<=s)l=j
   else r=j
 }
 return samplePoint(road,points[l],points[r],clamp((s-points[l].s)/(points[r].s-points[l].s),0,1),offset,out)
}
function at(road,value,axis){
 const p=road.points
 let l=0,r=p.length-1
 while(l+1<r){const m=(l+r)>>>1;if(p[m][axis]<value)l=m;else r=m}
 const u=(value-p[l][axis])/(p[r][axis]-p[l][axis])
 return p[l].s+(p[r].s-p[l].s)*u
}
function init(){
 if(network)return
 network=[];junctions=[]
 for(let i=0;i<4+levels.length;i++){
   const along=i<4,points=[],width=along?(i===1||i===2?18:14):(i===11?22:16)
   const from=along?-6240:6611.5,to=along?6240:9540
   let prev=null,s=0
   const steps=Math.ceil((to-from)/9)
   for(let k=0;k<=steps;k++){
     const value=from+k*(to-from)/steps
     const x=along?spine(value,i):value,z=along?value:lateral(value,i-4)
     const y=level(x,z)+.138+.17*smooth((x-8540)/405)+(along?0:viaduct(x,z))
     if(prev)s+=hypot(x-prev.x,z-prev.z)
     const p={x,z,s,y}
     if(prev){
       const segment={p:prev,q:p,width,id:i}
       for(let u=floor((min(prev.x,x)-21)/96);u<=floor((max(prev.x,x)+21)/96);u++)
       for(let v=floor((min(prev.z,z)-21)/96);v<=floor((max(prev.z,z)+21)/96);v++)
         addBin(roadBins,u*96,v*96,segment)
     }
     points.push(p);prev=p
   }
   network.push({id:i,points,width,length:s})
 }
 for(let k=0;k<levels.length;k++)for(let i=0;i<4;i++){
   let z=levels[k],x=spine(z,i)
   for(let n=0;n<15;n++){z=lateral(x,k);x=spine(z,i)}
   const cross=k+4
   junctions.push({x,z,road:i,cross,y:level(x,z)+.14,s:at(network[i],z,'z'),t:at(network[cross],x,'x')})
 }
}
export function riverRoads(){init();return network}
export function riverJunctions(){init();return junctions}
export function riverSignal(j,time,along){
 const phase=(time+7*j.road+11*j.cross+(along?0:16))%32
 return phase<12.8?2:phase<15?1:0
}
export function nearRiverRoad(x,z,out={}){
 init()
 const bin=roadBins.get(cell(x,z))
 out.id=-1;out.distance=Infinity;out.edge=Infinity
 if(!bin)return out
 for(let i=0;i<bin.length;i++){
   const b=bin[i],p=b.p,q=b.q,dx=q.x-p.x,dz=q.z-p.z,len=q.s-p.s
   const t=clamp(((x-p.x)*dx+(z-p.z)*dz)/(len*len),0,1)
   const distance=hypot(x-p.x-t*dx,z-p.z-t*dz),edge=distance-b.width*.5
   if(edge>out.edge)continue
   out.edge=edge;out.id=b.id;out.distance=distance;out.s=p.s+t*len;out.y=p.y+(q.y-p.y)*t
 }
 return out
}
const probe={}
export function riverFloor(x,z,ground,y=Infinity){
 const q=nearRiverRoad(x,z,probe)
 if(q.edge>2.2||y<q.y-.82&&q.y-ground>.78)return ground
 return q.y+(q.edge>0?.135:0)
}
export function riverSpeedway(x,z){return inRiver(x,z)&&nearRiverRoad(x,z,probe).edge<.4}
export function bridgeMid(road){
 let z=levels[road.id-4],x=0
 for(let n=0;n<8;n++){x=channel(z);z=lateral(x,road.id-4)}
 return at(road,x,'x')
}
export const riverStops=[
 ['Prism Bridge',11,-226,'Run east across the illuminated cable stays to the towers of Aurora Reach.'],
 ['The Narrows',1,1250,'Follow the winding western bank north and south.'],
 ['Glasswater Quay',2,-1950,'A riverside boulevard below the financial skyline.'],
 ['North Arc',5,-199,'Drive through steel arches above the northern estuary.'],
 ['Cinder Hills',3,3300,'Climb a twisting hillside road overlooking the east bank.'],
 ['Saffron Viaduct',14,-220,'Cross the tidal gardens on the warm southern span.'],
 ['Westbound',11,-1430,'Return west to the original coastal district.']
].map(([name,id,offset,blurb],i)=>{
 const road=riverRoads()[id],rev=i===6
 const s=id<4?at(road,offset,'z'):bridgeMid(road)+offset
 const p=riverSample(road,s,rev?-3.3:3.3)
 return {...p,a:p.a+(rev?PI:0),name,id:11000+i,kind:6,r:14,river:true,blurb}
})
function hash(n){
 n=Math.imul(n^n>>>16,0x7feb352d);n=Math.imul(n^n>>>15,0x846ca68b)
 return (n^n>>>16)>>>0
}
function lots(){
 if(lotBins)return
 lotBins=new Map()
 for(const road of riverRoads()){
   const spine=road.id<4
   for(let k=0,s=42;s<road.length-35;k++,s+=49+hash(k+811*road.id)%37){
     for(let sign=-1;sign<=1;sign+=2){
       const seed=hash(77+road.id*40000+k*2+sign),w=18+seed%17,d=16+(seed>>>7)%21
       const place=riverSample(road,s,sign*(road.width*.5+9.8+d*.5+(seed%7)))
       const {x,z,a}=place
       if(!inRiver(x,z)||shoreDistance(x,z)<d*.74+31||x<6670||x>9500||abs(z)>6150)continue
       if(junctions.some(j=>hypot(j.x-x,j.z-z)<83))continue
       if(nearRiverRoad(x,z,probe).edge<d*.55+6)continue
       const ridge=spine&&road.id===3,core=max(0,1-abs(z)/1060),harbour=abs(x-channel(z))<570
       const density=core>.5?.97:harbour?.84:ridge?.53:.7
       if((seed>>>12)%100>=density*100)continue
       const tall=harbour&&seed%5!==0
       const h=ridge?8+seed%23:tall?28+(seed>>>16)%73+core*(27+(seed>>>8)%90):8+(seed>>>6)%42
       let overlap=false
       for(const b of riverTowers(x,z,56))if(hypot(x-b.x,z-b.z)<.51*(hypot(w,d)+hypot(b.w,b.d))+2)overlap=true
       if(overlap)continue
       const tower={x,z,y:level(x,z),a:-a-sign*PI/2,w,d,h,seed,kind:(seed>>>5)%5,id:500000+road.id*4000+k*2+(sign>0?1:0)}
       addBin(lotBins,x,z,tower)
     }
   }
 }
}
// Select a kerbside parking position at a river entrance without snapping
// to the original grid, which has no relationship to these curved streets.
export function riverParking(x,z){
 let d2=Infinity,r,s
 for(const path of riverRoads())for(const p of path.points){
   const d=(p.x-x)**2+(p.z-z)**2
   if(d<d2){d2=d;r=path;s=p.s}
 }
 const p=riverSample(r,s),side=(x-p.x)*cos(p.a)+(z-p.z)*sin(p.a)>0?1:-1
 const result=riverSample(r,s,(r.width/2-1.68)*side)
 if(side<0)result.a+=PI
 return result
}
export function riverTowers(x,z,radius){
 lots()
 const result=[]
 for(let u=floor((x-radius)/96);u<=floor((x+radius)/96);u++)for(let v=floor((z-radius)/96);v<=floor((z+radius)/96);v++){
   const bin=lotBins.get(u+512*v)
   if(bin)for(const item of bin)if((item.x-x)**2+(item.z-z)**2<=radius*radius)result.push(item)
 }
 return result
}

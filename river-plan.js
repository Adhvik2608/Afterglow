// Aurora Reach. Metres, north is -Z. Terrain, the actual driving surface,
// the map and the traffic planner all sample this same centreline network.
const {sin,cos,atan2,hypot,min,max,abs,PI,floor}=Math
const clamp=(x,a,b)=>min(b,max(a,x))
const smooth=t=>{t=clamp(t,0,1);return t*t*(3-2*t)}
export const inRiver=(x,z)=>x>6611.5&&x<20700&&abs(z)<6550&&!(x<7040&&z>-55&&z<248)
export const channel=z=>8180+258*sin(z*.00152)+115*sin(z*.00379)+57*sin(z*.0069+.2)
export const bankX=(z,side)=>channel(z)+side*(115+32*sin(z*.0041+1.2)+22*cos(z*.0083)+18*sin(z*.0027+side*1.2))
const shoreDistance=(x,z)=>x<channel(z)?bankX(z,-1)-x:x-bankX(z,1)
function level(x,z){
 const rim=smooth((x-6611.5)/187)
 const old=rim*(3.8+.93*sin(.0037*x+.002*z)+1.17*sin(.0056*z-.0011*x)+
   (.28+.72*smooth((x-8700)/560))*7.2*smooth((x-8500)/950)*(.76+.63*sin(.0062*z+.004*x)))
 if(x<9400)return old
 // Long alpine grades, broad low marshes, a basalt plateau and eastern dunes.
 const ridge=46*smooth((-z-780)/3500)*(.69+.27*cos(.002*x+.0009*z))
 const dune=14*smooth((z-1950)/3000)*(.75+.25*sin(.004*x+.001*z))
 const hill=6*sin(.0017*x+.001*z)*sin(.0024*z-.001*x)+3*cos(.0036*x-.0022*z)
 const plateau=22*smooth((1950-abs(x-16550))/1560)
 return old+(12+ridge+dune+hill+plateau-old)*smooth((x-9400)/1150)
}
export function riverLand(x,z,original){
 if(!inRiver(x,z))return original
 const inlet=smooth(max(x-7040,-55-z,z-248)/64)
 const edge=inlet*smooth((6550-abs(z))/245)*smooth((20700-x)/211)
 const r=shoreDistance(x,z)
 const h=-.92+(level(x,z)+.92)*smooth((r+8)/41)
 const bluff=28*smooth((x-20280)/400)*(.66+.23*cos(z*.023)+.29*sin(.025*x+.015*z))
 let terrain=h+bluff
 if(x>9380&&x<20460){
   // Shallow cuttings keep both verges clear even on banked mountain roads.
   const q=nearRiverRoad(x,z,landProbe)
   if(q.edge<11)terrain+=(Math.min(terrain,q.y-.18)-terrain)*smooth((11-q.edge)/3)
   if(x>10400&&q.edge>=10){
     const basin=sin(x*.009+z*.003)*cos(z*.007-x*.002)
     const wetland=smooth((1750-abs(z-2180))/770)*smooth((x-10400)/690)
     terrain+=(-.92-terrain)*wetland*smooth((basin-.14)/.44)*smooth((q.edge-10)/40)
   }
 }
 return original+edge*(terrain-original)
}
const landProbe={}
const eastCount=29, eastFirst=19, crossFirst=eastFirst+eastCount
function spine(z,i){
 if(i>=eastFirst){
   const n=i-eastFirst
   return 9840+n*365+77*sin(z*.00215+n*1.39)+32*cos(z*.0051+n*3.23)+17*sin(z*.0091+n*2.5)
 }
 switch(i){
  case 0:return 7070+228*smooth((790-abs(z))/600)+122*sin(z*.0037)+114*sin(z*.0018-1.6)+61*sin(z*.0092)
  case 1:return bankX(z,-1)-120-66*sin(z*.0043-.62)
  case 2:return bankX(z,1)+129+72*sin(z*.0038+.54)
  default:return 9250+166*sin(z*.0042+2.1)+82*sin(z*.0081+1.5)
 }
}
const levels=[-6072,-5016,-3828,-3168,-2112,-1320,-660,0,792,1584,2640,3300,4620,5412,6072]
function lateral(x,i){
 if(i>=levels.length){
   const k=i-levels.length
   return (lateral(x,k)+lateral(x,k+1))*.5
 }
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
 for(let i=0;i<crossFirst+levels.length-1;i++){
   const along=i<4||i>=eastFirst&&i<crossFirst,bridge=i>=4&&i<eastFirst
   const points=[],width=along?(i===1||i===2||i>=eastFirst&&i%5===0?18:14):(i===11?22:bridge?16:13)
   const from=along?-6240:bridge?6611.5:9630,to=along?6240:20320
   const row=bridge?i-4:levels.length+i-crossFirst
   let prev=null,s=0
   const steps=Math.ceil((to-from)/9)
   for(let k=0;k<=steps;k++){
     const value=from+k*(to-from)/steps
     const x=along?spine(value,i):value,z=along?value:lateral(value,row)
     const y=level(x,z)+.138+.17*smooth((x-8540)/405)+(bridge?viaduct(x,z):0)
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
   network.push({id:i,points,width,length:s,along,bridge,row})
 }
 // Intersect the actual polylines, not just the analytical curves.
 for(const across of network)if(!across.along)for(const line of network)if(line.along&&(across.bridge||line.id>=eastFirst)){
   let z=across.points[0].z,x=spine(z,line.id),s,t
   const p={}
   for(let n=0;n<26;n++){
     t=at(across,x,'x');z=riverSample(across,t,0,p).z
     s=at(line,z,'z')
     const prior=x;x=riverSample(line,s,0,p).x
     if(abs(x-prior)<.000001)break
   }
   junctions.push({x,z,road:line.id,cross:across.id,y:p.y,s,t})
 }
 // Match heights on both approaches across the full junction. Ease back
 // into the natural grade outside the turn instead of stepping between roads.
 for(const j of junctions)if(j.road>=eastFirst){
   for(const [id,s] of [[j.road,j.s],[j.cross,j.t]]){
     const r=network[id],pts=r.points
     let k=max(0,floor(s/r.length*(pts.length-1))-15)
     while(k>0&&pts[k].s>s-85)k--
     for(;k<pts.length&&pts[k].s<s+85;k++){
       const p=pts[k],m=smooth((abs(p.s-s)-24)/60)
       if(m<1)p.y=j.y+(p.y-j.y)*m
     }
   }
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
 if(y<q.y-.82&&q.y-ground>.78)return ground
 if(q.edge>2.2){
   if(x>9430&&q.edge<7.2)return q.y+.135+(ground-q.y-.135)*smooth((q.edge-2.2)/5)
   return ground
 }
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
const reachNames=[
 'Frostline','Cloudbreak','Silver Pines','Alpine Radio','East Summit',
 'Lantern Bay','Iris Vale','Northstar','Cobalt Ridge','Nova Heights',
 'Glasswater','Prism Park','Helix Central','Voltage Hill','Sunwire',
 'Tidal Steps','Floodlight','Lotus Marsh','Mirror Basin','Rain Gardens',
 'Amber Sound','Saffron Sands','Kiln Row','Solar Fields','Daybreak'
]
export function reachIndex(x,z){
 return clamp(floor((x-6611.5)*5/14088.5),0,4)+5*clamp(floor((z+6550)/2620),0,4)
}
export const reachDistricts=reachNames.map((name,i)=>{
 const road=riverRoads()[[5,8,11,14,17][floor(i/5)]]
 let s=at(road,[7530,10700,13400,16350,19350][i%5],'x')
 for(const j of junctions)if(j.cross===road.id&&abs(j.t-s)<55)s=j.t+57
 const p=riverSample(road,s,3.3)
 return {...p,s,roadId:road.id,name,id:11007+i,kind:6,r:14,river:true,
   blurb:['Climb the northern switchbacks.','Follow the ridge lights.','Cut through the neon skyline.','Cross the flooded gardens.','Race the southern dunes.'][floor(i/5)]+' Press J while driving for night runs.'}
})
riverStops.push(...reachDistricts)
function hash(n){
 n=Math.imul(n^n>>>16,0x7feb352d);n=Math.imul(n^n>>>15,0x846ca68b)
 return (n^n>>>16)>>>0
}
function lots(){
 if(lotBins)return
 lotBins=new Map()
 for(const road of riverRoads()){
   const spine=road.along,crossings=junctions.filter(j=>j.road===road.id||j.cross===road.id)
   for(let k=0,s=42;s<road.length-35;k++,s+=49+hash(k+811*road.id)%37){
     for(let sign=-1;sign<=1;sign+=2){
       const seed=hash(77+road.id*40000+k*2+sign),w=18+seed%17,d=16+(seed>>>7)%21
       const place=riverSample(road,s,sign*(road.width*.5+9.8+d*.5+(seed%7)))
       const {x,z,a}=place
       if(!inRiver(x,z)||shoreDistance(x,z)<d*.74+31||x<6670||x>20360||abs(z)>6150)continue
       if(crossings.some(j=>(j.x-x)**2+(j.z-z)**2<83**2))continue
       if(nearRiverRoad(x,z,probe).edge<d*.55+6)continue
       if(x>9650&&riverLand(x,z,0)<level(x,z)-1.5)continue
       const ridge=spine&&road.id===3,core=max(0,1-abs(z)/1060),harbour=abs(x-channel(z))<570
       const east=x>9560,hub=east&&abs(z)<1550&&abs(x-13700)<2090
       const density=east?(hub?.97:z< -3400?.29:z>3540?.42:abs(z-2180)<1040?.37:.75):core>.5?.97:harbour?.84:ridge?.53:.7
       if((seed>>>12)%100>=density*100)continue
       const tall=(harbour||hub||east&&x>17700&&abs(z)<1600)&&seed%5!==0
       const h=east&&abs(z)>3400?7+seed%17:ridge?8+seed%23:tall?28+(seed>>>16)%73+core*(27+(seed>>>8)%90):8+(seed>>>6)%42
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
 for(const path of riverRoads()){
   const pts=path.points,axis=path.along?'z':'x',v=path.along?z:x
   const i=Math.round(clamp((v-pts[0][axis])/(pts.at(-1)[axis]-pts[0][axis]),0,1)*(pts.length-1))
   for(let k=max(0,i-8);k<=min(pts.length-1,i+8);k++){
   const p=pts[k]
   const d=(p.x-x)**2+(p.z-z)**2
   if(d<d2){d2=d;r=path;s=p.s}
 }}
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

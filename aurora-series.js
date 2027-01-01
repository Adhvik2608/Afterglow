import {riverLand,nearRiverRoad,reachDistricts,riverRoads,riverSample,riverJunctions} from './river-plan.js'
const kinds=['Trial','Street race','Glass courier','Charge run','Drift sprint']
const tips=['Beat the clock through the illuminated gates.','Beat the coral car. Save boost for the straights.','Deliver the glass intact. Hard impacts cost 3 seconds.','Cross within 4 m of gate centre to recharge boost.','Slide through bends to cut up to 15% off your time.']
export const chapters=[
 ['Dead air','Mika lost the summit signal. Carry her recording down from the peaks.'],
 ['The relay','Oren has five ridge transmitters ready. Bring each one back online.'],
 ['Midnight frequency','A rival crew is closing in on the downtown station. Keep the music live.'],
 ['Undertow','Floodwater cut the power. Get the backup cells across the marsh.'],
 ['First light','One last transmission from the dunes. Reach the coast before sunrise.']
]
const titles=['Cold Start','Thin Air','Crystal Line','White Noise','Glacier Slide','Run the Lights','Night Ferry','True North','Electric Blue','Last Ascent','High Wire','Static Bloom','Rush Hour','Current Affairs','Overdrive','Breakwater','Power Surge','Blue Lotus','Double Take','After Rain','Honeycomb','Sandstorm','Kiln Fire','Solar Flare','Daybreak Express']
const {ceil,round,hypot,max,abs}=Math
function build(d,i){
 const row=i/5|0,col=i%5,type=(row+col)%5
 const road=riverRoads()[d.roadId],dir=col===4||col===3&&row%2?-1:1
 const path=[],gates=[],line=[]
 // Arc length sampling includes each turn apex, so the HUD and the
 // time trial always use the same physical gate on the road.
 function run(r,s,end){
  const n=ceil(abs(end-s)/(i===24?107:79))
  const sign=Math.sign(end-s),steps=ceil(abs(end-s)/5)
  for(let k=line.length?1:0;k<=steps;k++){
    const p=riverSample(r,s+(end-s)*k/steps,-sign*2.9)
    line.push({x:p.x,z:p.z})
  }
  for(let k=gates.length?1:0;k<=n;k++){
   const p=riverSample(r,s+(end-s)*k/n)
   if(end<s)p.a+=Math.PI
   path.push(p.x,p.z);gates.push({...p,width:r.width})
  }
 }
 const first=530+row*110+col*74
 if((i%3===0||i%4===1)&&i!==24){
   const turns=riverJunctions().filter(j=>j.cross===road.id&&(j.t-d.s)*dir>340)
   const j=turns.sort((a,b)=>abs(a.t-d.s-first*dir)-abs(b.t-d.s-first*dir))[0]
   run(road,d.s,j.t)
   const r=riverRoads()[j.road],last=j.s+(row<2||row===2&&i%2?1:-1)*(690+row*156+col*120)
   run(r,j.s,last)
 }else run(road,d.s,d.s+dir*(i===24?6850:1400+row*310+col*190))
 // Smooth a few metres of the offset racing line through each intersection.
 for(let pass=0;pass<3;pass++){
   const raw=line.slice()
   for(let k=1;k<raw.length-1;k++)line[k]={x:(raw[k-1].x+raw[k].x*2+raw[k+1].x)*.25,z:(raw[k-1].z+raw[k].z*2+raw[k+1].z)*.25}
 }
 line[0].s=0
 for(let k=1;k<line.length;k++)line[k].s=line[k-1].s+hypot(line[k].x-line[k-1].x,line[k].z-line[k-1].z)
 let length=0
 for(let k=1;k<gates.length;k++)length+=hypot(gates[k].x-gates[k-1].x,gates[k].z-gates[k-1].z)
 const gold=round(5+length/(32+row*1.5+type)+(gates.some((p,k)=>k&&Math.cos(p.a-gates[k-1].a)<.7)?5:0))
 let distance=0
 gates[0].s=0
 for(let k=1;k<gates.length;k++){
   const p=gates[k],q=gates[k-1],next=gates[k+1]
   distance+=hypot(p.x-q.x,p.z-q.z)
   p.s=distance;p.split=gold*distance/length
   if(next){
     const angle=Math.atan2(next.x-p.x,p.z-next.z)-Math.atan2(p.x-q.x,q.z-p.z)
     if(Math.cos(angle)<.79){
       p.turn=Math.sin(angle)>0?'RIGHT':'LEFT'
       // Leave bridge junctions alone. The alternate line cuts a dry
       // inside shoulder, with a minimum clearance to the normal gate.
       if(p.x>9600){
         const a=Math.atan2(p.x-q.x,q.z-p.z),b=Math.atan2(next.x-p.x,p.z-next.z)
         const x=p.x+18*(Math.sin(b)-Math.sin(a)),z=p.z+18*(Math.cos(a)-Math.cos(b)),y=riverLand(x,z,0)
         if(y>1&&abs(y-p.y)<1.4&&nearRiverRoad(x,z).edge>3&&hypot(x-p.x,z-p.z)>18)
           p.cut={x,z,y,width:10,a:Math.atan2(Math.sin(a)+Math.sin(b),Math.cos(a)+Math.cos(b)),bonus:true}
       }
     }
   }
 }
 return {line,name:titles[i],district:d.name,kind:kinds[type],tip:tips[type],gold,path,gates,aurora:true,chapter:row,
         km:(length/1000).toFixed(1),cash:500*(5+row+round(length/730)),interval:max(.35,ceil(gold*2.36/31.8)/10)}
}
export const series=reachDistricts.map(build)

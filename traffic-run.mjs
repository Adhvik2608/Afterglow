// Reproducible 90-second Broadway observation. Occupancies count individual
// adjacent pair episodes once, even if the cars linger in the same place.
import {lightPhase,halfCycle} from './street-signals.js'
import {createDrive} from './roam-drive.js'
import {missionMode} from './sandbox.js'
const {round,abs,sin,cos,max,hypot}=Math
export function observe(density,clock){
 const {g,step}=createDrive('racer',{assist:'partial'})
 missionMode(g,'Cruise');Object.assign(g,{density,qualityLevel:2,rain:clock==='Storm'?1:0,clock});g.resetStreet()
 const dt=1/60,input=new Set(),noop=()=>{},seen=new Set(),pairs=new Set(),stopped=new Set()
 let harsh=0,instant=0,near=0,overlap=0,entries=0,meters=0,high=0,stops=0,speed=0,exposure=0,red=0,stuck=0
 const o=g.traffic.map(c=>({x:c.x,z:c.z,a:c.a,v:c.v,d:c.dir,wait:0}))
 for(let t=0;t<5400;t++){
   step(dt,input,noop)
   for(let i=0;i<g.count;i++){
     const c=g.traffic[i],p=o[i],dist=hypot(c.x-p.x,c.z-p.z)
     if(dist<3&&hypot(c.x-g.x,c.z-g.z)<160){
       const acc=(c.v-p.v)/dt
       if(acc< -12)harsh++
       if(abs(c.a-p.a)>dt*2.1&&p.v>4)instant++
       high=max(high,-acc)
       const vertical=p.d%2===0,last=vertical?p.z:p.x,now=vertical?c.z:c.x
       const center=round(last/132)*132
       if(abs(now-center)<14.35&&abs(last-center)>=14.35){
         entries++
         if(lightPhase(g.time,vertical,p.x,p.z)>halfCycle+.85)red++
       }
       meters+=dist;speed+=c.v;exposure++
       if(c.v<.4){
         p.wait+=dt
         if(!stopped.has(i)){stops++;stopped.add(i)}
         if(p.wait>=20&&p.wait-dt<20)stuck++
       }else{stopped.delete(i);p.wait=0}
       if(t%6===0)for(let j=0;j<i;j++){
         const b=g.traffic[j],d=(c.x-b.x)**2+(c.z-b.z)**2,k=60*i+j
         if(d<4.5**2){if(!seen.has(k)){near++;seen.add(k)}}else seen.delete(k)
         if(d<2.6**2){if(!pairs.has(k)){overlap++;pairs.add(k)}}else pairs.delete(k)
       }
     }else p.wait=0
     p.x=c.x;p.z=c.z;p.v=c.v;p.d=c.dir;p.a=c.a
   }
 }
 g.activity.dispose()
 return {density,clock,entries,red,stops,stuck,near,overlap,meters:round(meters),meanKmh:+(speed/exposure*3.6).toFixed(1),exposure,brakingOver12:harsh,peakBraking:+high.toFixed(2),abruptYaw:instant}
}
for(const clock of ['Day','Storm'])for(const density of [56,100])console.log(JSON.stringify(observe(density,clock)))

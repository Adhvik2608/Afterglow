// Pass IDs are topologically ordered. CONTACT stages blob shadows and tyre
// effects for the opaque draw. SHAFT is fused into the same depth-tested scene.
// The screen rain pass follows resolve to preserve fine streaks under DRS.
export const CONTACT=1,MIRROR=2,OPAQUE=4,SHAFT=8,SPRAY=16,GLOW=32,RESOLVE=64,RAIN=128,PRESENT=256,PIXEL=512
export const dependencies=new Uint16Array([0,CONTACT,0,OPAQUE,CONTACT|OPAQUE,OPAQUE,OPAQUE,RESOLVE,RESOLVE,0])
export function schedule(p,q){
 if(p>=17)return PIXEL
 let mask=PRESENT
 if(p<=15)mask|=CONTACT
 if(p<=5&&q.mirror)mask|=MIRROR
 if(p<=7&&q.floodlights&&q.volumetric)mask|=SHAFT
 if(p<=4&&q.sprayCap)mask|=SPRAY
 if(p<=9&&q.bloom)mask|=GLOW
 if(p<=6&&q.drops)mask|=RAIN
 for(let i=8;i>=0;i--)if(mask&1<<i)mask|=dependencies[i]
 return mask
}
function budget(draws,instances,mib){return Object.freeze({draws,instances,bytes:mib*1048576})}
export const profiles=Object.freeze({
 eco:budget(155,4608,92),mp:budget(196,6400,128),
 balanced:budget(248,7800,160),showcase:budget(620,10600,224)
})
// CPU wall time covers JS simulation and render submission. It never waits
// for the GPU. The traffic governor uses a separate clock from frame pacing.
export class CpuMonitor{
 constructor(){this.bins=new Uint16Array(101);this.samples=new Uint8Array(120);this.clear()}
 clear(){
  this.count=this.index=this.p95=this.pressure=this.good=this.sim=this.submit=this.frames=0
  this.bins.fill(0)
 }
 push(sim,submit,budget){
  this.sim+=.1*(sim-this.sim);this.submit+=.1*(submit-this.submit)
  const i=this.index,bin=Math.min(100,Math.round(sim+submit))
  if(this.count===120)this.bins[this.samples[i]]--
  else this.count++
  this.samples[i]=bin;this.bins[bin]++;this.index=(i+1)%120
  if(++this.frames<30)return
  this.frames=0
  let n=Math.ceil(this.count*.95)
  for(let j=0;j<=100;j++)if((n-=this.bins[j])<=0){this.p95=j;break}
  if(this.p95>budget*.79){this.good=0;this.pressure=Math.min(3,this.pressure+1)}
  else if(this.p95<budget*.51&&++this.good>=5){this.pressure=Math.max(0,this.pressure-1);this.good=0}
  else if(this.p95>=budget*.51)this.good=0
 }
}

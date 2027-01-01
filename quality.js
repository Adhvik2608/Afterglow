import {schedule,profiles,GLOW,MIRROR,SHAFT} from './graph.js'
import {tiers} from './budgets.js'
// Hardware hints are evaluated locally once. No identifying information leaves the page.
export class Quality {
 constructor(gl,requested,hasTouch){
  let r=''
  try{const ext=gl?.getExtension('WEBGL_debug_renderer_info');if(ext)r=gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)||''}catch{}
  // Browsers can report an 8 GB bucket on high-memory machines too.
  const fastGPU=(navigator.hardwareConcurrency||0)>=6 && /Apple M[1-9]|GeForce RTX|Radeon RX/i.test(r)
  this.phone=!!hasTouch
  this.mobileDetail=!!hasTouch&&(navigator.hardwareConcurrency||4)>=6&&(navigator.deviceMemory||6)>=4&&!/SwiftShader|llvmpipe/i.test(r)
  this.limited=!!((navigator.hardwareConcurrency||6)<=4||((navigator.deviceMemory||16)<=8&&!fastGPU)||hasTouch||/Intel.*(UHD|HD [Gg]|HD 5)|SwiftShader|llvmpipe/i.test(r))
  this.samples=new Float64Array(120);this.bin=new Uint16Array(252)
  this.peakHeap=0; this.calls=0; this.tris=0; this.textures=0; this.geos=0
  this.p95=0;this.p99=0;this.p50=0;this.fps=0;this.index=0;this.count=0;this.total=0
  this.instances=0;this.options={};this.set(requested)
 }
 configure(settings){
   this.options=settings
   this.pacing=settings.pacing||"quality"
   this.set(settings.quality)
 }
 set(value){
   this.hold=0;this.shed=0;this.headroom=false;this.gate=0;this.refresh=16.67;this.pulse=0;this.pulses=0;this.calibrated=false
   this.profile=value==='auto'?(this.mobileDetail?'mp':this.limited?'eco':'balanced'):value
   this.limits=profiles[this.profile]||profiles.eco
   this.base=this.profile==='eco'?(this.phone?.82:.7):this.profile==='balanced'?.9:this.profile==='mp'?(this.phone?.91:.8):1
   this.scale=Math.min(this.options.resolution||1,this.p>=17?1:this.base);this.reset();this.details()
 }
 reset(){
   this.index=this.count=this.total=this.stress=this.relief=this.period=0;this.bin.fill(0)
 }
 details(){
   const tier=this.tier=tiers[this.p||1]
   this.level=this.scale<.65||this.profile==='eco'?0:this.profile==='showcase'&&this.scale>=.87?2:1
   this.target=this.profile==='eco'&&this.p<=11?30:60
   if(this.pacing==='lock')this.target=100
   if(this.pacing==='ls')this.target=this.options.cap||40
   this.budget=1000/this.target
   this.level=Math.max(0,this.level-this.shed)
   this.level=Math.min(this.level,this.options.shader??2)
   const fx=this.level>0&&this.headroom&&this.options.post!==false
   this.bloom=!!(fx&&this.options.bloom);this.volumetric=!!(fx&&this.options.volumetric)
   this.grade=!!(fx&&this.options.grade)
   this.distance=this.level===0?205:this.level===1?270:325
   this.mirror=!tier.reflection||!this.level||this.hold||this.shed?0:this.level===1?.29:.45
   if(this.options.reflections===0)this.mirror=0
   this.mirrorCadence=this.profile==='mp'?3:this.level===2?1:2
   this.reflectionSize=Math.min(tier.reflection,this.profile==='mp'||this.options.reflections===1?256:512)
   this.floodlights=this.p<=7&&this.level>0&&!this.stress
   this.sparks=Math.min(tier.sparks,this.level===0?12:this.level===1?32:56)
   this.sprayCap=Math.min(tier.spray,this.level===0?24:this.level===1?56:96)
   this.graph=schedule(this.p||1,this)
   if(!(this.graph&MIRROR))this.mirror=0
   if(!(this.graph&SHAFT))this.volumetric=false
   if(!(this.graph&GLOW))this.bloom=false
   this.callLimit=Math.min(tier.draws,this.limits.draws)
   this.sharpen=this.level>0&&this.scale<.999&&this.options.sharpen!==false&&!this.stress
   this.spray=this.level===0?4:this.level===1?8:12
   this.drops=Math.min(tier.rain,this.level===0?245:this.level===1?442:728)
 }
 stage(p){
  if(this.p===p)return
  let reset=this.p==null||((this.p>=17)!==(p>=17))
  this.p=p
  if(reset){this.scale=Math.min(this.options.resolution||1,p>=17?1:this.base);this.reset()}
  this.details()
 }
 // Sample the raw browser clock, including callbacks we skip for pacing.
 // A locked 30 Hz browser can run even the cheapest scene at only 30 fps.
 // Require a full run at a regular cadence before accepting a slow clock.
 observeFrame(delta){
   if(delta>5&&delta<19){
     this.pulses=0
     this.refresh=Math.min(this.refresh,delta+.27)
     return
   }
   const hz=Math.round(1000/delta)
   const steady=hz>=30&&hz<=55&&Math.abs(delta-1000/hz)<.32
   if(!steady){this.pulses=0;return}
   if(hz!==this.pulse){this.pulse=hz;this.pulses=0}
   if(++this.pulses===18){
     this.refresh=1000/hz
     // Drop cold-start shader stalls from the first clock estimate.
     if(!this.calibrated&&this.stress<=1&&this.count<60)this.reset()
     this.calibrated=true
   }
 }
 percentile(q){
  let k=Math.ceil(this.count*q)
  for(let i=0;i<252;i++){k-=this.bin[i];if(k<=0)return i}
  return 251
 }
 record(ms,adapt=true){
   const index=this.index,s=this.samples
   if(this.count===s.length){
    let old=s[index];this.total-=old;this.bin[Math.min(251,Math.round(old))]--
   }else this.count++
   s[index]=ms;this.bin[Math.min(251,Math.round(ms))]++
   this.index=(index+1)%s.length;this.total+=ms
   this.period+=ms
   if(this.period<950)return false
   this.period=0
   this.p50=this.percentile(.5);this.p95=this.percentile(.95);this.p99=this.percentile(.99)
   this.fps=1000*this.count/Math.max(this.total,1)
   if(performance.memory)this.peakHeap=Math.max(this.peakHeap,performance.memory.usedJSHeapSize)
   if(!adapt||this.p>16)return false
   // Quantised rAF cadence at 40 or 50 on a 60 Hz panel is a mix of 16 and 33 ms.
   const vs=Math.max(this.refresh,6)
   const over=Math.max(this.budget+5,Math.ceil((this.budget-.9)/vs)*vs+4.5)
   const stressed=this.memoryPressure||this.calls>this.callLimit||this.p95>over||this.fps<Math.min(this.target,1000/vs)*.86
   // A brief recovery must not immediately reactivate an expensive pass.
   this.hold=stressed?4:Math.max(0,this.hold-1)
   this.gate=stressed?0:this.gate+1
   const viable=this.gate>=2&&!this.hold
   this.headroom=viable
   this.stress=stressed?this.stress+1:0
   this.details()
   const jitter=this.p95-this.p50
   const quiet=jitter<=Math.max(3,vs*.26)||(this.pacing==='ls'&&jitter<=vs+1)
   this.relief=!stressed&&quiet&&this.p95<over-1?this.relief+1:0
   const floor=this.reconstruct&&!this.memoryPressure&&this.profile==='showcase'?.82:this.reconstruct&&!this.memoryPressure&&this.profile==='balanced'?.75:.35,cap=Math.min(this.options.resolution||1,this.p>=17?1:this.base)
   if(this.options.adaptive===false)return false
   // Reduce fill cost first on a consistently slow touch GPU. A single
   // compile spike cannot trigger this path. Keep the high detail assets.
   if(this.phone&&this.stress===1&&this.count>=16&&this.p50>this.budget*1.45&&
      this.level>0&&this.scale>.78&&this.calls<=this.callLimit&&!this.memoryPressure){
     this.scale=Math.max(.69,this.scale-.1)
     this.reset();this.details();return true
   }
   if(this.stress>=2&&this.level>0){
     if(this.p50>this.budget*1.5)this.scale=Math.min(cap,Math.max(floor,this.scale-.12))
     this.shed++;this.reset();this.details();return true
   }
   if(this.relief>=9&&this.shed&&this.scale>=cap-.01){
     this.shed--;this.reset();this.details();return true
   }
   let next=this.scale
   if(this.stress>=2&&this.scale>floor)next=Math.max(floor,next-(this.p50>=33?.14:.08))
   if(this.relief>=7&&this.scale<cap-.01)next=Math.min(cap,next+.06)
   if(next!==this.scale){
     this.scale=next;this.reset();this.details()
     return true
   }
   return false
 }
 info(renderer){
  const info=renderer.info
  this.tris=info.render.triangles;this.calls=info.render.calls;this.geos=info.memory.geometries;this.textures=info.memory.textures
 }
}
export class TourReport{
 constructor(){
  this.profiles=Array(21).fill('')
  this.hist=new Uint32Array(21*252)
  this.count=new Uint32Array(21)
  this.ms=new Float64Array(21)
  this.calls=new Uint32Array(21)
  this.tris=new Uint32Array(21)
  this.scale=new Float32Array(21)
  this.peak=0
 }
 push(p,ms,q){
  this.profiles[p]=!this.profiles[p]||this.profiles[p]===q.profile?q.profile:'mixed'
  this.hist[p*252+Math.min(251,Math.round(ms))]++
  this.count[p]++;this.ms[p]+=ms
  if(p<17){
   this.calls[p]=Math.max(this.calls[p],q.calls);this.tris[p]=Math.max(this.tris[p],q.tris)
  }
  this.scale[p]=this.scale[p]?Math.min(this.scale[p],q.scale):q.scale
  this.peak=Math.max(this.peak,q.peakHeap)
 }
 at(p,q){
   let i=Math.ceil(this.count[p]*q)
   for(let k=0;k<252;k++){i-=this.hist[p*252+k];if(i<=0)return k}
   return 251
 }
 save(q){
  const rows=['profile,stage,frames,fps,p50_ms,p95_ms,p99_ms,peak_webgl_calls,peak_triangles,min_scale,run_peak_js_heap_bytes']
  for(let p=20;p>0;p--)if(this.count[p])rows.push([this.profiles[p]||q.profile,'P'+p,this.count[p],(this.count[p]*1000/this.ms[p]).toFixed(1),this.at(p,.5),this.at(p,.95),this.at(p,.99),this.calls[p],this.tris[p],this.scale[p].toFixed(2),this.peak||'unavailable'].join(','))
  let a=document.createElement('a');a.href=URL.createObjectURL(new Blob([rows.join('\n')],{type:'text/csv'}));a.download='Afterglow-'+q.profile+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1500)
 }
}

// Capture just the fastest high-value gate and its approach. Fixed memory,
// independent of lap duration. No video encoding or input re-simulation.
const fields=['s','x','turn','brake','v','boosting'],stride=fields.length*8
const pre=42,post=28,frames=pre+post+1
export class Reel{
 constructor(){
   this.ring=new Float32Array(frames*stride)
   this.clip=new Float32Array(frames*stride)
   this.n=this.index=this.after=this.used=0
   this.rating=-1
 }
 record(g){
   const r=g.rush
   if(g.time<0||g.time<this.n/20)return
   const base=this.n%frames*stride
   let o=base
   for(let i=0;i<8;i++)for(let k=0;k<fields.length;k++)this.ring[o++]=+g.grid[i][fields[k]]||0
   if(this.n>=pre&&r.index>this.index){
     this.index=r.index
     const rank=300*r.grade+g.v+(g.boosting?18:0)+r.chain*4
     if(rank>this.rating){
       this.rating=rank;this.gate=r.index;this.grade=r.grade;this.gain=r.gain
       this.side=g.x>0?-1:1;this.after=post;this.used=pre+1
       for(let i=0;i<=pre;i++){
         const start=(this.n-pre+i)%frames*stride
         this.clip.set(this.ring.subarray(start,start+stride),i*stride)
       }
       this.n++;return
     }
   }
   if(this.after>0){
     this.clip.set(this.ring.subarray(base,base+stride),this.used++*stride)
     this.after--
   }
   this.n++
 }
 start(g){
   this.actor={...g,grid:g.grid.map(c=>({...c})),rush:{index:this.gate-1},
     clipSide:this.side,spark:0,hit:0,shake:0,drs:false,slip:false,ghost:null}
   this.elapsed=0
   this.step(0)
 }
 step(dt){
   this.elapsed+=dt
   // Slow the camera through the gate, then accelerate back to track speed.
   const t=this.elapsed,time=t<1.5?t:t<4.5?1.5+(t-1.5)*.4:2.7+(t-4.5)*.85
   const at=Math.min(this.used-1,time*20),i=Math.min(this.used-2,Math.floor(at))
   const a=this.actor
   let o=i*stride
   for(let j=0;j<8;j++)for(let k=0;k<fields.length;k++,o++){
     const v=this.clip[o]+(this.clip[o+stride]-this.clip[o])*(at-i)
     a.grid[j][fields[k]]=k===5?v>.5:v
   }
   Object.assign(a,a.grid[0]);a.time=time;a.clipTime=t
   a.rush.index=this.gate-(at<pre?1:0)
   return time*20<this.used-1
 }
 paint(ctx,w,h){
   const unit=Math.min(1.4,Math.max(.67,Math.min(w/1024,h/570)))
   const bar=Math.max(h*.092,36*unit)
   ctx.save();ctx.fillStyle='#050b14'
   ctx.fillRect(0,0,w,bar);ctx.fillRect(0,h-bar,w,bar)
   ctx.fillStyle='#67fff1';ctx.fillRect(0,h-bar-2,w*Math.min(1,this.elapsed/5.44),2)
   ctx.font='italic 800 '+Math.round(24*unit)+'px "Barlow Condensed"'
   ctx.textBaseline='middle'
   ctx.fillText('NEON RUSH   /   GATE '+String(this.gate).padStart(2,'0'),w*.04,bar*.5)
   ctx.fillStyle='#fff'
   ctx.fillText(this.elapsed<2.93?'VESPER BAY GP':this.grade===2?'PERFECT    +'+this.gain:this.grade?'CHARGED    +'+this.gain:'ON BOARD',w*.04,h-bar*.5)
   ctx.textAlign='right'
   ctx.fillText(Math.round(this.actor.v*3.6)+' KM/H',w*.96,h-bar*.5)
   ctx.font='700 '+Math.round(16*unit)+'px Barlow'
   ctx.fillText('BACK TO RESULTS   ×',w*.96,bar*.5)
   ctx.restore()
 }
}

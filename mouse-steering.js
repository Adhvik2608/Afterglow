// Sum physical displacement once, then evolve the wheel on fixed physics
// ticks. Browser mouse polling frequency never changes the gain.
const clamp=v=>Math.max(-1,Math.min(1,v))
export class MouseSteering {
 constructor(){this.reset()}
 reset(){
   this.pending=0;this.wheel=0;this.idle=0;this.axis=0;this.anchor=null
 }
 push(dx){
   if(Number.isFinite(dx))this.pending+=dx
 }
 // Windowed input re-anchors after UI, focus changes or cursor warps.
 windowMove(x,width){
   const from=this.anchor;this.anchor=x
   if(from!==null&&Math.abs(x-from)<=width*.32)this.push(x-from)
 }
 tick(dt,g,keys,s){
   if(!s.mouseSteering||g.walking||g.room||g.garage||g.photo||g.handOpen||
      g.netMenu||g.radial||g.director?.active||g.reel?.actor||g.auto||
      g.character?.entry||g.activity?.panel?.open||g.wheelTrip||g.finished||
      (!g.flat&&g.cameraCut)||keys.has('KeyA')||keys.has('KeyD')||
      keys.has('ArrowLeft')||keys.has('ArrowRight')||keys.touchX||keys.steer){
      this.reset();return 0
   }
   const dx=this.pending
   this.pending=0
   const gain=s.mouseSteerGain??1
   if(dx){
     this.wheel=clamp(this.wheel+dx*gain/155)
     this.idle=0
   }else{
     // Brief grace covers gaps between events. The control releases even
     // at a screen edge, with no continuing turn from a stranded cursor.
     const wait=Math.max(0,.085-this.idle)
     this.idle+=dt
     this.wheel*=Math.exp(-Math.max(0,dt-wait)*9.5)
     if(Math.abs(this.wheel)<.002)this.wheel=0
   }
   const raw=Math.max(0,Math.abs(this.wheel)-.012)/.988
   const speed=Math.max(0,Math.min(1,((g.v||0)-8)/37))
   const counter=this.wheel*(g.yawRate||0)<0
   const soft=.16+(counter?0:.38*speed)
   // Full throw remains available even at speed. The chassis applies its
   // usual steering rack filter and tyre grip limit after this curve.
   this.axis=Math.sign(this.wheel)*raw*(1-soft*(1-raw*raw))
   return this.axis
 }
}

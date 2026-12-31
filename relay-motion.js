import {encodePose,encodeFoot,encodeVehicleY} from './net-state.js'
import {request} from './live-wire.js'
const quant=(v,n)=>Math.min(n,Math.max(-n,Math.round(v||0)))
export function relayMotion(g,peers,getSeat){
 let edge=0,next=0,busy=0,retry=0,stopped=false
 function tick(now){
   const seat=getSeat(),id=g.shared?.link?.id
   if(stopped||!seat||!id||now<next||busy>=4||g.room||g.garage)return
   next=now+80
   let distance=Infinity,moving=g.walking||Math.abs(g.speed)>.18||Math.abs(g.slide)>.18
   for(const p of peers.list){
     if(!p.source||!p.show||p.fastUntil>now&&!(p.wantsUntil>now)||p.flags&8)continue
     const d=((p.walk?p.wx:p.x)-g.x)**2+((p.walk?p.wz:p.z)-g.z)**2
     distance=Math.min(distance,d)
     if(d<170**2&&(p.walk||Math.abs(p.v)>.18))moving=true
   }
   if(distance>170**2)return
   // Parallelism is capped even when requests queue behind a slow uplink.
   busy++
   const bump=g.shared.bump
   const contact=bump?.target&&now-bump.at<430&&Math.hypot(g.x-bump.row[2]*.01,g.z-bump.row[3]*.01)<20?[bump.target,...bump.row]:undefined
   next=now+Math.max(retry,contact?90:!moving?285:distance<65**2?94:distance<110**2?142:220)
   request({action:'convoy.pulse',code:seat.code,seat:seat.seat,token:seat.token,session:id,contact,uplink:edge?Math.min(700,Math.round(edge*.5)):undefined,
     frame:encodePose([],g,Math.max(1,Math.round(now))),foot:encodeFoot([],g),y:encodeVehicleY(g)||0,
     side:quant(g.slide*100,16000),turn:quant(g.yawRate*1000,5000),lift:quant(g.verticalV*100,16000)},1850)
   .then(msg=>{
     if(stopped||getSeat()!==seat)return
     const t=performance.now()
     retry=0
     const rtt=t-now
     edge=edge?edge+(rtt-edge)*(rtt<edge?.47:.08):rtt
     for(const [slot,[session,frame,foot,y,side,turn,lift,,,,hit],fromPeer] of msg.near||[]){
       const n=+slot,p=peers.list[n]
       if(!p||session!==p.source?.id)continue
       if(hit&&hit[0]===id&&hit[2]===-4-seat.seat)g.shared.applyHit([n,0,...hit.slice(1)],t)
       if(t<p.fastUntil||frame[0]<=p.motion?.last)continue
       // End-to-end travel comprises the other player's uplink, dwell at
       // the edge and our downlink. The old protocol only knew local RTT.
       const path=Number.isFinite(fromPeer)?Math.min(1200,fromPeer+edge*.5):rtt
       const sample={rtt:path,stamp:frame[0],side:side*.01,turn:turn*.001,lift:lift*.01}
       const row=[n,...frame,0]
       row[1]=p.seq
       peers.accept([row],[],t,1,[y],false,sample)
       if(foot)peers.walkers([[n,...foot]],false,true)
       p.pulses=(p.pulses||0)+1
     }
   }).catch(()=>{retry=Math.min(1800,Math.max(240,retry*2))}).finally(()=>{busy--})
 }
 return {tick,dispose(){stopped=true}}
}

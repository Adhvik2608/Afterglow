// The convoy negotiates an empty audio slot. No microphone is requested
// when connecting or when the preference changes. Never relay via HTTP.
export function proximityGain(g,p){
 if(!p?.show||!g.preferences?.voice||g.preferences.mute||g.room||g.garage||g.netMenu||p.indoor)return 0
 const d=Math.hypot((p.walk?p.wx:p.x)-g.x,(p.walk?p.wz:p.z)-g.z)
 return Number.isFinite(d)?Math.max(0,Math.min(1,(65-d)/56)):0
}
export function voiceRoom(g,links,pool){
 let track=null,epoch=0,pending=false,indicator,disposed=false
 const update=()=>{
   for(const [i,l] of links){
     const vol=proximityGain(g,pool.list[i])
     if(l.audio){
       if(l.audio.paused&&vol>0&&!l.tried){l.tried=true;l.audio.play()?.catch(()=>{})}
       l.audio.volume=vol*(g.preferences?.proximity??100)*.01
       l.audio.muted=!vol
     }
     const send=vol>0&&l.channel?.readyState==='open'?track:null
     if(l.mic&&send!==l.attached){
       l.attached=send
       l.mic.replaceTrack(send).catch(()=>{if(send&&l.attached===send)stop()})
     }
   }
 }
 function stop(){
   epoch++;pending=false
   if(track){track.enabled=false;track.stop();track=null}
   indicator?.remove();indicator=null;update()
 }
 function note(t){g.alert=t;g.alertTime=2.5}
 async function press(){
   if(pending||track){stop();return}
   if(disposed||!g.preferences?.voice||g.preferences.mute||g.room)return
   for(const l of links.values())if(l.audio?.paused)l.audio.play()?.catch(()=>{})
   if(![...links.values()].some(l=>l.mic&&l.channel?.readyState==='open'&&proximityGain(g,pool.list[l.n]))){
     note('VOICE   /   NO NEARBY DIRECT PEERS');return
   }
   const n=++epoch;pending=true
   try{
     const stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true},video:false})
     const t=stream.getAudioTracks()[0]
     if(n!==epoch||disposed||!g.preferences.voice||document.hidden){t.stop();return}
     pending=false;track=t;t.onended=stop
     indicator=document.createElement('button');indicator.textContent='●   MIC LIVE   /   STOP'
     indicator.style.cssText='position:fixed;bottom:3%;left:50%;transform:translateX(-50%);padding:8px 13px;background:#911c33;color:white;z-index:12;font:bold 14px Barlow,sans-serif'
     indicator.onclick=stop;document.body.append(indicator);update()
   }catch{if(n===epoch){stop();note('VOICE   /   MICROPHONE UNAVAILABLE')}}
 }
 function tick(){
   if((track||pending)&&(!g.preferences?.voice||g.preferences.mute||g.room||g.handOpen||g.garage||g.netMenu||!links.size))stop()
   else update()
 }
 function prepare(l,offer){
   const pc=l.pc
   if(!pc.addTransceiver||typeof Audio==='undefined')return
   pc.ontrack=ev=>{
     if(ev.track.kind!=='audio'||disposed||links.get(l.n)!==l)return
     const player=l.audio=new Audio()
     player.muted=true;player.srcObject=new MediaStream([ev.track]);player.play()?.catch(()=>{})
     update()
   }
   if(offer)l.mic=pc.addTransceiver('audio',{direction:'sendrecv'}).sender
 }
 function answer(l){
   const t=l.pc.getTransceivers?.().find(t=>t.receiver?.track?.kind==='audio')
   if(t){t.direction='sendrecv';l.mic=t.sender}
 }
 function remove(l){
   if(l.audio){l.audio.pause();l.audio.srcObject=null}
   if(l.pc)l.pc.ontrack=null
 }
 if(typeof window!=='undefined'){
   window.addEventListener('blur',stop);window.addEventListener('pagehide',stop)
   document.addEventListener('visibilitychange',stop)
 }
 return {press,stop,prepare,answer,remove,tick,dispose(){
   disposed=true;stop()
   if(typeof window!=='undefined'){
     window.removeEventListener('blur',stop);window.removeEventListener('pagehide',stop)
     document.removeEventListener('visibilitychange',stop)
   }
 }}
}

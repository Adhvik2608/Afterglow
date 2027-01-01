import {voiceRoom} from './convoy-voice.js'
import {icePath,selectedPath} from './ice-path.js'
import {request} from './live-wire.js'
import {encodePose,encodeVehicleY,encodeFoot} from './net-state.js'
const {round,min,max,abs}=Math
const clamp=(x,n)=>min(n,max(-n,round(x||0)))
const epoch=()=>1+Math.floor(Math.random()*2000000000)
const pose=[],walk=[]
export function encodeFast(g,seq){
 const f=encodePose(pose,g,seq),foot=encodeFoot(walk,g)
 const d=new DataView(new ArrayBuffer(foot?52:32))
 d.setUint32(0,seq);d.setInt32(4,f[1]);d.setInt32(8,f[2]);d.setInt32(12,encodeVehicleY(g)||0)
 d.setInt16(16,f[3]);d.setInt16(18,clamp(f[4],16000))
 d.setUint32(20,f[5]);d.setUint8(24,f[6]);d.setUint8(25,f[7])
 d.setInt16(26,clamp(100*g.slide,16000));d.setInt16(28,clamp(1000*g.yawRate,5000))
 d.setInt16(30,clamp(100*g.verticalV,16000))
 if(foot){
   d.setInt32(32,foot[0]);d.setInt32(36,foot[1]);d.setInt32(40,foot[8]||0)
   d.setInt16(44,foot[2]);d.setInt16(46,foot[3]);d.setUint16(48,foot[7])
   d.setUint8(50,foot[4]|foot[5]<<1|foot[6]<<4)
 }
 return d.buffer
}
export function decodeFast(data,pool,n,track,now){
 if(!(data instanceof ArrayBuffer)||data.byteLength!==32&&data.byteLength!==52)return false
 const d=new DataView(data),seq=d.getUint32(0),flags=d.getUint8(25)
 const p=pool.list[n]
 if(!p||seq<=p.motion?.last||seq<=track.received||flags>15||!!(flags&2)!==(data.byteLength===52))return false
 const x=d.getInt32(4),z=d.getInt32(8),y=d.getInt32(12),a=d.getInt16(16),v=d.getInt16(18)
 const slide=d.getInt16(26),yaw=d.getInt16(28),model=d.getUint8(24)
 if(abs(y)>1000000||abs(a)>3142||abs(v)>16000||abs(slide)>16000||abs(yaw)>5000||model>=64)return false
 let foot
 if(flags&2){
   const k=d.getUint8(50)
   foot=[n,d.getInt32(32),d.getInt32(36),d.getInt16(44),d.getInt16(46),k&1,(k>>1)&7,k>>4,d.getUint16(48),d.getInt32(40)]
   if(abs(foot[3])>3142||abs(foot[4])>1600||foot[6]>4||foot[7]>1||foot[8]>=500||abs(foot[9])>1000000)return false
 }
 track.received=seq;p.netSlide=slide*.01;p.netYaw=yaw*.001;p.netLift=d.getInt16(30)*.01
 pool.accept([[n,seq,x,z,a,v,d.getUint32(20)&0xffffff,model,flags,0]],[],now,1,[y],true)
 if(foot)pool.walkers([foot],true)
 return true
}
// One offerer per pair and connection generation. HTTP never blocks on ICE.
export function convoyLink(g,self,pool,onContact,seat){
 const config=icePath(seat,request)
 function inspect(l){
   l.inspectAt=performance.now()+3000
   selectedPath(l.pc).then(path=>{if(path&&links.get(l.n)===l)l.path=path})
 }
 const id=epoch(),links=new Map(),cooldown=new Map(),failures=new Map(),retired=new Map()
 const voice=g.voiceRoom=voiceRoom(g,links,pool)
 let closed=false,lastSend=0,sequence=0
 function close(n){
   const p=links.get(n)
   if(!p)return
   voice.remove(p);links.delete(n);if(!links.size)voice.stop();p.pc?.close()
 }
 function drop(p){
   if(links.get(p.n)!==p)return
   const now=performance.now(),other=pool.list[p.n]
   other.fastUntil=0;other.wantsUntil=now+1600
   close(p.n)
   if(self>p.n){retired.set(p.n,p.tag);return}
   const attempts=p.lastPacket?0:(failures.get(p.n)||0)+1
   failures.set(p.n,attempts)
   cooldown.set(p.n,now+[520,2600,9500,26000,60000][Math.min(4,attempts)])
 }
 function attach(p,ch){
   ch.binaryType='arraybuffer';p.channel=ch
   ch.onopen=()=>{p.signal=null;inspect(p)}
   ch.onmessage=e=>{
     if(links.get(p.n)!==p)return
     if(e.data?.byteLength===8&&e.data instanceof ArrayBuffer){
       const ask=new Uint32Array(e.data)
       if(ask[0]===1702&&ask[1]===id)pool.list[p.n].wantsUntil=performance.now()+820
       return
     }
     if(e.data?.byteLength===56&&e.data instanceof ArrayBuffer){
       const [mark,...row]=new Int32Array(e.data)
       const other=pool.list[p.n]
       if(mark!==1701||row[1]!==-4-self||row[0]<=0||!other.show||row[6]<160||row[6]>15000||
         Math.hypot(row[4],row[5])>1002||Math.abs(row[9])>3650||row[11]!==2||
         (other.x-row[2]*.01)**2+(other.z-row[3]*.01)**2>10**2||
         (g.x-row[2]*.01)**2+(g.z-row[3]*.01)**2>8**2)return
       onContact([p.n,0,...row],performance.now())
     }else if(decodeFast(e.data,pool,p.n,p,performance.now()))p.lastPacket=performance.now()
   }
   ch.onclose=ch.onerror=()=>drop(p)
 }
 async function initiate(n,target,tag,sdp){
   let link
   try{
     const local=self<n
     link={n,target,tag:local?epoch():tag,received:0,start:performance.now(),sent:0}
     links.set(n,link)
     const settings=await config()
     if(closed||links.get(n)!==link)return
     const pc=link.pc=new RTCPeerConnection(settings)
     link.start=performance.now()
     pc.onconnectionstatechange=()=>{
       if(links.get(n)!==link)return
       if(pc.connectionState==='failed'||pc.connectionState==='disconnected'){
         const peer=pool.list[n]
         peer.fastUntil=0;peer.wantsUntil=performance.now()+1500
         if(pc.connectionState==='failed')drop(link)
       }
     }
     voice.prepare(link,local)
     if(local)attach(link,pc.createDataChannel('road',{ordered:false,maxRetransmits:0}))
     else{
       pc.ondatachannel=e=>attach(link,e.channel)
       await pc.setRemoteDescription({type:'offer',sdp});voice.answer(link)
     }
     await pc.setLocalDescription(local?await pc.createOffer():await pc.createAnswer())
     if(pc.iceGatheringState!=='complete')await new Promise(done=>{
       const timer=setTimeout(done,3200)
       pc.onicegatheringstatechange=()=>{if(pc.iceGatheringState==='complete'){clearTimeout(timer);done()}}
     })
     if(closed||links.get(n)!==link)return
     const desc=pc.localDescription.sdp
     if(desc.length>7700)return drop(link)
     if(link.channel?.readyState!=='open')link.signal=[n,target,link.tag,desc]
   }catch{if(link)drop(link);else cooldown.set(n,performance.now()+30000)}
 }
 function receive(rows=[],now){
   const nearby=[]
   for(const row of rows){
     const [n,session,name,slide,yaw]=row,p=pool.list[n]
     if(!p)continue
     if(session!==p.session){
       failures.delete(n);cooldown.delete(n);retired.delete(n)
       p.fastUntil=0;p.session=session;p.wantsUntil=0;p.touching=false;p.estimate=p.correction=null;p.lastContact=-Infinity;p.seq=0
       close(n)
     }
     p.name=name
     if(!p.motion&&!(p.fastUntil>now)){p.netSlide=slide*.01;p.netYaw=yaw*.001;p.netLift=0}
     const d=((p.walk?p.wx:p.x)-g.x)**2+((p.walk?p.wz:p.z)-g.z)**2
     if(p.show&&d<160**2)nearby.push({row,d:d*(links.has(n)?.69:1)})
   }
   if(typeof RTCPeerConnection==='undefined'||closed)return
   nearby.sort((a,b)=>a.d-b.d);nearby.length=Math.min(4,nearby.length)
   for(const [n,l] of links){
     if(l.channel?.readyState==='open'&&now>=l.inspectAt)inspect(l)
     if(nearby.some(v=>v.row[0]===n))l.last=now
     if(now-(l.last||l.start)>1600)close(n)
     else if(l.channel?.readyState==='open'&&now-(l.lastPacket||l.start)>5000&&pool.list[n]?.show)drop(l)
     else if(now-l.start>12000&&l.channel?.readyState!=='open')drop(l)
   }
   for(const {row:[n,target,,,,tag,sdp]} of nearby){
     if((cooldown.get(n)||0)>now||(n<self&&tag&&retired.get(n)===tag))continue
     let l=links.get(n)
     if(l&&n<self&&sdp&&l.tag!==tag){close(n);l=null}
     if(!l&&links.size<4&&(self<n||sdp))initiate(n,target,tag,sdp)
     else if(l?.pc&&self<n&&l.tag===tag&&sdp&&!l.answered){
       l.answered=true;l.signal=null
       l.pc.setRemoteDescription({type:'answer',sdp}).catch(()=>drop(l))
     }
   }
 }
 function send(now){
   if(!links.size||now-lastSend<15)return
   lastSend=now;voice.tick()
   let buffer
   for(const [n,l] of links){
     const p=pool.list[n],ch=l.channel
     if(ch?.readyState!=='open'||ch.bufferedAmount>2600)continue
     // A one-way outage can leave the other side happily receiving RTC
     // data. Ask that peer to keep publishing to the HTTP fallback.
     if(p.source&&now>p.fastUntil&&now-l.start>320&&now>=(l.askAt||0)){
       l.askAt=now+240
       try{ch.send(new Uint32Array([1702,l.target]))}catch{}
     }
     const hit=l.retry
     if(hit&&now>=hit.next){
       if(now<hit.end)try{ch.send(hit.bytes)}catch{}
       hit.next=now+36
       if(--hit.left===0||now>=hit.end)l.retry=null
     }
     const d=((p.walk?p.wx:p.x)-g.x)**2+((p.walk?p.wz:p.z)-g.z)**2
     const interval=d<48**2?31:d<105**2?64:122
     if(now-l.sent<interval||d>185**2)continue
     try{ch.send(buffer??=encodeFast(g,p.source?Math.max(1,Math.round(now)):++sequence));l.sent=now}catch{drop(l)}
   }
 }
 function pack(){
   const signals=[]
   for(const l of links.values())if(l.signal)signals.push(l.signal)
   return {id,tick:max(1,round(performance.now())),lift:clamp(g.verticalV*100,16000),name:g.netName||g.drivers?.[g.driver]?.name||'Driver',slide:clamp(100*g.slide,16000),yaw:clamp(1000*g.yawRate,5000),signals}
 }
 function strike(n,row){
   const ch=links.get(n)?.channel
   if(ch?.readyState==='open')try{
     const bytes=new Int32Array([1701,...row]),now=performance.now()
     ch.send(bytes)
     links.get(n).retry={bytes,next:now+36,end:now+160,left:2}
   }catch{}
 }
 return {id,pack,receive,send,strike,get active(){let n=0;const now=performance.now();for(const l of links.values())if(l.channel?.readyState==='open'&&now<pool.list[l.n].fastUntil)n++;return n},
   get turn(){
     let count=0
     for(const l of links.values())if(l.path?.turn&&l.channel?.readyState==='open'&&performance.now()<pool.list[l.n].fastUntil)count++
     return count
   },
   get summary(){
     const turn=this.turn,direct=this.active-turn,parts=[]
     if(direct>0)parts.push('Direct × '+direct)
     if(turn)parts.push('TURN × '+turn)
     const rtts=[]
     for(const l of links.values())if(l.path?.rtt>0&&pool.list[l.n].fastUntil>performance.now())rtts.push(l.path.rtt)
     if(rtts.length)parts.push('Peer '+Math.max(...rtts)+' ms')
     return parts.join('  ·  ')
   },
   dispose(){closed=true;voice.dispose();if(g.voiceRoom===voice)g.voiceRoom=null;for(const n of links.keys())close(n)}}
}

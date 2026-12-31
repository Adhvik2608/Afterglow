// Two seats. Unordered direct snapshots when available, automatic same-origin
// relay if NAT, permissions, captive portals, or browser policy get in the way.
import {icePath,selectedPath} from './ice-path.js'
import net from './netcode.json' with {type:'json'}
const rules=net.circuit
const endpoint='/api/race'
const clock=()=>performance.now()
const noop=()=>{}
const cadence=1000/rules.relayHz
const acceptableCode=code=>typeof code==='string'&&/^[0-9a-f]{32}$/i.test(code)
const opt={method:'POST',cache:'no-store',credentials:'same-origin',referrerPolicy:'no-referrer',headers:{'Content-Type':'application/json'}}
export async function request(message,timeout){
  const controller=new AbortController()
  const timer=setTimeout(()=>controller.abort(),timeout)
  try{
    const res=await fetch(endpoint,{...opt,body:JSON.stringify(message),signal:controller.signal})
    const data=await res.json().catch(()=>null)
    if(!res.ok || !data){
      const err=new Error(data?.error || 'Live racing needs the online version of Afterglow.')
      err.status=res.status
      throw err
    }
    return data
  } catch(error){
    if(error.status)throw error
    throw new Error('Cannot reach the racing server. Check the connection and try again.')
  } finally{clearTimeout(timer)}
}

// Direct peers advertise support with a full, backwards-compatible v3
// snapshot. A delta refers only to a key explicitly acknowledged by the
// other driver. Full frames continue while the key is in flight. The
// authoritative HTTP relay always carries independent full snapshots.
function numberBytes(v){
 const x=Math.abs(v)
 return (v<0?1:0)+(x<10?1:x<100?2:x<1000?3:x<10000?4:x<100000?5:x<1000000?6:7)
}
export class CircuitCodec {
  constructor(){
    this.outKey=this.inKey=this.ack=this.size=this.inSize=0
    this.tx=new Int32Array(70)
    this.rx=new Int32Array(70)
    this.changes=new Array(77)
    this.scratch={v:3,ready:0,start:null,time:0,a:0,k:0,cars:null}
  }
  pack(seq,obj){
    const cars=obj.cars
    if(obj.v!==3||!Array.isArray(cars)||(cars.length!==10&&cars.length!==70))return obj
    const frame=this.scratch
    frame.score=obj.score;frame.name=obj.name
    frame.ready=obj.ready;frame.start=obj.start;frame.time=obj.time
    frame.a=this.inKey;frame.k=0;frame.cars=cars
    const age=seq-this.outKey
    if(!this.outKey||age>=rules.keyframeTicks||cars.length!==this.size){
      this.tx.set(cars);this.size=cars.length
      frame.k=this.outKey=seq
    }else if(this.ack===this.outKey){
      let j=0,plain=0,coded=numberBytes(this.outKey)
      for(let i=0;i<cars.length;i+=10){
        const header=j++
        let mask=0
        for(let k=0;k<10;k++){
          const delta=cars[i+k]-this.tx[i+k]
          plain+=numberBytes(cars[i+k])+1
          if(!delta)continue
          coded+=numberBytes(delta)+1
          mask|=1<<k
          this.changes[j++]=delta
        }
        this.changes[header]=mask;coded+=numberBytes(mask)+1
      }
      if(coded<plain&&j<=70){
        this.changes.length=j
        frame.k=-this.outKey;frame.cars=this.changes
      }
    }
    return frame
  }
  unpack(seq,p){
    if(p.k===undefined||p.v!==3)return p
    if(!Array.isArray(p.cars)||p.cars.length>70||!Number.isSafeInteger(p.a)||!Number.isSafeInteger(p.k))return null
    if(p.a===this.outKey)this.ack=p.a
    const values=p.cars
    if(p.k<0){
      if(this.inKey!==-p.k||!this.inSize)return null
      // Decode into the received packet. Its storage belongs to the caller
      // until the next update; no subsequent message mutates the prior frame.
      let j=0
      for(let i=0;i<this.inSize;i+=10){
        const mask=values[j++]
        if(!Number.isInteger(mask)||mask<0||mask>1023)return null
        for(let k=0;k<10;k++){
          const delta=mask&(1<<k)?values[j++]:0
          if(!Number.isSafeInteger(delta)||Math.abs(delta)>7200000)return null
        }
      }
      if(j!==values.length)return null
      // Reuse the delta scratch to avoid allocating a second full JSON batch.
      // Snapshot packed fields before writes because masks can have 10 bits.
      for(let i=0;i<j;i++)this.changes[i]=values[i]
      j=0
      for(let i=0;i<this.inSize;i+=10){
        const mask=this.changes[j++]
        for(let k=0;k<10;k++)values[i+k]=this.rx[i+k]+(mask&(1<<k)?this.changes[j++]:0)
      }
    }else if(p.k===seq&&seq>this.inKey){
      if(values.length!==10&&values.length!==70)return null
      for(const value of values)if(!Number.isSafeInteger(value)||Math.abs(value)>3600000)return null
      this.rx.set(values);this.inSize=values.length;this.inKey=seq
    }
    return p
  }
}

export async function openRoom({code,config,onPacket=noop,onStatus=noop}={}){
  if((location.protocol==='file:'||location.hostname==='adhvik2608.github.io'))throw new Error('Multiplayer needs the Afterglow server. See the GitHub README.')
  const host=!code
  if(!host&&!acceptableCode(code))throw new Error('Invalid invitation. Copy the entire race link.')
  const room=await request(host?{action:'create',config}:{action:'join',code:code.toLowerCase()},12000)
  if(!acceptableCode(room.code)||!room.config||!acceptableCode(room.token))throw new Error('Unexpected room response.')
  const seat={code:room.code,host,token:room.token}
  const ice=icePath({...seat,turn:room.turn},request)
  let path
  let mode=host?'waiting':'relay',ping=0,stopped=false,joined=!host,relayTimer=0,errors=0
  let pc=null,channel=null,sdp=null,gotSDP=false,negotiating=false,attempted=false
  let assistUntil=0,asked=0,lastPose=0,heartbeat=0,lastDirect=0,probeAt=0,lastSync=clock()
  let latestAt=0,latest=null,received=0,outgoing=0,peerStamp=0,lastAck=0,lastSent=0
  let score=null,peerScore=null,confirmed=0,peerFinish=0,correction=null,peerDistance=0,sector=0,peerSector=0,auditAt=0
  let codec=new CircuitCodec()
  let generation=0,installed=0,started=0,retryAt=0,failures=0
  let credits=rules.receiverBurst,refill=clock()
  const wire={
    get score(){return score},get peerScore(){return peerScore},
    get confirmed(){return confirmed},
    get peerFinish(){return peerFinish},
    get sector(){return sector},get peerSector(){return peerSector},
    get maxPeerMetres(){return auditAt?peerDistance*.01+108*((clock()-auditAt)*.001+.95):Infinity},
    consumeCorrection(){const c=correction;correction=null;return c},
    flush(){if(relayTimer&&!stopped){clearTimeout(relayTimer);relayTimer=setTimeout(sync,0)}},
    host,code:room.code,config:room.config,
    get mode(){return mode},get transport(){return mode==='direct'&&path?.turn?'turn':mode},get ping(){return Math.round(ping)},
    send,close:()=>stop('closed',true),
  }
  function status(next){
    if(next===mode)return
    mode=next
    onStatus(mode)
  }
  function latency(ms){
    if(ms>=0&&ms<10000)ping=ping?ping*.74+ms*.26:ms
  }
  function receive(text,direct,age){
    if(stopped||typeof text!=='string'||text.length>9500)return
    if(direct){
      const now=clock()
      credits=Math.min(rules.receiverBurst,credits+(now-refill)*.001*rules.receiverHz)
      refill=now
      if(credits<1)return
      credits--
    }
    let tuple
    try{tuple=JSON.parse(text)}catch{return}
    if(!Array.isArray(tuple)||tuple.length<2)return
    const [seq,stamp,echo,payload]=tuple
    if(!Number.isSafeInteger(seq)||!Number.isFinite(stamp))return
    if(direct){
      lastDirect=clock()
      if(seq===-2){
        // The other side still hears pings but has stopped receiving
        // poses. Temporarily publish fresh HTTP frames in both directions.
        const at=clock()
        if(at>assistUntil&&relayTimer){clearTimeout(relayTimer);relayTimer=setTimeout(sync,0)}
        assistUntil=at+1150
        return
      }
      if(seq===0){
        if(channel?.readyState==='open')try{channel.send('[-1,'+stamp+']')}catch{}
        return
      }
      if(seq===-1){latency(lastDirect-stamp);return}
    }
    if(seq<=received||seq<1||!Number.isFinite(echo)||!payload||typeof payload!=='object')return
    // The same sequence numbers run across both paths. A delayed fallback
    // poll can never rewind the faster P2P stream.
    const decoded=direct?codec.unpack(seq,payload):payload
    if(!decoded)return
    if(direct){
      lastPose=clock();failures=0
      if(mode!=='direct'){ping=0;status('direct')}
    }
    received=seq
    peerStamp=stamp
    if(!direct&&mode!=='direct'&&echo>lastAck){
      latency(clock()-echo)
      lastAck=echo
    }
    onPacket(decoded,age)
  }
  let pending=0,nextPulse=0,backoff=0,httpMs=0,edgeMs=0,blocked=0
  const transit=(queue=0)=>edgeMs?Math.round(edgeMs*.5+queue):null
  function estimate(rtt){
    // A short queue spike should not move the other driver's start clock.
    edgeMs=edgeMs?edgeMs+(rtt-edgeMs)*(rtt<edgeMs?.42:.065):rtt
  }
  function deliver(peer,rtt){
    if(!peer.frame)return
    const uplink=Number.isFinite(peer.transit)?peer.transit:rtt*.5
    receive(peer.frame,false,uplink+rtt*.5+(peer.poseAge??peer.age??0))
  }
  function pulse(text,stamp){
    if(stamp<nextPulse||stamp<blocked||pending>=4)return
    nextPulse=stamp+90
    pending++
    request({...seat,action:'race.pulse',frame:text,transit:transit()},1800).then(peer=>{
      if(stopped||mode!=='relay')return
      backoff=0
      const rtt=clock()-stamp
      estimate(rtt)
      deliver(peer,rtt)
    }).catch(err=>{
      // A rolling upgrade can temporarily reach an older handler. Keep
      // the regular room active instead of hammering that edge.
      if(err.status===400||err.status===404)blocked=clock()+12000
      backoff=Math.min(5000,Math.max(450,backoff*2))
      nextPulse=clock()+backoff
    }).finally(()=>pending--)
  }
  function send(obj){
    if(stopped)return false
    const stamp=Math.round(clock())
    const text=JSON.stringify([++outgoing,stamp,peerStamp,obj])
    if(text.length>9200)return false
    latest=text;latestAt=stamp
    if(room.pulses&&(mode==='relay'||assistUntil>stamp)&&joined&&!errors&&httpMs>145&&obj.ready&&obj.start!=null) pulse(text,stamp)
    // Align relay uploads with a fresh snapshot when the game is actively
    // sending at 20 Hz, rather than introducing a full extra packet delay.
    if(mode==='relay'&&relayTimer&&!errors&&clock()-lastSent>=98&&clock()-lastSync>=44){
      clearTimeout(relayTimer)
      relayTimer=setTimeout(sync,0)
    }
    if(channel?.readyState==='open'&&channel.bufferedAmount<24576){
      const body=codec.pack(outgoing,obj)
      try{channel.send(body===obj?text:JSON.stringify([outgoing,stamp,peerStamp,body]))}catch{dropDirect()}
    }
    return true
  }
  function dropDirect(){
    if(host&&!stopped)retryAt=clock()+([550,2700,9500,26000][failures++]??Infinity)
    path=undefined;sdp=null;gotSDP=false;lastPose=0;assistUntil=0
    codec=new CircuitCodec()
    clearInterval(heartbeat)
    if(channel){
      channel.onmessage=channel.onopen=channel.onclose=channel.onerror=null
      try{channel.close()}catch{}
      channel=null
    }
    if(pc){
      pc.ondatachannel=pc.onconnectionstatechange=null
      try{pc.close()}catch{}
      pc=null
    }
    if(!stopped&&mode==='direct'){
      ping=0
      status('relay')
      if(relayTimer){clearTimeout(relayTimer);relayTimer=setTimeout(sync,0)}
    }
  }
  function checkChannel(){
    if(!channel||channel.readyState!=='open')return
    const now=clock()
    if(mode==='direct'&&lastPose&&now-lastPose>440){
      status('relay');ping=0
      if(relayTimer){clearTimeout(relayTimer);relayTimer=setTimeout(sync,0)}
    }
    if(mode==='relay'&&now-asked>390){
      asked=now
      try{channel.send('[-2,'+Math.round(now)+']')}catch{dropDirect();return}
    }
    if(now-lastDirect>2400){dropDirect();return}
    if(now-probeAt>=475){
      probeAt=now
      try{channel.send('[0,'+Math.round(now)+']')}catch{dropDirect()}
    }
  }
  function attach(ch){
    if(stopped||!pc||channel||ch.label!=='afterglow'){ch.close();return}
    channel=ch
    ch.onmessage=e=>receive(e.data,true)
    ch.onclose=ch.onerror=dropDirect
    ch.onopen=()=>{
      const current=pc
      selectedPath(pc).then(p=>{if(current===pc)path=p})
      lastDirect=clock()
      probeAt=-1000
      checkChannel()
      if(channel)heartbeat=setInterval(checkChannel,250)
    }
    if(ch.readyState==='open')ch.onopen()
  }
  async function publishDescription(connection,desc){
    await connection.setLocalDescription(desc)
    if(connection.iceGatheringState!=='complete'){
      await new Promise(resolve=>{
        function settled(){
          connection.removeEventListener('icegatheringstatechange',check)
          clearTimeout(deadline)
          resolve()
        }
        function check(){if(connection.iceGatheringState==='complete')settled()}
        const deadline=setTimeout(settled,3500)
        connection.addEventListener('icegatheringstatechange',check)
        check()
      })
    }
    if(stopped||connection!==pc)return
    const offer=connection.localDescription?.sdp
    if(!offer||offer.length>23500){dropDirect();return}
    sdp=offer
  }
  async function negotiate(remote,gen=0,restart=0){
    if(stopped||negotiating||typeof RTCPeerConnection==='undefined')return
    // Keep the same sequence space and seat on HTTP throughout ICE recovery.
    // Only the host can start a new generation, including after one-sided failure.
    if(pc&&((host&&restart&&restart===generation)||
      (channel?.readyState!=='open'&&clock()-started>12500)))dropDirect()
    if(host){
      if(!pc&&clock()<retryAt)return
      if(pc&&(gotSDP||!remote||(gen!==generation&&!(gen===0&&generation===1))))return
    }else{
      if(!remote||(attempted&&gen<=generation))return
      if(pc)dropDirect()
    }
    negotiating=true
    try{
      if(!pc){
        attempted=true
        generation=host?generation+1:gen
        const settings=await ice()
        if(stopped)return
        started=clock()
        const c=pc=new RTCPeerConnection(settings)
        c.onconnectionstatechange=()=>{
          if(c===pc&&c.connectionState==='failed')dropDirect()
        }
        if(host){
          attach(c.createDataChannel('afterglow',{ordered:false,maxRetransmits:0}))
          await publishDescription(c,await c.createOffer())
        }else{
          c.ondatachannel=event=>{if(c===pc)attach(event.channel)}
          await c.setRemoteDescription({type:'offer',sdp:remote})
          if(pc!==c)return
          gotSDP=true;installed=gen
          await publishDescription(c,await c.createAnswer())
        }
      }else if(host&&remote){
        const c=pc
        await c.setRemoteDescription({type:'answer',sdp:remote})
        if(pc!==c)return
        gotSDP=true;installed=gen
      }
    }catch{dropDirect()}finally{negotiating=false}
  }

  async function sync(){
    relayTimer=0
    if(stopped)return
    const sent=clock(),signal=sdp
    // Finishing and channel loss can force an immediate flush after an
    // audit. Coalesce with the newest frame and respect the 40 ms seat gate.
    const remaining=lastSent?Math.max(lastSent+76,lastSync+45)-sent:0
    if(remaining>0){
      relayTimer=setTimeout(sync,Math.ceil(remaining))
      return
    }
    lastSent=sent
    try{
      const peer=await request({...seat,action:'sync',notifyClosed:true,transit:transit(sent-latestAt),frame:latest,sdp:signal,gotSDP,generation,ack:installed,restart:!host&&!pc&&!negotiating?generation:0},4600)
      if(stopped)return
      if(peer.closed){stop(Date.now()>=room.expires?'expired':'left',false);return}
      const now=clock()
      // Echo includes polling dwell, so use the actual request RTT for
      // activating the extra lane. Fast HTTP sessions stay serial.
      httpMs=httpMs?httpMs*.75+(now-sent)*.25:now-sent
      estimate(now-sent)
      if(peer.pulses===true)room.pulses=true
      if(signal&&signal===sdp)sdp=null
      score=peer.score??null;peerScore=peer.peerScore??null
      confirmed=peer.finish||0;peerFinish=peer.peerFinish||0
      peerDistance=peer.peerDistance||0;sector=peer.sector||0;peerSector=peer.peerSector||0
      correction=peer.correction??null;auditAt=now
      lastSync=now
      errors=0
      if(peer.age!==null){
        joined=true
        if(mode!=='direct'){
          if(peer.age>45000){stop('left',true);return}
          status(peer.age>5500?'reconnecting':'relay')
          if(!ping)latency(now-sent)
        }
        negotiate(peer.sdp,peer.generation,peer.restart)
        deliver(peer,now-sent)
      }else if(mode!=='direct')status('waiting')
    }catch(err){
      if(stopped)return
      if(err.status===410||err.status===403){
        stop(Date.now()>=room.expires?'expired':'left',false)
        return
      }
      if(err.status===429){
        relayTimer=setTimeout(sync,115)
        return
      }
      errors++
      if(mode!=='direct'&&clock()-lastSync>2200)status('reconnecting')
    }
    if(stopped)return
    // Keep authoritative audits strictly serial: simulated positions and steering run
    // at the local fixed timestep and the network only carries the newest state.
    const interval=mode==='direct'&&clock()>assistUntil?rules.serverAuditMs:!joined?485:cadence
    const wait=errors?Math.min(3600,260*2**Math.min(errors-1,4)):Math.max(4,interval-(clock()-sent))
    relayTimer=setTimeout(sync,wait)
  }
  function online(){
    failures=retryAt=0
    if(relayTimer){clearTimeout(relayTimer);relayTimer=setTimeout(sync,0)}
  }
  function pageExit(){stop('closed',true)}
  function stop(reason,tellServer){
    if(stopped)return
    stopped=true
    window.removeEventListener('pagehide',pageExit)
    window.removeEventListener('online',online)
    clearTimeout(relayTimer)
    dropDirect()
    if(tellServer){
      fetch(endpoint,{...opt,body:JSON.stringify({...seat,action:'leave'}),keepalive:true}).catch(noop)
    }
    status(reason)
  }
  window.addEventListener('pagehide',pageExit)
  window.addEventListener('online',online)
  relayTimer=setTimeout(()=>{if(!stopped){onStatus(mode);sync()}},0)
  return wire
}

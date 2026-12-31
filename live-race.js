// Both drivers own their own inputs. A single host simulates the shared six-car
// field. Snapshots carry *absolute* lap distances, never wrapped coordinates.
import {followCircuit} from './race-motion.js'
import {startRush} from './rush.js'
import {openRoom} from './live-wire.js'
import {clamp,L,laps} from './track.js'
import net from './netcode.json' with {type:'json'}
const rules=net.circuit
const now=()=>performance.now()
const carSize=rules.fields.length
const quant=(n,q)=>Math.round(n*q)
function write(buffer,i,c){
 buffer[i++]=quant(c.s,100);buffer[i++]=quant(c.x,100);buffer[i++]=quant(c.v,100)
 buffer[i++]=quant(c.vx,100);buffer[i++]=quant(c.turn,100)
 buffer[i++]=quant(c.brake,100);buffer[i++]=c.boosting?1:0
 buffer[i++]=quant(c.rotorTemp[0],100);buffer[i++]=quant(c.rotorTemp[2],100)
 buffer[i]=c.done?Math.max(1,quant(c.finish,1000)):0
}
export function callSign(name){
 return typeof name==='string'?name.replace(/[^\p{L}\p{N} _.-]/gu,'').trim().slice(0,14):''
}
export async function connectRace(code,config,changed){
 let wire,closed=false,local=null,lastPacket=0,ready=false,peerReady=false,anchor=0,peerDone=false,launched=false
 let packetTime=0,latest=null,remoteAge=0,ended=false,seq=0
 const packet={v:3,ready:0,start:null,time:0,cars:[]}
 function status(mode){
   if(closed)return
   if(mode==='left'||mode==='expired')ended=true
   changed(mode)
 }
 function receive(p,age){
   if(closed||!wire||!p||p.v!==3||!Array.isArray(p.cars))return
   const t=now()
   lastPacket=t
   if(p.ready&&!peerReady){peerReady=true;changed('ready')}
   if(!local)return
   if(!wire.host&&p.ready&&Number.isFinite(p.start)&&(!anchor||anchor-t>950)){
     // The frame spends two one-way legs plus server dwell in transit.
     // Refine during staging only, so a late update cannot restart the race.
     const delay=Number.isFinite(age)?clamp(age,0,1400):clamp(wire.ping/2,0,400)
     const estimate=t+clamp(p.start,-5000,7000)-delay
     anchor=anchor?anchor+clamp((estimate-anchor)*.28,-38,38):estimate
   }
   if(!anchor||p.cars.length!==(wire.host?1:7)*carSize||!Number.isFinite(p.time))return
   for(let k=0;k<p.cars.length;k++)if(!Number.isFinite(p.cars[k]))return
   if(p.name&&local.grid[1].driver==='FRIEND')local.grid[1].driver=callSign(p.name)||'FRIEND'
   if(local.rush&&Number.isInteger(p.score)&&p.score>=0&&p.score<=8000)local.rush.other=p.score
   latest=p.cars;remoteAge=t;packetTime=p.time*.001
 }
 wire=await openRoom({code,config,onPacket:receive,onStatus:status})
 const host=wire.host
 if(wire.config.duel)packet.score=0
 packet.cars=new Array((host?7:1)*carSize).fill(0)
 function send(){
   if(closed||ended)return
   const t=now()
   if(host&&ready&&peerReady&&!anchor&&lastPacket&&t-lastPacket<2400)anchor=t+4550
   packet.start=anchor?Math.round(anchor-t):null
   packet.ready=ready?1:0
   if(local){
     if(api.name)packet.name=api.name
     if(local.rush)packet.score=local.rush.score
     packet.time=Math.round(local.time*1000)
     write(packet.cars,0,local.grid[0])
     if(host)for(let i=2;i<8;i++)write(packet.cars,(i-1)*carSize,local.grid[i])
   }
   wire.send(packet)
 }
 const tick=setInterval(()=>{if(!launched||wire.mode!=='direct'){if(++seq%(rules.directHz/rules.relayHz)===0)send()}else send()},1000/rules.directHz)
 const api={
   wire,host,
   get age(){return lastPacket?now()-lastPacket:0},
   get both(){return ready&&peerReady},
   get peerReady(){return peerReady},
   get ready(){return ready},
   get ended(){return ended},
   get started(){return launched},
   get start(){return anchor},
   get waiting(){return !lastPacket},
   get peerDone(){return peerDone},
   get elapsed(){return anchor?(now()-anchor)/1000:0},
   prime(){ready=true;send()},
   prepare(g,waitForRender=false){
    local=g;g.live=api
    if(wire.config.duel){g.rush=startRush();g.rush.duel=true;g.custom=true}
    // Two abreast on the back row. Identical distance to the flag.
    const human=g.grid[1],side=host?-1:1
    g.x=g.grid[0].x=side*1.85;human.s=0;human.x=-g.x;human.driver='FRIEND'
    if(g.rush)g.rush.prevX=g.x
    human.remote=true
    for(let i=2;i<8;i++)g.grid[i].remote=!host
    g.time=-4.55;g.place=7;ready=!waitForRender;send()
   },
   align(){
    if(!anchor)return false
    if(!launched){
      launched=true;changed('start')
    }
    const d=(now()-anchor)/1000
    // Align the pre-race lights before wheels move, independently of clock epoch.
    if(local.time<-.04)local.time=Math.min(-.001,d)
    return true
   },
   update(dt){
    if(!latest||!local||ended)return
    const correction=wire.consumeCorrection()
    if(correction!==null&&!local.finished&&local.s>correction*.01+1){
      local.s=local.grid[0].s=correction*.01
      local.lap=Math.min(laps,1+Math.floor(local.s/L))
      local.lapStart=Math.min(local.time,local.lapStart)
    }
    if(wire.confirmed&&local.finished)local.grid[0].finish=wire.confirmed*.001
    if(wire.peerFinish&&!peerDone){peerDone=true;changed('finish')}
    const lag=(now()-remoteAge)*.001
    const direct=wire.mode==='direct'
    // Race clocks share a start epoch. An old snapshot may spend a whole
    // polling interval at the edge. Only extend the longitudinal forecast.
    const lead=clamp(lag+wire.ping*.0005,0,rules.maxExtrapolationSeconds)
    const elapsed=clamp(local.time-packetTime,0,.58)
    for(let j=1;j<(host?2:8);j++){
      let i=(j-1)*carSize
      const c=local.grid[j],v=clamp(latest[i+2]/100,0,103),vx=clamp(latest[i+3]/100,-18,18)
      const ahead=direct||latest[i+9]||latest[i+5]>25?lead:elapsed
      const s=clamp(latest[i]/100+v*ahead,0,j===1?Math.min(L*laps,wire.maxPeerMetres):L*(laps+1)),x=clamp(latest[i+1]/100+vx*lead*.62,-8.2,8.2)
      followCircuit(c,s,x,v,vx,lag,dt,direct,local.time<0)
      c.v=v;c.vx=vx;c.turn=clamp(latest[i+4]/100,-1,1);c.brake=clamp(latest[i+5]/100,0,1);c.boosting=!!latest[i+6]
      c.rotorTemp[0]=c.rotorTemp[1]=clamp(latest[i+7]/100,0,1)
      c.rotorTemp[2]=c.rotorTemp[3]=clamp(latest[i+8]/100,0,1)
      const finish=j===1?wire.peerFinish:latest[i+9]
      if(finish>0){
        c.done=true;c.finish=clamp(finish/1000,.001,3600)
      }
    }
   },
   finish(){
    const wall=api.elapsed
    if(wall>local.time+.08)local.time=local.grid[0].finish=wall
    send();wire.flush()
   },
   close(){if(closed)return;closed=true;clearInterval(tick);wire.close();local=null;latest=null}
 }
 send()
 return api
}

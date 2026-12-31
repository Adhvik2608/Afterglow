import test from 'node:test'
import assert from 'node:assert/strict'
import {pushMotion,playMotion} from './motion-window.js'
import {PeerPool} from './net-state.js'
import {shareProps} from './prop-sync.js'

for(const mode of ['direct','fallback','switch'])test('Continuous playback at 108 km/h under jitter, reordering and loss: '+mode,t=>{
 let seed=1287
 const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 const packets=[],p={x:0,z:0,a:0,vehicleY:0}
 let dropped=0,late=0
 for(let i=0;i<24000;i+=32){
   const fast=mode==='direct'||mode==='switch'&&(i<7000||i>16000)
   if(!fast&&i%96)continue
   if(random()<.16||i>11300&&i<11900){dropped++;continue}
   packets.push({i,fast,at:i+(fast?18+random()*64:120+random()*275)})
   if(mode==='switch'&&fast&&i%96===0)packets.push({i,fast:false,at:i+390})
 }
 packets.sort((a,b)=>a.at-b.at)
 let prev=0,reverse=0,peak=0,stalls=0,maxStall=0,lag=0,n=0
 for(let now=0;now<24000;now+=1000/60){
   while(packets[0]?.at<=now){
     const {i,fast,at}=packets.shift()
     if(!pushMotion(p,i+19000,at,0,-i*.03,0,0,30,0,0,0,fast,at-i))late++
   }
   if(!p.motion)continue
   playMotion(p,now)
   if(now>1000){
     const step=prev-p.z
     if(step<-.001)reverse++
     stalls=step<.005?stalls+1:0;maxStall=Math.max(stalls,maxStall)
     peak=Math.max(peak,Math.abs(step))
     lag+=(now+p.z/.03);n++
   }
   prev=p.z
 }
 t.diagnostic(JSON.stringify({mode,dropped,late,reverse,maxFrameMetres:+peak.toFixed(3),longestHoldFrames:maxStall,meanTrailingMs:Math.round(lag/n)}))
 assert.ok(dropped&&late);assert.equal(reverse,0);assert.ok(peak<.84)
 assert.ok(!p.motion.cut&&Math.abs(720+p.z)<19)
})
test('Braking to rest cannot overshoot. Heading crosses the short arc and relocation cuts the trail',()=>{
 const p={x:0,z:0,a:3.13,vehicleY:0}
 pushMotion(p,100,100,0,0,0,3.13,10,0,0,0,true)
 pushMotion(p,200,200,0,.5,0,-3.13,0,0,0,0,true)
 for(let ms=201;ms<900;ms+=16){
   playMotion(p,ms);assert.ok(p.z<=.5&&p.a>3)
 }
 assert.equal(p.z,.5)
 pushMotion(p,900,900,2500,0,0,0,0,0,0,0,false)
 playMotion(p,946);assert.ok(p.motion.cut&&p.x===0)
 playMotion(p,1010);assert.ok(!p.motion.cut&&p.x===2500)
})
test('Authoritative contact adjusts only the unaccounted velocity, once and without moving the body',()=>{
 const g={shared:{time:1,link:{id:13}},x:0,z:1,a:0,vehicleY:0,speed:4,slide:0,yawRate:0}
 const peers=new PeerPool(),p=peers.list[0],now=performance.now()
 Object.assign(p,{show:true,session:12,estimate:{at:now,vx:0,vz:-4,yaw:0}})
 const s=shareProps(g,1,peers)
 const row=[25,31,1000,0,0,0,3142,600,0,0,0,1,12,13,0,600,0,0,-600,0]
 s.receive({rev:1,rows:[row]})
 for(let i=0;i<25;i++){s.correct(.016,now+i*16);s.receive({rev:1,rows:[row]})}
 assert.ok(g.speed>5.95&&g.speed<6);assert.equal(g.z,1);assert.equal(g.x,0)
})

test('Convoy timing tolerates queued sends on fast networks and avoids extra idle time on slow links',async()=>{
 const {nextConvoyPoll}=await import('./net-meet.js')
 let time=0,rtt=0,prior=-Infinity
 for(const upload of [2,74,1,60,2,200,2,1]){
   const arrival=time+upload
   assert.ok(arrival-prior>=85)
   prior=arrival
   const elapsed=upload+2
   rtt=rtt?.75*rtt+.25*elapsed:elapsed
   time+=elapsed+nextConvoyPoll(elapsed,rtt)
 }
 assert.equal(nextConvoyPoll(610,596),9)
 assert.equal(nextConvoyPoll(5,5),120)
})

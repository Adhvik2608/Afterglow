import {receiveBump} from './impacts.js'
import {convoyLink} from './convoy-link.js'
import {shareProps,wearPacket} from './prop-sync.js'
import {packStreet,streetPlayback} from './street-snapshot.js'
import {createIndoorSync,actionText} from './indoor-sync.js'
import {heightAt} from './terrain.js'
import {packClimate} from './climate.js'
import {periods} from './sandbox.js'
const {min,max,round,abs,sin,cos}=Math
const fixed=(v,n=100,limit=2147483647)=>min(limit,max(-limit,round((v||0)*n)))|0

// One simulation per populated neighbourhood. Preserve the local car, its
// input loop and the player's private progression across authority changes.
export function shareCity(g,self,peers,seat){
 const playback=streetPlayback(g),inside=g.indoorSync=createIndoorSync(g,self)
 const hits=[],seen=new Map(),obstacles=[],pool=[]
 let serial=Date.now()%1000000000,origin=null,arrival=0,adopted=false,talk=null
 const props=shareProps(g,self,peers)
 const link=convoyLink(g,self,peers,applyHit,seat)
 const s={self,props,link,owner:self,stamp:0,following:false,lastCrash:null,shopFeed:'',time:g.cityTime||0,
   clock:g.clock,density:g.density,pack,receive,step,onHit,dispose,obstacles,
   applyHit,
   greet(i){talk={at:performance.now(),row:[i,++serial]}}}
 function pack(){
   const now=performance.now()
   while(hits.length&&now-hits[0].at>2700)hits.shift()
   const indoor=inside.pack()
   return {v:1,radio:link.pack(),scenery:props.pack(),wear:wearPacket(g),climate:self===0?packClimate(g,s.time):undefined,clock:max(0,periods.indexOf(g.clock)),density:min(100,max(0,round(g.density))),
     idle:!!(g.garage||g.photo||globalThis.document?.hidden),ack:s.stamp,source:s.owner,
     street:s.owner===self&&!g.room?packStreet(g):null,indoor,
     exit:indoor?null:inside.exitAction,
     talk:talk&&now-talk.at<1600?talk.row:null,events:hits.map(h=>h.row)}
 }
 function onHit(c,e,civilian=false){
   const id=civilian?-3:!c?-1:c.seatIndex!=null?-4-c.seatIndex:c.police?-2:c.id
   const row=[++serial,id,fixed(e.x),fixed(e.z),fixed(e.nx,1000,1000),fixed(e.nz,1000,1000),
     max(160,fixed(e.deltaV,100,50000)),fixed(c?.kickX??c?.v,100,16000),fixed(c?.kickZ??c?.slide,100,16000),fixed(c?.kickYaw??c?.yawRate,1000,3650),s.owner]
   row.push(c?2:e.material==='wood'?1:e.material==='metal'?2:3,fixed(civilian?heightAt(e.x,e.z):g.vehicleY,100,1000000))
   if(id<=-4){
     link.strike(c.seatIndex,row)
     s.bump={at:performance.now(),row,target:peers.list[c.seatIndex]?.session}
   }
   if(!civilian)props.strike(c,e)
   hits.push({row,at:performance.now()})
   if(hits.length>6)hits.shift()
   s.lastCrash={seat:self,id,x:e.x,z:e.z,deltaV:e.deltaV}
   if(civilian)g.remoteImpact={...e,time:g.time}
 }
 function first(key,now){
   if(seen.has(key))return false
   seen.set(key,now);return true
 }
 function applyHit([seat,at,seq,id,x,z,nx,nz,deltaV,v,slide,yaw,owner,material,Y],now){
   if(!first('c/'+seat+'/'+seq,now))return
   x*=.01;z*=.01;deltaV*=.01
   const hit={seat,id,x,z,nx:nx*.001,nz:nz*.001,deltaV,time:g.time,kind:id===-1?'wall':id===-2?'police':'traffic'}
   hit.material=material===1?'wood':material===3?'stone':'metal'
   hit.y=Y==null?undefined:Y*.01
   if(id===-4-self&&peers.list[seat]){
     receiveBump(g,peers.list[seat],hit,v*.01,slide*.01,yaw*.001,now)
   }
   s.lastCrash=hit;g.incident=hit
   if(!g.room){
     g.remoteImpact=hit
     if(deltaV>4.2&&(g.x-x)**2+(g.z-z)**2<32**2&&g.time>(g.clatterAfter||0)){
       g.clatterAfter=g.time+1.1;g.notify?.('shunt')
     }
   }
   // The player who hit the car already solved the contact. Transfer the
   // resulting velocity once, only to the same still-nearby car on its owner.
   if(owner!==self||s.owner!==self||id<0||id>=g.count||g.room)return
   const c=g.traffic[id]
   if(!c.alive||(c.x-x)**2+(c.z-z)**2>14**2)return
   c.v=v*.01;c.slide=slide*.01;c.yawRate=yaw*.001
   c.stunned=min(5.4,1.2+deltaV*.16);c.hazards=c.stunned+1.7
   c.caution=c.hazards+1;c.recheck=0
 }
 function receive(data,now,rtt){
   if(data?.v!==1||data.self!==self)return
   const delay=min(350,rtt*.5)
   // Avoid jumping personal cooldowns, mission timers and save timestamps.
   const offset=data.time+delay-now
   origin=origin===null||abs(offset-origin)>400?offset:origin+(offset-origin)*.12
   s.time=max(arrival?s.time:0,(now+origin)*.001);arrival=now
   s.climate=data.climate||null;s.clock=periods[data.clock];s.density=data.density
   if(s.owner!==data.owner){
     playback.clear();s.stamp=0;s.following=false
     if(adopted&&data.owner===self&&g.trafficAI)g.trafficAI.seeded=false
     s.owner=data.owner;adopted=false
   }
   if(!g.room&&data.owner!==self&&data.street&&playback.receive(data.street,data.stamp,now,data.age+delay)){
     s.stamp=data.stamp;s.following=adopted=true
   }
   link.receive(data.radio,now)
   props.receive(data.scenery,data.wear)
   inside.receive(data.indoor,now)
   for(const [k,t] of seen)if(now-t>6500)seen.delete(k)
   for(const hit of data.events)applyHit(hit,now)
   for(const [seat,id,seq,kind,detail] of data.shops){
     if(!first('s/'+seat+'/'+id+'/'+seq,now))continue
     s.shopFeed='Driver '+(seat+1)+' '+actionText(kind,detail)
     if(!g.room&&!(g.alertTime>0)&&!g.coop?.active){g.alert=s.shopFeed;g.alertTime=2.25}
   }
   for(const [seat,i,seq,x,z] of data.talks||[]){
     if(!first('p/'+seat+'/'+seq,now)||i>=g.walkers)continue
     const p=g.crowd[i]
     if((p.x-x*.01)**2+(p.z-z*.01)**2<49){
       p.peerUntil=g.time+4.4;p.peerX=x*.01;p.peerZ=z*.01
     }
   }
 }
 function add(x,z,a,v,walker,y){
   if(Number.isFinite(y)&&abs(y-heightAt(x,z))>2.2)return
   const p=pool[obstacles.length]??={}
   p.x=x;p.z=z;p.walker=walker;p.vx=sin(a)*v;p.vz=-cos(a)*v
   obstacles.push(p)
 }
 function step(dt){
   const now=performance.now()
   link.send(now)
   props.correct(dt,now)
   if(origin!==null)s.time=max(s.time,(now+origin)*.001)
   if(now-arrival>2300&&s.following){
     s.following=false;s.stamp=0;playback.clear()
   }
   if(s.following&&!g.room)playback.step(dt)
   obstacles.length=0
   if(g.room)return
   for(const p of peers.list){
     if(!p.show||now-p.seen>1150)continue
     add(p.x,p.z,p.a,p.v,false,p.vehicleY)
     if(p.walk&&!(p.flags&8))add(p.wx,p.wz,p.wa,p.wv,true,p.floorY)
   }
 }
 function dispose(){
   link.dispose();props.dispose();inside.dispose();playback.clear()
   g.indoorSync=null;g.shared=null;g.remoteImpact=null
   if(g.trafficAI)g.trafficAI.seeded=false
 }
 return s
}

import {receiveBump} from './impacts.js'
import {resetCones} from './workzone-contact.js'
const {min,max,round,atan2,cos,sin,abs}=Math
const cm=v=>max(-2147483647,min(2147483647,round(100*(v||0))))
const pack=a=>a?.reduce((n,w,i)=>n|(round(min(1,max(0,w))*255)<<(i*8)),0)||0
export function wearPacket(g){
 const d=pack(g.dents),s=pack(g.scuffs)
 return d||s?[d,s]:undefined
}
// The driver predicts immediately. Acknowledgements remove only the batch
// in flight. Inputs from the intervening simulation frames stay pending.
export function shareProps(g,self,peers){
 let seq=1+Math.floor(Math.random()*999999999),flight=[],last=null
 const writes=[],cones=Array(19).fill(null),patches=[],seen=new Set()
 const state={rev:0,ready:false,cones,patches,pack:packet,receive,launch,brush,strike,correct,dispose,resistance}
 resetCones(g)
 function submit(id,x,z,y,a,force,previous=0){
   const row=[id,++seq,state.ready?round(g.shared.time*1000):-1,cm(x),cm(z),cm(y),round(a*1000),force,previous,round(1000*min(1,max(0,g.wetness||0)))]
   if(writes.length>=48)writes.shift()
   writes.push(row)
   return row
 }
 function packet(){
   flight=state.ready?writes.slice(0,12):[]
   for(const row of flight)if(row[2]<0)row[2]=round(g.shared.time*1000)
   return {rev:state.rev,cell:state.cell,writes:flight}
 }
 function launch(id,x,z,a,speed,side,prior){
   const row=submit(id,x,z,0,a,side*min(15000,max(1,cm(speed))),prior)
   return [...row.slice(0,9),self,row[9]]
 }
 function brush(e){
   if(e.strength<.048)return
   if(last&&g.time-last.t<.18&&(e.x-last.x)**2+(e.z-last.z)**2<4)return
   last={t:g.time,x:e.x,z:e.z}
   submit(19,e.x,e.z,e.y,atan2(e.vx,-e.vz),round(1000*e.strength))
 }
 function strike(c,e){
   const p=peers.list[c?.seatIndex]
   if(p?.source&&p.session===p.source.id){
     const linear=v=>max(-15000,min(15000,cm(v)))
     const yaw=v=>max(-3650,min(3650,round((v||0)*1000)))
     const row=submit(25,e.x,e.z,g.vehicleY,atan2(e.nx,-e.nz),min(15000,max(1,cm(e.deltaV))))
     row.push(c.seatIndex,g.shared.link.id,p.session,linear(c.ownX),linear(c.ownZ),yaw(c.ownYaw),
       linear(c.kickX),linear(c.kickZ),yaw(c.kickYaw))
     return
   }
   if(e.deltaV<3.4)return
   const id=c?c.police?24:23:e.material==='wood'?20:e.material==='metal'?21:22
   submit(id,e.x,e.z,g.vehicleY,atan2(e.nx,-e.nz),min(15000,cm(e.deltaV)))
 }
 function confirm(e,row,age){
   const other=row[11],sender=e.seat===self
   g.shared.confirmedImpact={seat:e.seat,other,seq:e.seq,x:e.x,y:e.y,z:e.z,at:e.at}
   if(!sender&&other!==self||g.walking||g.room||g.garage||age>1.25||age<-.35)return
   const p=peers.list[sender?other:e.seat],now=performance.now()
   if(!p?.show||p.motion?.cut||p.session!==row[sender?13:12]||g.shared.link.id!==row[sender?12:13]||
      abs(g.vehicleY-e.y)>2||(g.x-e.x)**2+(g.z-e.z)**2>26**2)return
   const i=sender?14:17,vx=row[i]*.01,vz=row[i+1]*.01,yaw=row[i+2]*.001
   const pred=p.estimate
   if(!pred||now-pred.at>1350){
     if(!sender)receiveBump(g,p,{...e,nx:e.vx,nz:e.vz,deltaV:row[7]*.01},vx,vz,yaw,now)
     return
   }
   // Match the predicted impulse to this contact, never to a later one.
   if(pred.confirmed||abs(now-pred.at-age*1000)>480)return
   pred.confirmed=true
   const dx=vx-pred.vx,dz=vz-pred.vz
   const k=min(1,7/max(.01,Math.hypot(dx,dz)))
   p.correction={vx:dx*k,vz:dz*k,yaw:min(.85,max(-.85,yaw-pred.yaw)),until:now+280}
 }
 function correct(dt,now){
   for(const p of peers.list){
     const d=p.correction
     if(!d)continue
     if(now>d.until||!p.show||g.walking||g.room||g.garage){p.correction=null;continue}
     const k=1-Math.exp(-dt*21),s=sin(g.a),c=cos(g.a)
     g.speed+=k*(s*d.vx-c*d.vz);g.slide+=k*(c*d.vx+s*d.vz);g.v=abs(g.speed)
     g.yawRate=max(-3.65,min(3.65,g.yawRate+k*d.yaw))
     d.vx*=1-k;d.vz*=1-k;d.yaw*=1-k
   }
 }
 function resistance(p){
   let bent=0
   for(const e of patches){
     if(e.id!==19)continue
     const age=g.shared.time-e.at
     if(age<.22||age>=18)continue
     const d=(p.x-e.x)**2+(p.z-e.z)**2
     if(d<5&&abs(p.y-e.y)<2)bent=max(bent,e.strength*(1-age/18)*(1-d/5))
   }
   return 1-.63*bent
 }
 function receive(packet,wear){
   for(const p of peers.list)p.wear=p.scars=0
   for(const [seat,d,s] of wear||[]){
     const p=peers.list[seat];if(p){p.wear=d;p.scars=s}
   }
   if(!packet||packet.rev<state.rev)return
   state.ready=true;state.cell=packet.cell
   if(packet.ack&&flight.length){
     for(const row of flight){
       const index=writes.indexOf(row)
       if(index>=0)writes.splice(index,1)
     }
   }
   if(!packet.rows)return
   cones.fill(null);patches.length=0;state.rev=packet.rev
   const ids=new Set()
   for(const row of packet.rows){
     const [id,seq,stamp,X,Z,Y,angle,power,,seat]=row
     const at=stamp*.001,x=X*.01,z=Z*.01,y=Y*.01,key=seat+'/'+seq
     ids.add(key)
     const age=g.shared.time-at
     const fresh=age<.65&&seat!==self&&!seen.has(key)&&!g.room
     if(id<19){
       cones[id]=row
       if(fresh&&(x-g.x)**2+(z-g.z)**2<24**2)g.coneTime=g.time
     }else if(age<(id===19?18:30)){
       const e={id,seq,seat,x,y,z,at,vx:sin(angle*.001),vz:-cos(angle*.001),strength:id===19?power*.001:min(1,power/1800)}
       patches.push(e)
       if(id===25&&!seen.has(key))confirm(e,row,age)
       if(fresh&&id===19&&(x-g.x)**2+(z-g.z)**2<18**2)
         g.peerRustle={time:g.time,strength:e.strength/(1+Math.hypot(x-g.x,z-g.z)*.13)}
     }
   }
   seen.clear();for(const id of ids)seen.add(id)
   const pool=g.surfaces?.cones
   if(pool)for(let i=0;i<19;i++){
     const p=pool.items[i],row=cones[i]
     if(p.predicted&&writes.some(w=>w[1]===p.predicted))continue
     p.predicted=0
     if(p.row?.[1]===row?.[1]&&p.row?.[9]===row?.[9]){p.row=row;continue}
     p.row=row;p.moving=!!row;p.age=-1;p.dirty=true
     pool.active=1
   }
 }
 function dispose(){
   resetCones(g);g.peerRustle=null;g.foliage=null
   for(const p of peers.list)p.wear=p.scars=0
 }
 return state
}

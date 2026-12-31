// The venue owner supplies indoor actor poses. Receipts, stock, shift
// progress and player inventories never cross the wire.
const {min,max,round,sin,cos,atan2,exp}=Math
const actions=['','checked out','greeted a local','started a shift','finished a shift','picked up a parcel','delivered a parcel']
const tasks=['walk','order','queue','browse','sit','serve','till','stock']
export function actionText(kind,detail){
 if(kind===1&&detail)return ['','rested','changed outfits','checked out','changed outfits','serviced a car','checked out','changed station','tried a cap','inspected a car'][detail]||actions[1]
 return actions[kind]||'visited the counter'
}
const heading=a=>atan2(sin(a),cos(a))
const cm=v=>round(v*100)
const unit=v=>round((v||0)*100)
const valid=(row,n)=>Array.isArray(row)&&row.length===n&&row.every(Number.isSafeInteger)
const inRoom=(x,z)=>x>=-570&&x<=570&&z>=-460&&z<=1110
function pose(crew){
 const values=[]
 for(const p of crew){
   if(!p.inside){values.push(-1,0,0,0,0,0,0,0,0,0,0);continue}
   const flags=max(0,tasks.indexOf(p.action))+(p.purchase?8:0)+(p.panic?16:0)+(p.yielding?32:0)
   values.push(p.actorId,cm(p.x),cm(p.z),round(heading(p.angle)*1000),cm(p.speed),unit(p.look),
     unit(p.wave),unit(p.talk),unit(p.handoff),unit(p.alarm),flags)
 }
 return values
}
function readCast(a){
 if(!valid(a,66))return false
 for(let i=0;i<a.length;i+=11){
   if(a[i]<-1||a[i]>2000000||!inRoom(a[i+1],a[i+2])||Math.abs(a[i+3])>3142||
      a[i+4]<0||a[i+4]>600||Math.abs(a[i+5])>100||a[i+10]<0||a[i+10]>63)return false
   for(let k=6;k<=9;k++)if(a[i+k]<0||a[i+k]>100)return false
 }
 return true
}
function correct(p,s,row,i,blend){
 const id=row[i]
 if(id<0){p.inside=false;s.id=-1;return}
 if(s.id!==id)blend=1
 const x=row[i+1]*.01,z=row[i+2]*.01,a=row[i+3]*.001
 if(blend===1||Math.abs(s.x-x)+Math.abs(s.z-z)>1.5){s.x=x;s.z=z;s.angle=a}
 else{s.x+=blend*(x-s.x);s.z+=blend*(z-s.z);s.angle+=blend*heading(a-s.angle)}
 s.id=id;p.inside=true;p.actorId=id;p.x=s.x;p.z=s.z;p.angle=s.angle
 p.speed=row[i+4]*.01;p.look=row[i+5]*.01;p.wave=row[i+6]*.01
 p.talk=row[i+7]*.01;p.handoff=row[i+8]*.01;p.alarm=row[i+9]*.01
 const flags=row[i+10]
 p.action=tasks[flags&7];p.purchase=!!(flags&8);p.carry=+p.purchase
 p.panic=+(!!(flags&16));p.yielding=!!(flags&32)
}
export function createIndoorSync(g,seatId){
 const peers=[],pool=new Map(),outgoing=[],seen=new Map()
 const cast=Array.from({length:6},()=>({id:-1}))
 let receipt=null,generation=0,id=null,seq=Date.now()%1000000000,owner=seatId,lastAction='',until=0,shared=null,stamp=-1,lastPacket=0
 let disposed=false,gesture=0,hand=-1,started=0,actor=-1,visit
 function clear(){
   id=null;visit=null;peers.length=outgoing.length=0;pool.clear();seen.clear()
   for(const p of cast)p.id=-1
   lastAction='';shared=null;stamp=-1;owner=seatId;gesture=0;lastPacket=0
 }
 function active(){
   const stage=g.indoorStage
   if(disposed||!stage||!g.room||g.wheelTrip){
     if(id!==null)clear()
     return false
   }
   if(id!==g.room.id||visit!==stage.visit){clear();id=g.room.id;visit=stage.visit}
   return true
 }
 function animate(kind,detail,seat,now){
   gesture=kind;started=now;actor=seat
   hand=kind===2?detail:0
 }
 function action(kind,detail=0){
   if(!active()||!actions[kind])return
   const now=performance.now()
   outgoing.push({at:now,row:[++seq,kind,detail]})
   if(outgoing.length>5)outgoing.shift()
   receipt={id,at:now,row:outgoing.at(-1).row}
   animate(kind,detail,seatId,now)
 }
 function pack(){
   if(!active())return null
   const stage=g.indoorStage,d=g.drivers[g.driver],now=performance.now()
   while(outgoing.length&&now-outgoing[0].at>4000)outgoing.shift()
   return {id,player:[cm(stage.x),cm(stage.z),round(heading(stage.angle)*1000),cm(stage.speed),
     d.outfit,d.style||0,d.haircut??g.driver,(d.hat?1:0)+(d.build?2:0)],
     cast:owner===seatId?pose(stage.crew):[],actions:outgoing.map(e=>e.row)}
 }
 function receive(data,now){
   if(!active()||data?.id!==id||data.self!==seatId||!Number.isInteger(data.owner)||
      data.owner<0||data.owner>=60||!Array.isArray(data.peers))return
   lastPacket=now
   if(owner!==data.owner){
     owner=data.owner;shared=null;stamp=-1
     for(const p of cast)p.id=-1
   }
   if(owner!==seatId&&Number.isFinite(data.stamp)&&data.stamp>stamp&&readCast(data.cast)){
     stamp=data.stamp;shared=data.cast
   }
   peers.length=0;generation++
   for(const row of data.peers){
     if(!valid(row,9))continue
     const [seat,u,v,r,s,outfit,style,haircut,flags]=row
     if(seat===seatId||seat<0||seat>=60||!inRoom(u,v)||Math.abs(r)>3142||Math.abs(s)>500||
        outfit<0||outfit>4||style<0||style>2||haircut<0||haircut>3||flags<0||flags>3)continue
     let p=pool.get(seat)
     if(!p){p={seat,x:u*.01,z:v*.01,angle:r*.001,wave:0,talk:0};pool.set(seat,p)}
     if(p.generation===generation)continue
     p.generation=generation;p.tx=u*.01;p.tz=v*.01;p.ta=r*.001
     p.speed=s*.01;p.outfit=outfit;p.style=style;p.haircut=haircut
     p.hat=!!(flags&1);p.slim=!!(flags&2)
     p.name=g.meet?.peers?.list[seat]?.name
     peers.push(p)
   }
   for(const [seat,p] of pool)if(p.generation!==generation)pool.delete(seat)
   if(Array.isArray(data.actions))for(const row of data.actions){
     if(!valid(row,4))continue
     const [seat,n,k,d]=row
     if(seat===seatId||seat<0||seat>=60||n<=(seen.get(seat)??-1)||!actions[k]||d<0||d>9)continue
     seen.set(seat,n)
     lastAction='Driver '+(seat+1)+' '+actionText(k,d)
     until=now+2900;animate(k,d,seat,now)
   }
 }
 function update(dt,now=performance.now()){
   if(!active())return
   if(now-lastPacket>3000&&lastPacket){pool.clear();peers.length=0;shared=null}
   const blend=dt>0?1-exp(-dt*22):1
   const elapsed=(now-started)*.001
   const amount=gesture&&elapsed>0&&elapsed<1.5?sin(elapsed*Math.PI/1.5):0
   for(const p of peers){
     p.x+=(p.tx-p.x)*blend;p.z+=(p.tz-p.z)*blend;p.angle+=heading(p.ta-p.angle)*blend
     p.wave=p.seat===actor?amount*.73:0;p.talk=+!!p.wave
   }
   const crew=g.indoorStage.crew
   if(shared&&owner!==seatId){
     for(let i=0;i<crew.length;i++)correct(crew[i],cast[i],shared,i*11,blend)
   }
   if(amount&&crew[hand]?.inside){
     const p=crew[hand]
     p.talk=1
     if(gesture===1||gesture===5||gesture===6){p.wave=0;p.handoff=max(p.handoff||0,amount)}
     else p.wave=max(p.wave||0,amount*.85)
   }
 }
 function dispose(){disposed=true;clear()}
 return {pack,receive,dispose,update,action,peers,clear,seat:seatId,
   get exitAction(){return receipt&&!disposed&&performance.now()-receipt.at<2800?[receipt.id,...receipt.row]:null},get activePeers(){return peers.length},
   get lastAction(){return lastAction},get owner(){return owner},
   get notice(){return performance.now()<until?lastAction:''}}
}

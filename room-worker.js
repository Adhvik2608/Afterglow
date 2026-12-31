import {turnAvailable,issueTurn} from './turn-issuer.js'
import {conePose} from './cone-flight.js'
// Two-seat circuit relay and namespaced convoy rooms. D1 stores only the latest snapshot per seat.
// The worker creates no schema at runtime and never logs room data or keys.
const circuits = ['vesper','city','monaco','monza','spa','suzuka','silverstone','singapore','interlagos']
const levels = ['novice','racer','pro','elite','legend']
const id = () => crypto.randomUUID().replaceAll('-', '')
const valid = value => typeof value === 'string' && /^[0-9a-f]{32}$/.test(value)
const ttl = 60 * 60 * 1000
function reply(body,status=200) {
  return new Response(JSON.stringify(body), {status,headers:{
    'content-type':'application/json; charset=utf-8',
    'cache-control':'private, no-store, max-age=0',
    'x-content-type-options':'nosniff',
  }})
}
function settings(c) {
  if(!c || typeof c.city!=='boolean' || !Number.isInteger(c.stage) || c.stage<1 || c.stage>20 ||
      !circuits.includes(c.route) || !levels.includes(c.difficulty))return null
  if(c.duel===true)return c.route==='vesper'&&!c.city&&c.stage===1&&c.difficulty==='racer'?{city:false,route:'vesper',stage:1,difficulty:'racer',duel:true}:null
  return {city:c.city,route:c.route,stage:c.stage,difficulty:c.difficulty}
}
// Reject unbounded chunked bodies as well as excessive Content-Length.
async function read(request,max=49152) {
  if(!request.body || Number(request.headers.get('content-length')||0)>max) return null
  const reader=request.body.getReader(), decoder=new TextDecoder()
  let total=0, text=''
  for(;;){
    const part=await reader.read()
    if(part.done)break
    total+=part.value.byteLength
    if(total>max){await reader.cancel();return null}
    text+=decoder.decode(part.value,{stream:true})
  }
  return JSON.parse(text+decoder.decode())
}

export async function roomAPI(request,env) {
  if(new URL(request.url).pathname==='/api/backup')return backupAPI(request,env)
  if(new URL(request.url).pathname!=='/api/race')return reply({error:'Unknown room endpoint.'},404)
  if(request.method!=='POST')return reply({error:'POST required.'},405)
  if(request.headers.get('sec-fetch-site')==='cross-site' ||
      !/^application\/json\b/i.test(request.headers.get('content-type')||''))return reply({error:'Same-site JSON required.'},403)
  const msg=await read(request).catch(()=>null)
  if(!msg||typeof msg!=='object')return reply({error:'Invalid room request.'},400)
  const now=Date.now(), db=env.DB
  try {
    if(msg.action==='ice')return await issueTurn(msg,env,now,{valid,reply,seatKey,between})
    const turn=turnAvailable(env)||undefined
    if(typeof msg.action==='string'&&msg.action.startsWith('convoy.'))return await convoy(msg,db,now,turn)
    if(msg.action==='create'){
      const config=settings(msg.config)
      if(!config||config.city!==(config.route==='city')||config.city&&config.stage!==1)return reply({error:'Choose a supported event and difficulty.'},400)
      const code=id(), token=id()
      // Expiry is checked inside every statement, independently of cleanup.
      await db.batch([
        db.prepare('DELETE FROM vesper_rooms WHERE code IN (SELECT code FROM vesper_rooms WHERE expires<=? ORDER BY expires LIMIT 64)').bind(now),
        db.prepare('INSERT INTO vesper_rooms(code,expires,settings,h_key,h_seen) VALUES (?,?,?,?,?)').bind(code,now+ttl,JSON.stringify(config),token,now)
      ])
      return reply({code,token,turn,pulses:true,config,expires:now+ttl})
    }
    const code=msg.code
    if(!valid(code))return reply({error:'Invalid invite code.'},400)
    if(msg.action==='join'){
      const token=id()
      // Claim the only guest slot atomically even if two tabs open the link.
      const slot=await db.prepare(
        'UPDATE vesper_rooms SET g_key=?,g_seen=? WHERE code=? AND g_key IS NULL AND expires>? AND h_seen>? RETURNING settings,expires'
      ).bind(token,now,code,now,now-45000).first()
      if(!slot)return reply({error:'Room full, offline or expired. Ask for a fresh invite.'},409)
      return reply({code,token,turn,pulses:true,config:settings(JSON.parse(slot.settings)),expires:slot.expires})
    }
    const {token,host}=msg
    if(!valid(token)||typeof host!=='boolean')return reply({error:'Missing seat key.'},403)
    // Only these two compile-time identifiers are used in SQL interpolation.
    const us=host?'h':'g', them=host?'g':'h'
    // Motion only. Neither slot's heartbeat, audited distance nor finish
    // can be advanced by a parallel request. Compare sender sequence in SQL.
    // Advisory milliseconds from sampling to reaching the edge. Timing
    // metadata is never used for scoring, gate checks or room lifetime.
    const transit=Number.isInteger(msg.transit)?Math.max(0,Math.min(1400,msg.transit)):null
    if(msg.action==='race.pulse'){
      const f=msg.frame
      const tuple=typeof f==='string'&&f.length<=1800&&parseRace(f,host)
      if(!tuple||tuple[3].ready!==1||tuple[3].start===null)return reply({error:'Bad pose.'},400)
      const seq=tuple[0]
      const row=await db.prepare(`UPDATE vesper_rooms SET settings=json_set(settings,'$.${us}Pulse',json(?))
        WHERE code=? AND ${us}_key=? AND expires>? AND ${us}_seen>? AND ${them}_seen>?
        AND (json_extract(settings,'$.${us}Pulse[0]') IS NULL OR
        (json_extract(settings,'$.${us}Pulse[0]')<? AND json_extract(settings,'$.${us}Pulse[1]')<=?))
        RETURNING json_extract(settings,'$.${them}Pulse') AS nearby,
          ${them}_frame AS audited,${them}_seen AS seen,json_extract(settings,'$.${them}.seq') AS auditedSeq,
          json_extract(settings,'$.${them}.transit') AS transit`)
        .bind(JSON.stringify([seq,now,f,transit]),code,token,now,now-6000,now-6000,seq,now-60).first()
      if(!row)return reply({frame:null})
      const other=row.nearby&&JSON.parse(row.nearby)
      const newer=other&&other[0]>(row.auditedSeq||0)&&now-other[1]<1100
      const age=Math.max(0,now-(newer?other[1]:row.seen))
      return reply({age,transit:newer?other[3]:row.transit,
        frame:age>=1100?null:newer?other[2]:row.audited})
    }
    if(msg.action==='leave'){
      await db.prepare(`DELETE FROM vesper_rooms WHERE code=? AND ${us}_key=?`).bind(code,token).run()
      return reply({ok:true})
    }
    if(msg.action!=='sync')return reply({error:'Invalid action.'},400)
    const frame=msg.frame??null, sdp=msg.sdp??null
    if((frame!==null&&(typeof frame!=='string'||frame.length>9500))||
       (sdp!==null&&(typeof sdp!=='string'||sdp.length>23500||!sdp.startsWith('v=0')))){
      return reply({error:'Invalid packet.'},400)
    }
    // Per-seat compare-and-swap. The other seat has its own audit record,
    // so adjacent submits never clobber the other driver's result.
    const row=await db.prepare(`SELECT settings,${us}_seen AS seen FROM vesper_rooms
       WHERE code=? AND ${us}_key=? AND expires>?`).bind(code,token,now).first()
    if(!row)return msg.notifyClosed===true?reply({closed:true}):reply({error:'Race room closed.'},410)
    const config=JSON.parse(row.settings), prev=config[us]
    if(prev&&now-row.seen<40)return limited()
    const state=frame===null?(prev||{}):auditRace(frame,config,host,now)
    if(!state)return reply({error:'Malformed circuit snapshot.'},400)
    if(frame!==null)state.transit=transit
    // A delayed acknowledgement from a previous path must never erase a fresh offer.
    if(sdp!==null)state.generation=between(msg.generation,1,1000000)?msg.generation:0
    state.restart=between(msg.restart,1,1000000)?msg.restart:0
    const peer=await db.prepare(
      `UPDATE vesper_rooms SET ${us}_seen=?,${us}_frame=COALESCE(?,${us}_frame),${us}_sdp=COALESCE(?,${us}_sdp),
         settings=json_set(settings,'$.${us}',json(?)),
         ${them}_sdp=CASE WHEN ?=1 AND COALESCE(json_extract(settings,'$.${them}.generation'),0)=? THEN NULL ELSE ${them}_sdp END
       WHERE code=? AND ${us}_key=? AND expires>? AND ${us}_seen=?
       RETURNING ${them}_seen AS seen,${them}_frame AS frame,${them}_sdp AS sdp,settings`
    ).bind(now,frame,sdp,JSON.stringify(state),msg.gotSDP?1:0,between(msg.ack,1,1000000)?msg.ack:0,code,token,now,row.seen).first()
    if(!peer)return limited()
    const data=JSON.parse(peer.settings),other=data[them],pulse=data[them+'Pulse']
    const fresh=pulse&&now-pulse[1]<1100&&pulse[0]>(other?.seq||0)
    return reply({pulses:true,transit:fresh?pulse[3]:other?.transit,age:peer.seen==null?null:Math.max(0,now-peer.seen),poseAge:fresh?Math.max(0,now-pulse[1]):undefined,frame:fresh?pulse[2]:peer.frame,sdp:peer.sdp,generation:other?.generation||0,restart:other?.restart||0,
        ...(config.duel?{score:state.score??null,peerScore:other?.score??null}:{}),
        finish:state.finish||0,peerFinish:other?.finish||0,sector:state.sector||0,peerSector:other?.sector||0,
        correction:state.correct?state.distance:null,peerDistance:other?.distance||0})
  } catch {
    return reply({error:'Room service is temporarily unavailable.'},503)
  }
}

// Distances in centimetres from circuit.js and tracks.js. A unit test checks
// the table against all nine splines. The server owns the ordered split count,
// start epoch, maximum progress and final time. This is not a physics server.
const lapCm=[174948,242403,225000,309000,356000,312000,294000,273000,252000]
const limited=()=>reply({error:'Too many updates. Retry on the next tick.'},429)
function parseRace(frame,host){
  let tuple
  try{tuple=JSON.parse(frame)}catch{return null}
  if(!Array.isArray(tuple)||tuple.length!==4)return null
  const [seq,stamp,echo,p]=tuple, cars=p?.cars
  if(!Number.isSafeInteger(seq)||seq<1||!Number.isFinite(stamp)||!Number.isFinite(echo)||
     !p||p.v!==3||!Number.isSafeInteger(p.time)||Math.abs(p.time)>ttl||
     !(p.ready===0||p.ready===1)||!(p.start===null||Number.isSafeInteger(p.start))||
     !Array.isArray(cars)||cars.length!==(host?70:10))return null
  for(const value of cars)if(!Number.isSafeInteger(value)||Math.abs(value)>ttl)return null
  if(Math.abs(cars[1])>850||cars[2]<0||cars[2]>10500||Math.abs(cars[3])>1950||
     Math.abs(cars[4])>100||cars[5]<0||cars[5]>100||cars[9]<0)return null
  return tuple
}
function auditRace(frame,config,host,now){
  const tuple=parseRace(frame,host)
  if(!tuple)return null
  const [seq,,,p]=tuple,cars=p.cars
  const a={seq:0,sector:0,distance:0,ready:0,...config[host?'h':'g']}
  if(seq<a.seq)return null
  if(seq===a.seq||a.finish)return a
  a.seq=seq
  if(p.ready&&!a.ready){a.ready=1;a.readyAt=now}
  const line=lapCm[circuits.indexOf(config.route)],length=config.duel?line:3*line
  if(config.duel&&(!Number.isInteger(p.score)||p.score<0||p.score>8000))return null
  if(host&&!a.start&&a.ready&&config.g?.ready&&p.start!==null){
    // The start cannot predate the two ready handshakes, even when
    // someone reports a countdown far in the past.
    a.start=Math.max(a.readyAt||0,config.g.readyAt||0,now+Math.min(4800,p.start))
  }
  const start=host?a.start:config.h?.start
  if(!start||!a.ready||now<start)return a
  const reported=Math.min(cars[0],length)
  // March a 108m/s distance envelope with up to 450ms of jitter credit.
  // Reconnecting after a gap can consume elapsed time once, never replay it.
  const elapsed=now-start, budget=10.8*Math.max(0,now-(a.last??start))+(a.credit??4860)
  const max=a.distance+budget
  a.correct=reported>max+10
  if(a.correct)return a
  a.credit=Math.min(4860,Math.max(0,max-reported))
  a.last=now
  a.distance=Math.max(0,reported)
  // One accepted gate per distinct snapshot. After a lengthy outage the
  // missing gates are checked on consecutive syncs, never waived at the flag.
  const count=Math.min(9,Math.floor((a.distance+2)*9/length))
  if(a.sector<count)a.sector++
  if(a.sector===9&&count===9&&cars[9]>0&&cars[9]>=length/10.8&&
     Math.abs(cars[9]-p.time)<250&&cars[9]<=elapsed+1000){
    a.finish=Math.max(cars[9],elapsed-1250)
    if(config.duel)a.score=p.score
  }
  return a
}

// Convoy keys occupy a separate primary-key range. One row per driver keeps
// payloads bounded and avoids read-modify-write contention on a single room.
// A reconnect reuses the private seat key for 45s.
const lobbyKinds=['Cruise','Meet','Drag','Drift','Heist']
const seatKey=i=>String(i).padStart(2,'0')
const departed=()=>reply({error:'Convoy closed or seat expired.'},410)
function validPose(f){
  return Array.isArray(f)&&f.length===8&&f.every(Number.isSafeInteger)&&f[0]>0&&
    Math.abs(f[1])<=2147483647&&Math.abs(f[2])<=2147483647&&Math.abs(f[3])<=3142&&Math.abs(f[4])<=16000&&
    f[5]>=0&&f[5]<=16777215&&f[6]>=0&&f[6]<64&&f[7]>=0&&f[7]<=15&&(!(f[7]&8)||!!(f[7]&2))
}
function scoreEvent(event,f,last,then,now){
  if(!last||now<=then)return
  const dz=(last[2]-f[2])*.01,dx=(f[1]-last[1])*.01,d2=dz*dz+dx*dx
  const dt=(now-then)*.001
  if(dt>1.2||d2>(160*dt+3)**2||(f[7]&2)){
    event.launch=0
    return
  }
  if(event.kind==='Drag'){
    // Northbound 402 m sprint on Docklands, from the standing start.
    if(Math.abs(f[1]+26400)>1080||Math.abs(last[1]+26400)>1080){event.launch=0;return}
    if(last[2]>=34600&&f[2]<34600)event.launch=now-Math.round((34600-f[2])/(100*dz)*(now-then))
    if(event.launch&&last[2]>-5600&&f[2]<=-5600){
      const lap=now-event.launch-Math.round((-5600-f[2])/(100*dz)*(now-then))
      if(lap>=2500)event.best=Math.min(lap,event.best||Infinity)
      event.launch=0
    }
  }else if(event.kind==='Drift'&&d2>(7*dt)**2&&(f[7]&4)){
    const a=f[3]*.001
    const slide=Math.abs(dx*Math.cos(a)-dz*Math.sin(a))/Math.sqrt(d2)
    if(slide>.08)event.best=(event.best||0)+Math.round(slide*Math.min(42*dt,Math.sqrt(d2))*12)
  }
}
// Host h_sdp is unused in convoy rooms. It stores an optimistic, monotone
// checkpoint stream, independent of all four private pose/baseline writes.
const heistRoute=[
 ['Scout the exchange',0,31,15,1300,'Crew stop inside the ring'],
 ['Bridge the vault',6,31,7,3200,'One exits with F at the terminal · one stays behind the wheel'],
 ['Load the cases',0,31,18,1400,'Get back in with F · two cars hold position'],
 ['Run the blockade',0,-132,20,0,'Drive north through the gate'],
 ['Break contact',264,-132,20,0,'Turn east and cross the gate'],
 ['Deliver the cases',264,-264,18,1600,'Turn north and stop together at the safehouse'],
 ['Job complete',264,-264,18,0,'Return to Convoy to leave the crew']
]
// The getaway is measured on the 132 m city grid. The last 66 m follow
// the east-west seafront to the pedestrian entrance of Star Tide Pier.
const coastRoute=[
 ...heistRoute.slice(0,3),
 ['Ocean Drive',2640,0,22,0,'Go north to the junction, then east to the neon strip'],
 ['Mistral Hills',-2640,-2640,22,0,'Head west past Vesper Bay, then turn north into the hills'],
 ['Star Tide Pier',-5346,-5148,18,1600,'Follow the west coast north and park at the Ferris wheel'],
 ['Coast to coast complete',-5346,-5148,18,0,'Return to Convoy to leave the crew']
]
function validWalker(p){
 // V5 sends eight fields. The optional last field gives the absolute
 // floor level in centimetres, independent of a jump above that surface.
 return Array.isArray(p)&&(p.length===8||p.length===9)&&p.every(Number.isSafeInteger)&&
  (p.length===8||Math.abs(p[8])<=1000000)&&
  Math.abs(p[0])<=2147483647&&Math.abs(p[1])<=2147483647&&Math.abs(p[2])<=3142&&
  Math.abs(p[3])<=1600&&p[4]>=0&&p[4]<2&&p[5]>=0&&p[5]<5&&p[6]>=0&&p[6]<=1&&p[7]>=0&&p[7]<500
}
function crewSize(bits){return (bits&1)+(bits>>1&1)+(bits>>2&1)+(bits>>3&1)}
async function heistStep(db,host,raw,crew,now,seat,members,coast){
 const route=coast?coastRoute:heistRoute
 const job=raw?JSON.parse(raw):{stage:0,mask:0,hold:0,last:0,winners:0}
 const step=job.stage,prevMask=job.mask,prevHold=job.hold,[,x,z,r,ms]=route[step]
 // Coast gates are kilometres apart. Even if all cars disappear and
 // rejoin, the crew clock must allow the shortest legal drive since the
 // previous gate. Deduct both gate radii and a little network jitter.
 let early=false
 if(coast&&step>=3&&step<6){
   const previous=route[step-1]
   const metres=Math.abs(x-previous[1])+Math.abs(z-previous[2])-r-previous[3]
   early=now-(job.leg||job.escape)+500<metres*1000/160
 }
 let eligible=0,hackers=0,drivers=0,present=0
 if(step<6){
  for(const [id,car,walker,seen,legal] of crew){
   if(early||!legal||now-seen>1500||car[7]&8)continue
   const bit=1<<id
   present|=bit
   const vx=car[1]*.01-x,vz=car[2]*.01-z
   if(car[7]&2){
     // The exchange terminal is at street level. A rooftop directly
     // over the ring cannot establish a link.
     if(step===1&&walker&&Math.abs((walker[8]??0)+walker[7])<=200&&(walker[0]*.01-x)**2+(walker[1]*.01-z)**2<=r*r&&Math.abs(walker[3])<120)hackers|=bit
   }else if(step===1){
     if(vx*vx+vz*vz<=23**2&&Math.abs(car[4])<=180)drivers|=bit
   }else if(vx*vx+vz*vz<=r*r&&(!ms||Math.abs(car[4])<=180))eligible|=bit
  }
  if(step===1)eligible=hackers|drivers
  // Every connected player must commit. Through-gates latch separately,
  // so the lead car can keep going. A short drop pauses the whole crew.
  job.mask=ms?eligible:(job.mask|eligible)&members
  const enough=crewSize(members)>=2&&(present&job.mask)===members&&(step!==1||hackers&&drivers)
  if(!enough)job.hold=0
  else if(!job.hold||now-job.last>1650)job.hold=now
  if(enough&&now-job.hold>=ms){
    if(step===1)job.link=hackers
    if(step===2)job.escape=now
    if(coast&&step>=2&&step<=4)job.leg=now
    if(step===5){job.winners=eligible;job.finish=now}
    job.stage++;job.mask=job.hold=0
  }
  const heartbeat=job.hold&&now-job.last>=500
  if(heartbeat||prevHold!==job.hold||prevMask!==job.mask||step!==job.stage)job.last=now
  // At most one competing update can advance the same checkpoint.
  if(heartbeat||prevHold!==job.hold||prevMask!==job.mask||step!==job.stage){
   const after=await db.prepare('UPDATE vesper_rooms SET h_sdp=? WHERE code=? AND h_sdp IS ? RETURNING code')
    .bind(JSON.stringify(job),host,raw||null).first()
   if(!after){
    const latest=await db.prepare('SELECT h_sdp FROM vesper_rooms WHERE code=?').bind(host).first()
    if(latest?.h_sdp)Object.assign(job,JSON.parse(latest.h_sdp))
   }
  }
 }
 const [title,goalX,goalZ,radius,hold,hint]=route[job.stage]
 return {title,goalX,goalZ,radius,hint,route:coast?'coast':'relay',stage:job.stage,ready:crewSize(job.mask),
  mask:job.mask,progress:hold&&job.hold?Math.max(0,Math.min(1,(now-job.hold)/hold)):0,
  members,link:job.link||hackers,drivers,elapsed:job.escape?Math.max(0,(job.finish||now)-job.escape):0,
  driver:!!drivers,hacker:!!hackers,reward:job.winners&(1<<seat)?(coast?42500:8500):0}
}

// Keep the shared city in the existing convoy seat transaction. Settings holds
// compact metadata, and the convoy-only spare column holds one current roster.
// Legacy senders and the separate two-seat circuit use neither extension.
const between=(n,a,b)=>Number.isSafeInteger(n)&&n>=a&&n<=b
const ints=(a,n)=>Array.isArray(a)&&a.length===n&&a.every(x=>(x|0)===x)
function rosterRows(a,max){
  if(!Array.isArray(a)||a.length>6*max||a.length%6||!ints(a,a.length))return false
  for(let i=0;i<a.length;i+=6)if(Math.abs(a[i])>1000000||Math.abs(a[i+1])>1000000)return false
  return true
}
// One extra row per convoy, outside seat range. It is created on first
// contact and goes away with the room. An ordinary poll still uses two
// statements. Only new contact batches contend for the revision.
// Coordinates are centimetres. A 5 x 5 interest window guarantees at
// least 192 m of coverage as a player crosses a cell boundary.
const sector=x=>Math.floor(x/9600)
function interested(x,z,u,v){return Math.abs(sector(x)-sector(u))<=2&&Math.abs(sector(z)-sector(v))<=2}
function validScenery(p){
 return between(p.rev,0,2147483647)&&(p.cell==null||ints(p.cell,2))&&Array.isArray(p.writes)&&p.writes.length<=12&&p.writes.every(a=>
   Array.isArray(a)&&ints(a,a[0]===25?19:10)&&between(a[0],0,25)&&
   (a[0]!==25||between(a[10],0,59)&&a[11]>0&&a[12]>0&&
     a.slice(13).every((v,i)=>Math.abs(v)<=(i%3===2?3650:15000)))&&a[1]>0&&between(a[2],0,4000000)&&Math.abs(a[5])<=1000000&&
   Math.abs(a[6])<=3142&&Math.abs(a[7])<=15000&&a[7]!==0&&
   (a[0]<19?a[8]>=0:a[8]===0&&a[7]>0&&(a[0]!==19||a[7]<=1000))&&between(a[9],0,1000))
}
async function sceneryFrame(db,m,prior,host,now){
 const packet=m.world.scenery,clock=now-prior.expires+ttl,key=host.slice(0,-2)+'FX'
 let rev=prior.revision||0,raw=prior.patches
 const f=m.frame
 for(let tries=0;tries<4;tries++){
   if(!packet.writes.length||m.world.indoor||m.foot)
     return {rev,rows:rev!==packet.rev||prior.changeCell?JSON.parse(raw||'[]'):undefined,ack:true}
   const rows=JSON.parse(raw||'[]')
   let changed=false
   for(const input of packet.writes){
     const [id,seq,at,x,z,y,a,force,previous,wet]=input
     if(rows.some(r=>r[9]===m.seat&&r[1]===seq))continue
     if((x-f[1])**2+(z-f[2])**2>6500**2||at>clock+750||at<clock-4000)continue
     if(m.vehicleY!=null&&Math.abs(y-m.vehicleY)>900)continue
     const stamp=Math.min(clock,Math.max(0,at))
     let X=x,Z=z
     if(id<19){
       const old=rows.findIndex(r=>r[0]===id),r=rows[old]
       if(previous!==(r?.[1]||0)||r&&stamp-r[2]<2000)continue
       const centre=r?conePose({},r,2):{x:1452+Math.max(.45,7.5-Math.min(id,18-id)*1.39),z:-4244-id*5.2}
       X=Math.round(100*centre.x);Z=Math.round(100*centre.z)
       if((X-x)**2+(Z-z)**2>100**2||Math.abs(y)>125)continue
       if(old>=0)rows.splice(old,1)
     }
     if(id===23&&rows.some(r=>r[0]===23&&r[9]!==m.seat&&Math.abs(r[2]-stamp)<520&&(X-r[3])**2+(Z-r[4])**2<320**2))continue
     if(id===25){
       const [other,source,target]=input.slice(10)
       if(other===m.seat||source!==m.world.radio?.id)continue
       const car=JSON.parse(prior.list).find(r=>+r[0]===other)
       if(!car?.[1]||now-car[2]>1950||car[8]?.radio?.[0]!==target)continue
       const peer=JSON.parse(car[1])
       if((peer[1]-X)**2+(peer[2]-Z)**2>6500**2||car[7]!=null&&Math.abs(y-car[7])>900)continue
       // One confirmed impulse pair, even when both drivers predict it.
       if(rows.some(r=>r[0]===25&&Math.abs(r[2]-stamp)<950&&(
         r[9]===m.seat&&r[11]===other&&r[12]===source&&r[13]===target||
         r[9]===other&&r[11]===m.seat&&r[12]===target&&r[13]===source)))continue
     }
     rows.push([id,seq,stamp,X,Z,y,a,force,previous,m.seat,wet,...input.slice(10)])
     changed=true
   }
   if(!changed)return {rev,rows,ack:true}
   const cones=rows.filter(r=>r[0]<19)
   const brush=rows.filter(r=>r[0]===19&&clock-r[2]<18000).slice(-40)
   const chips=rows.filter(r=>r[0]>19&&clock-r[2]<30000).slice(-24)
   const next=cones.concat(brush,chips)
   const written=await db.prepare(`INSERT INTO vesper_rooms(code,expires,settings,h_key,h_seen)
     SELECT ?,?,?,?,? WHERE EXISTS (SELECT 1 FROM vesper_rooms WHERE code=? AND expires>?)
     ON CONFLICT(code) DO UPDATE SET settings=excluded.settings,h_seen=excluded.h_seen
     WHERE vesper_rooms.h_seen=? RETURNING h_seen`)
     .bind(key,prior.expires,JSON.stringify(next),'fx',rev+1,host,now,rev).first()
   if(written)return {rev:rev+1,rows:next,ack:true}
   const latest=await db.prepare('SELECT h_seen,settings FROM vesper_rooms WHERE code=?').bind(key).first()
   if(!latest)break
   raw=latest.settings;rev=latest.h_seen
 }
 // Keep the inputs queued if simultaneous writers occupied every retry.
 return {rev,rows:JSON.parse(raw||'[]'),ack:false}
}
function worldPacket(w,frame,foot){
  if(w.radio!=null){
    const r=w.radio
    if(r.tick!=null&&(!between(r.tick,1,4294967295)||!between(r.lift,-16000,16000)))return false
    if(!between(r.id,1,2147483647)||typeof r.name!=='string'||r.name.length>24||/[\x00-\x1f\u202a-\u202e\u2066-\u2069]/.test(r.name)||
      !between(r.slide,-16000,16000)||!between(r.yaw,-5000,5000)||!Array.isArray(r.signals)||r.signals.length>4||
      !r.signals.every(a=>Array.isArray(a)&&a.length===4&&between(a[0],0,59)&&between(a[1],1,2147483647)&&between(a[2],1,2147483647)&&typeof a[3]==='string'&&a[3].startsWith('v=0')&&a[3].length<7800))return false
  }
  if(w.scenery!=null&&!validScenery(w.scenery))return false
  if(w.wear!=null&&(!ints(w.wear,2)||!w.wear.some(Boolean)))return false
  if(w.exit!=null&&(!Array.isArray(w.exit)||w.exit.length!==4||!between(w.exit[0],0,4297967295)||
     !between(w.exit[1],1,2147483647)||!between(w.exit[2],1,6)||!between(w.exit[3],0,9)))return false
  if(w.talk!=null&&(!ints(w.talk,2)||!between(w.talk[0],0,47)||w.talk[1]<=0))return false
  const sky=w.climate
  if(sky!=null&&(!ints(sky,5)||!between(sky[0],0,5)||!between(sky[1],0,1439)||!between(sky[2],0,600)||sky[3]<0||!between(sky[4],0,1000)))return false
  if(w.v!==1||!between(w.clock,0,4)||!between(w.density,0,100)||
    !Array.isArray(w.events)||w.events.length>6||
    !w.events.every(a=>(ints(a,11)||ints(a,13)&&between(a[11],0,3)&&Math.abs(a[12])<=1000000)&&a[0]>0&&between(a[1],a.length===13?-63:-3,59)&&Math.abs(a[4])<=1000&&
      Math.abs(a[5])<=1000&&between(a[6],160,50000)&&Math.abs(a[7])<=16000&&
      Math.abs(a[8])<=16000&&Math.abs(a[9])<=3650&&between(a[10],0,59)))return false
  const b=w.indoor
  if(b!=null&&(!(frame[7]&8)||!foot||!between(b.id,0,4297967295)||!ints(b.player,8)||
     Math.abs(b.player[0])>10000||Math.abs(b.player[1])>10000||Math.abs(b.player[2])>3142||
     !(ints(b.cast,0)||ints(b.cast,66))||!Array.isArray(b.actions)||b.actions.length>5||
     !b.actions.every(a=>ints(a,3)&&a[0]>0&&between(a[1],1,6)&&between(a[2],0,9))))return false
  return w.street==null||(!b&&rosterRows(w.street.cars,60)&&rosterRows(w.street.people,48))
}
function sharedWorld(m,event,rows,now,expires){
  const self=m.seat,w=m.world,f=m.frame,b=w.indoor,prev=event.world
  const state=event.world={clock:w.clock,density:w.density,idle:w.idle===true,events:[],stamp:0}
  if(w.radio){
    const {id,name,slide,yaw,signals}=w.radio
    state.radio=[id,name,slide,yaw]
    if(w.radio.tick)state.motion=[w.radio.tick,w.radio.lift]
    event.links={}
    for(const [n,target,tag,sdp] of signals)event.links[n]=[target,tag,sdp]
  }else delete event.links
  if(w.wear)state.wear=w.wear
  if(w.climate&&self===0)state.climate=w.climate
  if(w.talk&&event.foot&&!b)state.talk=w.talk
  if(b)state.inside={id:b.id,player:b.player,cast:b.cast,actions:b.actions}
  // A quick checkout and exit can occur entirely between polls. Finish
  // delivering the final gesture, without leaving a phantom visitor behind.
  else if(w.exit){
    const old=prev?.farewell
    if(old&&old.id===w.exit[0]&&old.actions[0][0]===w.exit[1]){
      if(now-old.at<3000)state.farewell=old
    }else if(prev?.inside?.id===w.exit[0]){
      state.farewell={id:w.exit[0],actions:[w.exit.slice(1)],at:now}
    }
  }
  const seats=[]
  function add(n,p,foot,time,data,raw){
    if(!data||now-time>1950)return
    seats.push({n,x:foot?foot[0]:p[1],z:foot?foot[1]:p[2],data,raw,inside:!!(p[7]&8),time})
  }
  add(self,f,event.foot,now,state,null)
  for(const [slot,value,time,,foot,,,,data,raw] of rows)if(+slot!==self&&value&&data)add(+slot,JSON.parse(value),foot,time,data,raw)
  // Every request sees the same deterministic order. A paused player yields
  // authority to a driving peer. Distant groups can each populate their roads.
  seats.sort((a,b)=>+a.data.idle-+b.data.idle||a.n-b.n)
  const me=seats.find(x=>x.n===self),host=seats.find(x=>x.n===0)?.data||state
  const dist=(a,b)=>(a.x-b.x)**2+(a.z-b.z)**2
  const hubs=[]
  for(const s of seats){
    if(s.inside)continue
    let best=20000**2
    for(const h of hubs){
      const r=dist(h,s)
      if(r<=best){s.hub=h;best=r}
    }
    if(!s.hub){s.hub=s;hubs.push(s)}
  }
  const radio=[],wear=[],h=me.hub,owner=h?.n??self,events=[],shops=[],talks=[]
  let roster=null,street=null
  if(h===me&&w.street){
    roster=JSON.stringify([w.street.cars,w.street.people])
    state.stamp=now
  }else if(h&&h.raw&&h.data.stamp&&(h.data.stamp!==w.ack||w.source!=null&&w.source!==owner)){
    const [cars,people]=JSON.parse(h.raw)
    street={cars,people}
  }
  // A short, idempotent ring survives missed polls. Never accept updates to a
  // distant traffic slot or collision impulses from an unrelated street.
  for(const a of w.events){
    if(state.events.some(r=>r[1]===a[0]))continue
    const prior=prev?.events?.find(r=>r[1]===a[0])
    if(prior){if(now-prior[0]<3200)state.events.push(prior);continue}
    if(!h||a[1]>-4&&a[10]!==owner||a[1]===-3&&owner!==self)continue
    if((a[2]-f[1])**2+(a[3]-f[2])**2>(a[1]===-3?31000:6500)**2)continue
    if(a[1]<=-4){
      const target=seats.find(s=>s.n===-a[1]-4)
      if(!target||target===me||dist(me,target)>2100**2||target.inside||Math.hypot(a[7],a[8])>15000)continue
    }
    state.events.push([now,...a])
  }
  let indoor=null
  if(b){
    const visitors=seats.filter(s=>s.data.inside?.id===b.id).sort((a,b)=>a.n-b.n)
    const chief=visitors[0]
    const peers=[],actions=[]
    for(const s of visitors)if(s!==me){
      const v=s.data.inside
      peers.push([s.n,...v.player])
      for(const a of v.actions)actions.push([s.n,...a])
    }
    const cast=chief.data.inside.cast
    indoor={id:b.id,self,owner:chief.n,stamp:chief.time,cast:chief!==me&&cast.length?cast:null,peers,actions}
  }
  for(const s of seats)if(s!==me){
    if(w.radio&&s.data.radio&&dist(me,s)<20000**2){
      const row=[s.n,...s.data.radio]
      const link=rows.find(a=>+a[0]===s.n)?.[10]
      if(link&&link[0]===w.radio.id)row.push(link[1],link[2])
      if(s.data.motion){row[7]=s.data.motion[0];row[8]=s.data.motion[1]}
      radio.push(row)
    }
    if(s.data.wear&&dist(me,s)<20000**2)wear.push([s.n,...s.data.wear])
    for(const [t,...a] of s.data.events){
      if(now-t<3200&&(a[2]-me.x)**2+(a[3]-me.z)**2<22000**2)events.push([s.n,t,...a])
    }
    if(h===me&&s.hub===h&&s.data.talk)talks.push([s.n,...s.data.talk,s.x,s.z])
    const v=s.data.inside||s.data.farewell
    if(s.data.farewell&&v.id===b?.id&&indoor)indoor.actions.push([s.n,...v.actions[0]])
    if(v&&v.id!==b?.id&&dist(me,s)<17000**2)for(const a of v.actions)shops.push([s.n,v.id,...a])
  }
  events.sort((a,b)=>a[1]-b[1])
  return {roster,body:{v:1,self,owner,street,radio:radio.length?radio:undefined,wear:wear.length?wear:undefined,stamp:h?.data.stamp||0,age:h?.data.stamp?Math.max(0,now-h.data.stamp):0,
    time:now-expires+ttl,climate:host.climate,clock:host.clock,density:host.density,indoor,talks,events:events.slice(-32),shops:shops.slice(-32)}}
}

// Small, independently paced motion updates for peers without a direct
// path. A single conditional update also reads nearby samples. No mission,
// ownership, credits or inactivity timer can change on this endpoint.
async function motionPulse(m,db,now,key,host,end){
 const {frame,foot,y,turn,side,lift,session}=m
 if(!validPose(frame)||!between(frame[0],1,4294967295)||!between(session,1,2147483647)||
    !between(y,-1000000,1000000)||!between(turn,-5000,5000)||!between(side,-16000,16000)||!between(lift,-16000,16000)||
    (foot!=null&&(!validWalker(foot)||!(frame[7]&2))))return reply({error:'Invalid motion sample.'},400)
 const x=foot?foot[0]:frame[1],z=foot?foot[1]:frame[2]
 const h=m.contact
 if(h!=null&&(!ints(h,14)||h[0]<=0||h[1]<=0||!between(h[2],-63,-4)||h[2]===-4-m.seat||
    Math.hypot(h[3]-x,h[4]-z)>2100||Math.hypot(h[5],h[6])>1002||!between(h[7],160,15000)||
    Math.hypot(h[8],h[9])>15000||Math.abs(h[10])>3650||h[12]!==2||Math.abs(h[13]-y)>900))
   return reply({error:'Invalid contact hint.'},400)
 const sample=[session,frame,foot||null,y,side,turn,lift,now,x,z]
 if(h)sample.push(h)
 if(between(m.uplink,0,700))sample[11]=m.uplink
 const row=JSON.stringify(sample)
 const saved=await db.prepare(`UPDATE vesper_rooms SET settings=json_set(settings,'$.pulse',json(?))
   WHERE code=? AND h_key=? AND expires>? AND h_seen>? AND json_extract(settings,'$.world.radio[0]')=?
    AND (json_extract(settings,'$.pulse[0]') IS NOT ? OR
      (json_extract(settings,'$.pulse[1][0]')<? AND json_extract(settings,'$.pulse[7]')<=?))
   RETURNING (SELECT json_group_array(json_array(substr(code,-2),json_extract(settings,'$.pulse')))
     FROM vesper_rooms WHERE code BETWEEN ? AND ? AND code<>? AND h_seen>?
     AND json_extract(settings,'$.pulse[7]')>? AND json_extract(settings,'$.world.radio[0]')=json_extract(settings,'$.pulse[0]')
     AND abs(json_extract(settings,'$.pulse[8]')-?)<=17000 AND abs(json_extract(settings,'$.pulse[9]')-?)<=17000) AS nearby`)
    .bind(row,key,m.token,now,now-6000,session,session,frame[0],now-60,host,end,key,now-6000,now-1100,x,z).first()
 if(!saved)return reply({near:[]})
 const peers=JSON.parse(saved.nearby)
 const distance=([,a])=>(a[8]-x)**2+(a[9]-z)**2
 const near=peers.filter(p=>distance(p)<=17000**2).sort((a,b)=>distance(a)-distance(b)).slice(0,12)
 for(const pair of near){
   const a=pair[1]
   if(a.length>11){
     pair.push(a[11]+Math.max(0,now-a[7]))
     a.length=a[10]?11:10
   }
   const h=a[10]
   if(h&&(h[0]!==session||h[2]!==-4-m.seat||now-a[7]>500||Math.hypot(h[3]-x,h[4]-z)>1200))a.length=10
 }
 return reply({near})
}

async function convoy(m,db,now,turn){
  const op=m.action.slice(7),fresh=now-45000
  if(op==='create'){
    if(!lobbyKinds.includes(m.kind))return reply({error:'Choose a convoy type.'},400)
    if(m.route!=null&&(m.kind!=='Heist'||m.route!=='relay'&&m.route!=='coast'))return reply({error:'Choose a supported heist route.'},400)
    const config={kind:m.kind}
    if(m.kind==='Heist')config.route=m.route==='coast'?'coast':'relay'
    const code=id(),token=id(),expires=now+ttl
    await db.batch([
      db.prepare('DELETE FROM vesper_rooms WHERE code IN (SELECT code FROM vesper_rooms WHERE expires<=? ORDER BY expires LIMIT 64)').bind(now),
      db.prepare('INSERT INTO vesper_rooms(code,expires,settings,h_key,h_seen) VALUES (?,?,?,?,?)')
        .bind('meet:'+code+':00',expires,JSON.stringify(config),token,now)
    ])
    return reply({code,token,turn,seat:0,...config,expires})
  }
  const code=m.code
  if(!valid(code))return reply({error:'Enter the full convoy code.'},400)
  const prefix='meet:'+code+':',host=prefix+'00',end=prefix+'59'
  if(op==='join'){
    const token=id()
    // Atomic claim, including expired parking spaces. Scope the range scan
    // to this room's 60 keys. Never return another driver's private token.
    const row=await db.prepare(`WITH RECURSIVE space(n) AS (SELECT 1 UNION ALL SELECT n+1 FROM space WHERE n<59)
      INSERT OR REPLACE INTO vesper_rooms(code,expires,settings,h_key,h_seen)
      SELECT ?||printf('%02d',n),r.expires,json_object('kind',json_extract(r.settings,'$.kind'),
        'route',json_extract(r.settings,'$.route')),?,?
      FROM space JOIN vesper_rooms r ON r.code=? AND r.expires>? AND r.h_seen>?
      WHERE (json_extract(r.settings,'$.kind')!='Heist' OR (n<=3 AND COALESCE(json_extract(r.h_sdp,'$.stage'),0)<6))
        AND NOT EXISTS (SELECT 1 FROM vesper_rooms o WHERE o.code=?||printf('%02d',n) AND o.h_seen>?)
      ORDER BY n LIMIT 1 RETURNING code,settings,expires`)
      .bind(prefix,token,now,host,now,fresh,prefix,fresh).first()
    if(!row)return reply({error:'Convoy full, offline or expired.'},409)
    const config=JSON.parse(row.settings)
    return reply({code,token,turn,seat:+row.code.slice(-2),kind:config.kind,
      route:config.kind==='Heist'?config.route||'relay':undefined,expires:row.expires})
  }
  if(!Number.isInteger(m.seat)||m.seat<0||m.seat>=60||!valid(m.token))return reply({error:'Invalid seat.'},403)
  const key=prefix+seatKey(m.seat)
  if(op==='pulse')return motionPulse(m,db,now,key,host,end)
  if(op==='leave'){
    if(m.seat===0)await db.prepare(`DELETE FROM vesper_rooms WHERE (code BETWEEN ? AND ? OR code=?)
      AND EXISTS (SELECT 1 FROM vesper_rooms WHERE code=? AND h_key=?)`).bind(host,end,prefix+'FX',host,m.token).run()
    else await db.prepare('DELETE FROM vesper_rooms WHERE code=? AND h_key=?').bind(key,m.token).run()
    return reply({ok:true})
  }
  if(m.vehicleY!==undefined&&(!Number.isSafeInteger(m.vehicleY)||Math.abs(m.vehicleY)>1000000))return reply({error:'Invalid vehicle elevation.'},400)
  if(op!=='sync'||!validPose(m.frame)||m.foot!=null&&(!(m.frame[7]&2)||!validWalker(m.foot)))return reply({error:'Invalid convoy snapshot.'},400)
  if(m.world!=null&&!worldPacket(m.world,m.frame,m.foot))return reply({error:'Invalid shared city snapshot.'},400)
  const f=m.frame,ox=m.foot?m.foot[0]:f[1],oz=m.foot?m.foot[1]:f[2]
  // Read the authenticated seat, mission and active participants together.
  // Far streets still contribute to elections and map markers. Exclude their
  // much larger rosters in SQL, before the results leave the database.
  const city=m.world?`,json_extract(settings,'$.world'),
      CASE WHEN g_key IS NOT NULL AND h_seen>?
        AND abs(coalesce(json_extract(settings,'$.foot[0]'),json_extract(h_frame,'$[1]'))-?)<=20000
        AND abs(coalesce(json_extract(settings,'$.foot[1]'),json_extract(h_frame,'$[2]'))-?)<=20000
      THEN g_key END,json_extract(settings,'$.links."${m.seat}"')`:''
  const args=m.world?[now-1951,ox,oz]:[]
  const props=m.world?.scenery
  const extra=props?`(SELECT h_seen FROM vesper_rooms WHERE code=?) AS revision,
     (SELECT settings FROM vesper_rooms WHERE code=? AND (h_seen<>? OR ?=1)) AS patches,`:''
  const changeCell=props&&(props.cell?.[0]!==sector(ox)||props.cell?.[1]!==sector(oz))
  if(props)args.unshift(prefix+'FX',prefix+'FX',props.rev,+(changeCell||!!props.writes.length))
  const prior=await db.prepare(`SELECT h_seen,h_frame,g_frame,settings,g_sdp,expires,
      (SELECT h_sdp FROM vesper_rooms WHERE code=?) AS mission,
      ${extra}(SELECT json_group_array(json_array(substr(code,-2),h_frame,h_seen,
        json_extract(settings,'$.best'),json_extract(settings,'$.foot'),json_extract(settings,'$.lock'),
        json_extract(settings,'$.pin'),json_extract(settings,'$.vehicleY')${city}))
       FROM vesper_rooms WHERE code BETWEEN ? AND ? AND h_seen>? AND code<>?) AS list
      FROM vesper_rooms WHERE code=? AND h_key=? AND h_seen>? AND expires>? AND EXISTS
        (SELECT 1 FROM vesper_rooms WHERE code=? AND h_seen>?)`)
      .bind(host,...args,host,end,now-3800,key,key,m.token,fresh,now,host,fresh).first()
  if(!prior)return departed()
  const old=prior.h_frame?JSON.parse(prior.h_frame):null
  if(old&&(now-prior.h_seen<85||old[0]>=f[0]))return limited()
  const event=JSON.parse(prior.settings)
  event.foot=m.foot||null
  event.vehicleY=m.vehicleY
  const navigation=event.kind==='Cruise'&&m.navigation===1
  // Only the owner may pin the current server-accepted location. Updates
  // commit alongside the host pose under its existing sequence guard.
  if(navigation&&m.seat===0){
    if(m.pin===1){
      const a=event.foot||f
      const k=event.foot?0:1
      event.pin=[a[k],a[k+1],a[k+2],3]
    }else if(m.pin===-1)delete event.pin
  }
  if(event.kind==='Heist'){
    // A jump or rapid vehicle change cannot immediately complete a gate.
    const dt=(now-prior.h_seen)*.001
    if(old&&dt<3&&((f[1]-old[1])**2+(f[2]-old[2])**2>(350+dt*15500)**2||
       event.foot&&(event.foot[0]-f[1])**2+(event.foot[1]-f[2])**2>3800**2)){
      event.lock=now+3000
    }
  }
  scoreEvent(event,f,old,prior.h_seen,now)
  const near=[],far=[],active=JSON.parse(prior.list)
  let heights
  let best=event.best||0,leader=best?m.seat:-1,count=1
  const crew=[[m.seat,f,event.foot,now,!(event.lock>now)]],walk=[]
  let members=1<<m.seat
  let target=null
  if(navigation&&m.seat===0)target=event.pin||[f[1],f[2],f[3],0]
  for(const [slot,value,seen,points,foot,lock,pin,vehicleY] of active){
    const seat=+slot
    if(seat===m.seat)continue
    count++;members|=1<<seat
    if(points&&(!best||(event.kind==='Drag'?points<best:points>best))){best=points;leader=seat}
    if(!value)continue
    const p=JSON.parse(value)
    if(navigation&&seat===0)target=pin||(foot?[foot[0],foot[1],foot[2],p[7]&8?2:1]:[p[1],p[2],p[3],0])
    if(event.kind==='Heist')crew.push([seat,p,foot,seen,!(lock>now)])
    const dx=ox-p[1],dz=oz-p[2]
    const fx=foot?foot[0]:p[1],fz=foot?foot[1]:p[2]
    if(interested(ox,oz,p[1],p[2])&&dx*dx+dz*dz<=17000*17000||foot&&interested(ox,oz,fx,fz)&&(ox-fx)**2+(oz-fz)**2<=17000**2){
      // The packed delta keeps exactly the same seat order. Missing entries
      // represent older senders and are reconstructed from terrain locally.
      if(m.levels===1&&vehicleY!=null)(heights??=[])[near.length]=vehicleY
      near.push([seat,...p,Math.max(0,now-seen)])
      if(foot){
        const sample=[seat,...foot]
        if(m.levels!==1&&sample.length>9)sample.length=9
        walk.push(sample)
      }
    }else if(f[0]%8===1)far.push(seat,Math.round(fx/100),Math.round(fz/100))
  }
  const result={near,far,count,best,leader,score:event.best||0,running:event.launch?now-event.launch:0}
  // Each convoy row has a private receiver baseline in its otherwise unused
  // guest-frame column. This never alters the two-seat race or backup schema.
  // Keep the accepted pose and the baseline under the same compare-and-swap.
  let roster=null
  if(m.world){
    const shared=sharedWorld(m,event,active,now,prior.expires)
    result.world=shared.body;roster=shared.roster
  }else delete event.world
  const keyframe=m.codec===1?packConvoy(result,f[0],m.base,prior.g_frame):null
  delete event.pulse
  const updated=await db.prepare(`UPDATE vesper_rooms SET h_seen=?,h_frame=?,settings=json_set(?,'$.pulse',json_extract(settings,'$.pulse')),g_frame=COALESCE(?,g_frame),g_key=? WHERE code=? AND h_key=? AND h_seen=? RETURNING code`)
    .bind(now,JSON.stringify(f),JSON.stringify(event),keyframe,roster,key,m.token,prior.h_seen).first()
  if(!updated)return limited()
  if(props){
    prior.changeCell=changeCell
    const local=await sceneryFrame(db,m,prior,host,now)
    if(local.rows)local.rows=local.rows.filter(r=>interested(ox,oz,r[3],r[4])&&
      (r[0]<19||result.world.time-r[2]<(r[0]===19?18000:30000)))
    local.cell=[sector(ox),sector(oz)]
    result.world.scenery=local
  }
  if(heights)result.vehicleY=heights
  if(walk.length)result.walk=walk
  if(navigation)result.rally=target
  if(event.kind==='Heist'){
    result.job=await heistStep(db,host,prior.mission,crew,now,m.seat,members,event.route==='coast')
    // Require the receiving seat to acknowledge its local credit. If the
    // completion response is lost, the next sync redelivers the receipt.
    if(result.job.reward&&prior.g_sdp)result.job.reward=0
    if(result.job.reward&&m.paid===true){
      await db.prepare("UPDATE vesper_rooms SET g_sdp='paid' WHERE code=? AND h_key=? AND g_sdp IS NULL RETURNING code")
        .bind(key,m.token).first()
      result.job.reward=0
    }
  }
  return reply(result)
}

// A delta always references a complete acknowledged frame, never a prior
// delta. One missing packet therefore cannot poison the next snapshot.
function packConvoy(out,seq,ack,history){
  const prior=history&&ack?JSON.parse(history):null
  if(!prior||ack!==prior[0]||seq-ack>=16){
    out.base=out.seq=seq
    return JSON.stringify([seq,out.near])
  }
  const table=new Array(60)
  for(const row of prior[1])table[row[0]]=row
  const delta=[]
  for(const row of out.near){
    const old=table[row[0]],offset=delta.length
    // Seat is packed into the low six bits; high bits name changed fields.
    // Newly arrived seats have a zero baseline. Packet age stays absolute.
    let mask=row[0]
    delta.push(0,row[9])
    for(let k=1;k<=8;k++){
      const change=row[k]-(old?old[k]:0)
      if(change!==0){mask|=1<<(k+5);delta.push(change)}
    }
    delta[offset]=mask
  }
  out.seq=seq;out.base=ack;out.delta=delta
  delete out.near
  return null

}

// The recovery code has an independent identifier and AES key. Only the former
// is sent to this endpoint. No profile content or credentials are logged.
async function backupAPI(request,env){
 if(request.method!=='POST'||request.headers.get('sec-fetch-site')==='cross-site'||request.headers.get('content-type')!=='application/json')return reply({error:'Invalid request'},403)
 const msg=await read(request,196608).catch(()=>null)
 if(!msg)return reply({error:'Invalid or oversized payload'},413)
 const {handle,action,payload}=msg
 if(typeof handle!=='string'||!/^[a-zA-Z0-9+/]{32}$/.test(handle))return reply({},400)
 if(action==='get'){
   const row=await env.DB.prepare('SELECT payload, updated FROM vesper_backups WHERE handle=?').bind(handle).first()
   return row?reply(row):reply({},404)
 }
 if(action==='delete'){
   await env.DB.prepare('DELETE FROM vesper_backups WHERE handle=?').bind(handle).run()
   return reply({ok:true})
 }
 if(action!=='put'||typeof payload!=='string'||payload.length<48||payload.length>192000||!/^[A-Za-z0-9+/]+={0,2}$/.test(payload))return reply({},400)
 await env.DB.prepare('INSERT INTO vesper_backups(handle,payload,updated) VALUES(?,?,?) ON CONFLICT(handle) DO UPDATE SET payload=excluded.payload,updated=excluded.updated')
    .bind(handle,payload,Date.now()).run()
 return reply({ok:true})
}

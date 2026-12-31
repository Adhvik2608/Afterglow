// Only the Worker imports this module. A room never stores a relay password.
function turnAvailable(env){
 return !!((/^[\da-f]{32}$/i.test(env.TURN_KEY_ID||'')&&env.TURN_KEY_API_TOKEN)||
   (env.TURN_SHARED_SECRET?.length>=24&&env.TURN_URLS))
}
function turnUrls(urls){
 return (Array.isArray(urls)?urls:[urls]).filter(u=>typeof u==='string'&&
   /^turns?:(?:[a-z0-9.-]+|\[[0-9a-f:]+\]):[0-9]{1,5}(?:\?transport=(?:udp|tcp))?$/i.test(u)&&!u.includes(':53?')&&!u.endsWith(':53')).slice(0,8)
}
async function turnServers(env,seconds,now){
 if(env.TURN_KEY_ID&&env.TURN_KEY_API_TOKEN){
   if(!/^[a-f0-9]{32}$/i.test(env.TURN_KEY_ID))return []
   const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),2800)
   try{
     const res=await fetch('https://rtc.live.cloudflare.com/v1/turn/keys/'+env.TURN_KEY_ID+'/credentials/generate-ice-servers',{
       method:'POST',redirect:'error',signal:controller.signal,
       headers:{Authorization:'Bearer '+env.TURN_KEY_API_TOKEN,'Content-Type':'application/json'},
       body:JSON.stringify({ttl:seconds})})
     if(!res.ok)return []
     const {iceServers}=await res.json()
     const out=[]
     for(const s of iceServers){
       const urls=turnUrls(s.urls).filter(url=>/^turns?:turn\.cloudflare\.com:/i.test(url))
       if(urls.length&&typeof s.username==='string'&&s.username&&typeof s.credential==='string'&&s.credential)
         out.push({urls,username:s.username,credential:s.credential})
     }
     return out.slice(0,4)
   }finally{clearTimeout(timeout)}
 }
 const urls=turnUrls(env.TURN_URLS.split(/[,\s]+/))
 if(!urls.length)return []
 const username=Math.ceil(now/1000+seconds)+':'+crypto.randomUUID()
 const enc=new TextEncoder()
 const key=await crypto.subtle.importKey('raw',enc.encode(env.TURN_SHARED_SECRET),{name:'HMAC',hash:'SHA-1'},false,['sign'])
 const sig=await crypto.subtle.sign('HMAC',key,enc.encode(username))
 return [{urls,username,credential:btoa(String.fromCharCode(...new Uint8Array(sig)))}]
}
async function issueTurn(m,env,now,{valid,reply,seatKey,between}){
 const off=()=>reply({iceServers:[]})
 if(!turnAvailable(env))return off()
 if(!valid(m.token)||!valid(m.code))return reply({error:'Invalid seat.'},403)
 const db=env.DB,convoy=m.seat!=null,slot=convoy?m.seat:m.host?0:1
 if(convoy?!between(slot,0,59):typeof m.host!=='boolean')return reply({error:'Invalid seat.'},403)
 const room=convoy?'meet:'+m.code+':':m.code
 const who=convoy||m.host?'h':'g',other=m.host?'g':'h'
 const active=convoy?"EXISTS(SELECT 1 FROM vesper_rooms WHERE code BETWEEN ? AND ? AND code<>? AND h_seen>?)":other+'_seen>?'
 const code=convoy?room+seatKey(slot):room
 const args=convoy?[room+'00',room+'59',code]:[]
 const seat=await db.prepare('SELECT expires FROM vesper_rooms WHERE code=? AND '+who+'_key=? AND expires>? AND '+who+'_seen>? AND '+active)
   .bind(code,m.token,now,now-45000,...args,now-45000).first()
 if(!seat)return reply({error:'Active multiplayer seat required.'},403)
 // Limit provider work per seat and globally without retaining credentials.
 const key='ice:'+m.code+':'+slot
 const claim=await db.prepare("INSERT INTO vesper_rooms(code,expires,settings,h_key,h_seen) SELECT ?,?,'{}','ice',? WHERE (SELECT count(*) FROM vesper_rooms WHERE expires>? AND h_key='ice')<120 ON CONFLICT(code) DO UPDATE SET expires=excluded.expires,h_seen=excluded.h_seen WHERE vesper_rooms.expires<=? RETURNING h_seen")
   .bind(key,now+30000,now,now,now).first()
 if(!claim)return off()
 try{
   const seconds=Math.min(3720,120+Math.ceil((seat.expires-now)/1000))
   const iceServers=await turnServers(env,seconds,now)
   return reply({iceServers,ttl:seconds})
 }catch{return off()}
}
export {turnAvailable,issueTurn}


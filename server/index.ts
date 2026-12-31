import postgres from 'npm:postgres@3.4.7'
import { database } from './postgres.js'
import { roomAPI } from './room-worker.js'

// Anonymous invitation flow. The game authenticates seats with unguessable
// room IDs + per-driver tokens, and backups with random capability handles.
// No credentials are sent as URL parameters or written to logs.
const origin = 'https://adhvik2608.github.io'
const cors = {
  'Access-Control-Allow-Origin': origin, 'Vary':'Origin',
  'Access-Control-Allow-Headers':'Content-Type', 'Access-Control-Allow-Methods':'POST, OPTIONS',
  'Access-Control-Max-Age':'7200','Cache-Control':'private, no-store'
}
const sql=postgres(Deno.env.get('SUPABASE_DB_URL')!,{
  prepare:false, max:3, idle_timeout:12, connect_timeout:5, max_lifetime:90,
  onnotice:()=>{}, ssl:'require'
})
const db=database(sql)
const error=(status:number)=>Response.json({error:'Room service unavailable.'},{status,headers:cors})
async function handle(path:string,body:BodyInit | null){
  // Forward only checked requests. The original API still applies all its
  // streaming byte limits, payload validation, seat checks and rate limits.
  try{
    const req=new Request('https://game.invalid/api/'+path,{method:'POST',body,
      headers:{'Content-Type':'application/json'},duplex:'half'} as RequestInit)
    const res=await roomAPI(req,{DB:db})
    for(const [k,v] of Object.entries(cors))res.headers.set(k,v)
    return res
  }catch{return error(503)}
}
Deno.serve(req=>{
  const path=new URL(req.url).pathname.split('/').pop()
  if(req.headers.get('Origin')!==origin)return error(403)
  if(req.method==='OPTIONS')return new Response(null,{status:204,headers:cors})
  if(path==='stream'&&req.headers.get('upgrade')?.toLowerCase()==='websocket'){
    const {socket,response}=Deno.upgradeWebSocket(req)
    let inFlight=0,credit=48,t=performance.now()
    socket.onmessage=async e=>{
      if(typeof e.data!=='string'||e.data.length>49200){socket.close(1009);return}
      let id,body
      try{[id,body]=JSON.parse(e.data)}catch{socket.close(1008);return}
      if(!Number.isSafeInteger(id)||typeof body!=='object'||!body){socket.close(1008);return}
      const now=performance.now()
      credit=Math.min(48,credit+(now-t)*.036);t=now
      if(inFlight>=6||credit<1){
        if(socket.readyState===1)socket.send(JSON.stringify([id,429,{error:'Slow down'}]))
        return
      }
      credit--;inFlight++
      try{
        const res=await handle('race',JSON.stringify(body))
        const data=await res.text()
        if(socket.readyState===1)socket.send('['+id+','+res.status+','+data+']')
      }finally{inFlight--}
    }
    return response
  }
  if(path!=='race'&&path!=='backup')return error(404)
  if(req.method!=='POST'||req.headers.get('content-type')!=='application/json')return error(415)
  return handle(path,req.body)
})

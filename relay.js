// Only the published game uses the hosted service. Local development and
// self-hosted copies continue to use their own room and save endpoints.
const hosted=globalThis.location?.hostname==='adhvik2608.github.io'
const root=hosted?'https://qcqsszgeowozrvhclggq.supabase.co/functions/v1/afterglow':'/api'
export const raceEndpoint=root+'/race'
export const backupEndpoint=root+'/backup'
const streaming=new Set(['sync','race.pulse','convoy.sync','convoy.pulse'])
let current, retryAt=0, sequence=0

// Requests are idempotent only at the level of the game's sequence numbers.
// Never replay an ambiguous mutation. The next tick sends a fresh snapshot.
function connect(){
  const ws=new WebSocket(root.replace(/^https:/,'wss:')+'/stream')
  const pending=new Map()
  const state={ws,pending,last:Date.now(),stop}
  current=state
  const startup=setTimeout(()=>stop(true),3500)
  const rotate=setTimeout(()=>retire(),115000)
  const idle=setInterval(()=>{if(Date.now()-state.last>12000)retire()},4000)
  function retire(){
    if(current===state)current=null
    if(!pending.size)stop(false)
  }
  function stop(failed){
    clearTimeout(startup);clearTimeout(rotate);clearInterval(idle)
    if(current===state){
      current=null
      if(failed)retryAt=Date.now()+30000
    }
    for(const finish of pending.values())finish(null)
    if(ws.readyState<2)ws.close()
  }
  ws.onopen=()=>clearTimeout(startup)
  ws.onerror=ws.onclose=()=>stop(true)
  ws.onmessage=e=>{
    try{
      const [id,status,data]=JSON.parse(e.data)
      pending.get(id)?.({ok:status>=200&&status<300,status,json:async()=>data})
      if(current!==state&&!pending.size)stop(false)
    }catch{stop(true)}
  }
  return state
}
export function raceRequest(message,init){
  const http=()=>fetch(raceEndpoint,init)
  if(!hosted||!streaming.has(message.action)||typeof WebSocket==='undefined'||Date.now()<retryAt)return http()
  let state
  try{state=current||connect()}catch{retryAt=Date.now()+30000;return http()}
  const {ws,pending}=state
  if(ws.readyState!==1||ws.bufferedAmount>96000||pending.size>=5)return http()
  state.last=Date.now()
  return new Promise((resolve,reject)=>{
    const id=++sequence
    const abort=()=>state.stop(true)
    pending.set(id,response=>{
      pending.delete(id)
      init.signal.removeEventListener('abort',abort)
      if(response)resolve(response)
      else reject(new Error('Relay interrupted'))
    })
    init.signal.addEventListener('abort',abort,{once:true})
    try{ws.send('['+id+','+init.body+']')}catch{state.stop(true)}
  })
}

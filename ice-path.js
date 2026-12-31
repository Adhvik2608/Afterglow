// One credential request per local seat, shared by concurrent negotiations.
// Never persist ICE passwords in saves, sessionStorage, invites or room data.
export function icePath(seat,request){
 let cached,pending,retry=0
 const defaults=()=>({bundlePolicy:'max-bundle',iceServers:
   ['localhost','127.0.0.1','[::1]'].includes(globalThis.location?.hostname)?[]:[{urls:'stun:stun.cloudflare.com:3478'}]})
 return async()=>{
   if(!seat?.turn)return defaults()
   if(cached&&cached.until>performance.now())return cached.config
   if(pending)return pending
   if(retry>performance.now())return defaults()
   const {code,token,host,seat:n}=seat
   pending=request({action:'ice',code,token,host,seat:n},4300).then(msg=>{
     const config=defaults()
     if(!msg.iceServers?.length||!(msg.ttl>60))return config
     config.iceServers.push(...msg.iceServers)
     cached={config,until:performance.now()+(msg.ttl-60)*1000}
     return config
   }).catch(defaults).finally(()=>{retry=performance.now()+31000;pending=null})
   return pending
 }
}
// Inspect the selected pair instead of counting advertised relay candidates.
export async function selectedPath(pc){
 try{
   const stats=await pc.getStats()
   let pair
   stats.forEach(s=>{
     if(s.type==='transport'&&s.selectedCandidatePairId)pair=stats.get(s.selectedCandidatePairId)||pair
     if(!pair&&s.type==='candidate-pair'&&s.nominated&&s.state==='succeeded')pair=s
   })
   if(!pair)return
   const local=stats.get(pair.localCandidateId),remote=stats.get(pair.remoteCandidateId)
   const turn=local?.candidateType==='relay'||remote?.candidateType==='relay'
   return {turn,rtt:Math.round(1000*(pair.currentRoundTripTime||0))}
 }catch{}
}


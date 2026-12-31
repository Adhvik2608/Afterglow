import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {DatabaseSync} from 'node:sqlite'
import {createHmac,randomBytes} from 'node:crypto'
import {roomAPI} from './room-worker.js'
import {icePath,selectedPath} from './ice-path.js'
function fixture(t){
 const db=new DatabaseSync(':memory:')
 db.exec(readFileSync(new URL('./0000_rooms.sql',import.meta.url),'utf8'))
 t.after(()=>db.close())
 const DB={prepare(q){return{bind(...args){const stmt=db.prepare(q);return{first:()=>stmt.get(...args),run:()=>stmt.run(...args)}}}},batch(list){for(const s of list)s.run()}}
 const env={DB,TURN_SHARED_SECRET:randomBytes(24).toString('hex'),TURN_URLS:'turn:relay.example:3478?transport=udp, turns:relay.example:443?transport=tcp'}
 const send=async(data,status=200)=>{
   const response=await roomAPI(new Request('https://game.test/api/race',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)}),env)
   assert.equal(response.status,status);assert.match(response.headers.get('cache-control'),/no-store/)
   const result=await response.json()
   if(env.TURN_SHARED_SECRET)assert.ok(!JSON.stringify(result).includes(env.TURN_SHARED_SECRET))
   return result
 }
 return {send,env,db}
}
test('Only paired, live seats obtain short-lived coturn credentials. Replays are throttled',async t=>{
 const {send,env,db}=fixture(t)
 const a=await send({action:'convoy.create',kind:'Cruise'})
 assert.equal(a.turn,true)
 await send({...a,action:'ice'},403)
 const b=await send({action:'convoy.join',code:a.code})
 await send({...a,token:b.token,action:'ice'},403)
 const first=await send({...a,action:'ice'})
 const s=first.iceServers[0]
 assert.equal(s.urls.length,2);assert.ok(first.ttl<=3720)
 assert.equal(s.credential,createHmac('sha1',env.TURN_SHARED_SECRET).update(s.username).digest('base64'))
 assert.ok(!JSON.stringify(db.prepare('select * from vesper_rooms').all()).includes(s.credential))
 assert.deepEqual((await send({...a,action:'ice'})).iceServers,[])
 await send({...a,action:'convoy.leave'})
 await send({...b,action:'ice'},403)
})
test('Circuit seats receive only allowlisted ephemeral Cloudflare endpoints, with graceful failure',async t=>{
 const {send,env}=fixture(t)
 env.TURN_KEY_ID='a'.repeat(32);env.TURN_KEY_API_TOKEN=randomBytes(24).toString('hex')
 const a=await send({action:'create',config:{city:false,route:'vesper',stage:1,difficulty:'legend'}})
 const b=await send({action:'join',code:a.code})
 let calls=0
 t.mock.method(globalThis,'fetch',async(url,opts)=>{
   calls++
   assert.equal(opts.headers.Authorization,'Bearer '+env.TURN_KEY_API_TOKEN)
   assert.ok(url.endsWith('/credentials/generate-ice-servers'))
   if(calls>1)throw Error('offline')
   return Response.json({iceServers:[{urls:['stun:stun.cloudflare.com:3478']},{username:'temporary',credential:'password',urls:['turn:turn.cloudflare.com:53?transport=udp','turns:turn.cloudflare.com:443?transport=tcp','turn:other.example:3478']}]})
 })
 const res=await send({...a,host:true,action:'ice'})
 assert.deepEqual(res.iceServers[0].urls,['turns:turn.cloudflare.com:443?transport=tcp'])
 assert.deepEqual((await send({...b,host:false,action:'ice'})).iceServers,[])
 assert.equal(calls,2)
})
test('No configuration preserves the existing fallback without provider calls',async t=>{
 const {send,env}=fixture(t)
 delete env.TURN_SHARED_SECRET
 const a=await send({action:'convoy.create',kind:'Cruise'})
 assert.equal(a.turn,undefined)
 assert.deepEqual(await send({...a,action:'ice'}),{iceServers:[]})
 const settings=await icePath(a,()=>assert.fail())()
 assert.ok(!settings.iceServers.some(s=>s.credential))
})
test('Concurrent peers share one lookup. Browser reports relay candidates from the selected pair only',async()=>{
 let calls=0
 const get=icePath({turn:true},async()=>{calls++;return {iceServers:[{urls:'turn:sample:3478'}],ttl:720}})
 const configs=await Promise.all([get(),get(),get()])
 assert.equal(calls,1);assert.equal(configs[0],await get())
 const stats=new Map([['transport',{type:'transport',selectedCandidatePairId:'pair'}],['pair',{type:'candidate-pair',localCandidateId:'x',remoteCandidateId:'y',currentRoundTripTime:.049}],['x',{candidateType:'host'}],['y',{candidateType:'srflx'}],['unused',{candidateType:'relay'}]])
 const pc={getStats:async()=>stats}
 assert.deepEqual(await selectedPath(pc),{turn:false,rtt:49})
 stats.get('y').candidateType='relay'
 assert.equal((await selectedPath(pc)).turn,true)
})

// Two seats sharing no game state except the public room protocol.
// Uses sqlite and a loopback fetch; no external traffic.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {DatabaseSync} from 'node:sqlite'
import {roomAPI} from './room-worker.js'
import {connectRace} from './live-race.js'
import {advance,initRace,selectRoute,tourInput,coastGrid} from './track.js'
import {RaceInput} from './controls.js'
const db=new DatabaseSync(':memory:')
db.exec(readFileSync(new URL('./0000_rooms.sql',import.meta.url),'utf8'))
const DB={prepare(q){return{bind(...args){const s=db.prepare(q);return{first:()=>s.get(...args),run:()=>s.run(...args)}}}},batch(stmts){for(const s of stmts)s.run()}}
globalThis.window=new EventTarget()
globalThis.location={protocol:'http:'}
const forced=process.argv.includes('--drop'),full=process.argv.includes('--finish'),statuses=[]
let dark=false
const wan=process.argv.includes('--wan'),baseline=process.argv.includes('--baseline')
const delay=ms=>new Promise(r=>setTimeout(r,ms))
const mixed=process.argv.includes("--asymmetric"),rolling=process.argv.includes("--rollout")
let sent=0,skipped=0,misses=0
const seen=[0,0],updates=[0,0]
globalThis.fetch=async(url,opts)=>{
  const {action,host}=JSON.parse(opts.body)
  const pulse=action==='race.pulse'
  const i=+host
  if(rolling&&pulse&&++misses<=2)return Response.json({error:"Invalid action."},{status:400})
  if(wan&&pulse&&++sent%13===0){skipped++;throw new TypeError('Lost motion packet')}
  const leg=mixed&&host?37:155
  if(wan)await delay(pulse&&sent%9===0?340:leg)
  if(dark)return Promise.reject(new TypeError('Simulated transport outage'))
  const res=await roomAPI(new Request('http://127.0.0.1'+url,opts),{DB})
  if(!wan||!res.ok)return res
  await delay(leg)
  const body=await res.clone().json()
  if(rolling&&action==="create")return Response.json({...body,pulses:false})
  if(baseline&&body.pulses)return Response.json({...body,pulses:false})
  if(body.frame){
    const [seq,,,p]=JSON.parse(body.frame)
    if(seq>seen[i]&&p.start!==null)updates[i]++
    seen[i]=Math.max(seen[i],seq)
  }
  return res
}
const config={city:false,route:'vesper',stage:1,difficulty:'legend'}
selectRoute(false,'vesper')
const h=await connectRace(null,config,status=>statuses.push(status))
const g=await connectRace(h.wire.code,null,()=>{})
const players=[h,g].map((seat,i)=>{
  const game=initRace(false,1,'legend',false)
  seat.prepare(game)
  const input=new RaceInput()
  input.add('KeyW')
  if(!i)input.add('ShiftLeft')
  return {seat,input,game}
})
const ignore=()=>{}
let turn=0
const timer=setInterval(()=>{
  for(const {seat,input,game} of players){
    if(!seat.align())continue
    if(game.finished){coastGrid(game,1/60);continue}
    if(full)tourInput(game,input)
    advance(game,1/60,input,input,ignore)
    if(game.finished)seat.finish()
  }
  if(++turn>(full?13000:1500))process.exit(2)
},full?17:1000/60)
try{
 if(forced){
   await new Promise(r=>setTimeout(r,5900))
   const before=players[0].game.s
   dark=true
   await new Promise(r=>setTimeout(r,4300))
   assert.ok(players[0].game.s>before+35,'local physics stalled during outage')
   dark=false
   await new Promise(r=>setTimeout(r,4700))
   assert.ok(statuses.includes('reconnecting'))
   assert.equal(h.wire.mode,'relay')
   assert.ok(h.age<500&&g.age<500)
   console.log('Transport restored',statuses)
 }else await new Promise(r=>setTimeout(r,wan?11300:8700))
 const [a,b]=players
 assert.ok(h.both&&g.both&&h.started&&g.started)
 assert.ok(a.game.s>40&&b.game.s>40)
 const gap=Math.abs(h.start-g.start)
 const carDiff=[Math.abs(a.game.s-b.game.grid[1].s),Math.abs(b.game.s-a.game.grid[1].s)]
 const npcDiff=a.game.grid.map((c,i)=>Math.abs(c.s-b.game.grid[i].s)).slice(2)
 if(wan){
   console.log({sent,skipped,updates})
   if(!baseline&&!rolling)assert.ok(skipped>0&&Math.min(...updates)>35)
   if(rolling)assert.ok(misses>=1&&misses<=6&&Math.min(...updates)>15)
 }
 console.log({startGapMs:gap,carDiff,npcDiff})
 assert.ok(gap<300&&carDiff.every(d=>d<32)&&npcDiff.every(d=>d<32))
 if(full){
   for(let i=0;i<165;i++){
     await new Promise(resolve=>setTimeout(resolve,1000))
     if(i%15===0)console.log('Progress',h.wire.sector,g.wire.sector,a.game.s,b.game.s)
     if(h.wire.confirmed&&g.wire.confirmed&&h.peerDone&&g.peerDone)break
   }
   assert.ok(h.wire.confirmed&&g.wire.confirmed&&h.peerDone&&g.peerDone)
   assert.equal(h.wire.confirmed,g.wire.peerFinish)
   assert.equal(g.wire.confirmed,h.wire.peerFinish)
   assert.equal(h.wire.sector,9)
   assert.equal(g.wire.sector,9)
   console.log('Validated finishes in ms',h.wire.confirmed,g.wire.confirmed)
 }
 console.log('PASS')
}finally{
 clearInterval(timer)
 for(const p of players)p.seat.close()
}

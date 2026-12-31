import {interiors} from './interiors.js'
import {visitAt} from './visits.js'
import {addresses,makeDirectory,wingName} from './addresses.js'
import {newSlot,attachWallet} from './save.js'
const ctx=new Proxy({}, {get:(o,k)=>o[k]??(k==='measureText'?s=>({width:s.length*10}):()=>ctx)})
globalThis.document={createElement:()=>({getContext:()=>ctx})}
makeDirectory()
let funds=500
attachWallet(()=>funds,d=>funds+=d)
const career=newSlot()
const g={x:0,z:0,character:{},career,walking:true,mode:'Cruise',driver:0,drivers:career.drivers,damage:.2,wear:.1}
import {createIndoorSync} from './indoor-sync.js'
import assert from 'node:assert/strict'
const rooms=new Map()
for(const a of addresses)if(a&&a.kind<5)rooms.set(wingName(a),a)
const kinds={home:0,hotel:0,office:0,lighthouse:0,lodge:0,lookout:0,club:1,cafe:1,pier:1,pavilion:1,park:1,boutique:2,workshop:3,station:3,marina:3,warehouse:3,construction:3,market:4}
const extras=Object.entries(kinds).map(([type,kind])=>({type,kind,name:type,id:100000,r:0}))
const clients=[0,1].map(i=>{
 const game={...g,shared:{time:0},cityTime:100,character:{pov:0}},room=interiors(game)
 game.indoorSync=createIndoorSync(game,i)
 return {game,room,sync:game.indoorSync,q:{level:2,instances:0}}
})
const rest=new Set(),go=new Set(['KeyW','ShiftLeft'])
let stamp=0,maxSpeed=0,checks=0,poseErrors=0,blocked=0,maxErr=0
for(const a of [...rooms.values(),...extras]){
 for(const {room} of clients)room.enter(a)
 for(let i=0;i<820;i++){
   const now=performance.now()
   for(const {game,room} of clients){
     game.shared.time=i*.05
     room.step(.05,i<36?go:rest)
   }
   if(i%3===0){
      stamp++
      for(const index of [0,1]){
       const {game,room,sync}=clients[index],{id,player,cast,actions}=clients[1-index].sync.pack()
       assert.ok([...player,...cast].every(Number.isSafeInteger))
       maxSpeed=Math.max(maxSpeed,Math.abs(player[3]))
       sync.receive({id,owner:0,peers:[[1-index,...player]],cast,actions:actions.map(row=>[1-index,...row]),self:index,stamp},now)
       assert.equal(sync.activePeers,1)
      }
   }
   if(i%100===0)for(const {game,room,sync,q} of clients){
     room.plan(ctx,720,520,q)
     room.draw({render(scene){for(const c of scene.children)if(c.isInstancedMesh&&c.count>0){
       if(!c.instanceMatrix.array.every(Number.isFinite))throw Error('nan')
     }}},720,520,q)
   }
   const team=clients[0].room.people,guest=clients[1].room.people
   for(let j=0;j<team.length;j++)if(team[j].inside&&guest[j].inside){
     checks++
     if(!guest[j].seat&&!clients[1].room.canStand(guest[j].x,guest[j].z))blocked++
     const e=Math.hypot(team[j].x-guest[j].x,team[j].z-guest[j].z)
     maxErr=Math.max(e,maxErr)
     if(e>.72)poseErrors++
   }
 }
 for(const {room,sync} of clients){room.leave();assert.equal(sync.activePeers,0)}
}
console.log({maxSpeed,stamp,checks,poseErrors,maxErr,blocked})

assert.equal(poseErrors,0)
assert.equal(blocked,0)

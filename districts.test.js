import {test} from 'node:test'
import assert from 'node:assert/strict'
import {leg,mileage,itinerary} from './grand-tour.js'
import {makeDirectory,addresses,addressId,nearAddress,counts,regionEntries} from './addresses.js'
import {district,gardenLot,ROAD} from './districts.js'
import {specialName,overlooks} from './destinations.js'
import {special} from './resort.js'
import {walkable} from './character-state.js'
import {newSlot} from './save.js'
makeDirectory()
test('Directory indexing, physical street and foot approach, matching lobby brand and service',()=>{
 let total=0,lounge=0,exhibits=0
 for(const p of addresses){
  if(!p)continue
  total++
  assert.equal(district(p.x,p.z),p.r);assert.equal(nearAddress(p.x-5.6,p.z+1.1),p)
  assert.ok(walkable(p.x-2.4,p.z))
  assert.equal(specialName(p.id,p.kind),special(p))
  if(special(p))p.kind===3?exhibits++:lounge++
  assert.equal(p.kind===5,gardenLot(Math.floor(p.x/ROAD),Math.floor(p.z/ROAD)))
 }
 assert.equal(total,counts.reduce((x,y)=>x+y))
 assert.equal(total,3312)
 assert.equal(exhibits,138);assert.equal(lounge,139)
 assert.equal(addresses[addressId(0,-1)].kind,0)
 for(const r of regionEntries)assert.equal(new Set(r.map(p=>p.kind)).size,6)
 for(const p of overlooks)assert.ok(walkable(p.x,p.z))
})
test('Grand Tour visits 150 separate addresses, 6 per region with a consistent resumable order',()=>{
 const seq=itinerary()
 assert.equal(seq.length,150);assert.equal(new Set(seq).size,150)
 assert.deepEqual(seq,itinerary())
 for(let i=0;i<seq.length;i+=6){
  const sector=seq.slice(i,i+6)
  assert.equal(new Set(sector.map(p=>p.kind)).size,6)
  assert.equal(new Set(sector.map(p=>p.r)).size,1)
 }
 assert.equal(mileage(seq),364716)
 for(let i=1;i<seq.length;i++){
  const dist=leg(seq[i-1],seq[i])
  assert.ok(dist>=Math.round(Math.hypot(seq[i-1].x-seq[i].x,seq[i-1].z-seq[i].z)))
 }
 assert.equal(newSlot().stats.tourStop,0)
 assert.equal(newSlot({stats:{tourStop:118}}).stats.tourStop,118)
})

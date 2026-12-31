import test from 'node:test'
import assert from 'node:assert/strict'
import dossier from './references/manifest.json' with {type:'json'}
import {roster,equip,dynamics} from './sandbox-physics.js'
import {newSlot,readProfile,writeProfile} from './save.js'
import {shell} from './roam-cars.js'
test('Version 5 collections expand from 26 to 31 without losing cars, upgrades or favorites',()=>{
 const legacy={version:5,active:2,slots:[newSlot(),newSlot(),newSlot()]}
 for(const slot of legacy.slots)slot.cars.length=26
 const third=legacy.slots[2]
 third.vehicle=25;third.cars[25].engine=3;third.cars[25].favourite=true;third.garages[0][2]=25
 writeProfile(legacy)
 const migrated=readProfile()
 assert.equal(migrated.active,2)
 assert.ok(migrated.slots.every(s=>s.cars.length===31))
 assert.equal(migrated.slots[2].cars[25].engine,3)
 assert.equal(migrated.slots[2].cars[25].favourite,true)
 assert.equal(migrated.slots[2].garages[0][2],25)
 assert.equal(migrated.slots[2].cars[30].paint,roster[30].paint)
})
test('Reference metadata preserves supplied chapter anchors and original procedural designs',()=>{
 assert.ok(dossier.metadataOnly)
 assert.deepEqual(dossier.sources.map(s=>s.chapters.length),[0,15,18,0,20])
 assert.equal(dossier.unattached.length,2)
 assert.equal(dossier.frameSlots.length,roster.length)
 for(const slot of dossier.frameSlots){
  const v=roster[slot.vehicle]
  assert.equal(v.frameSlot,slot.path)
  assert.equal(v.name,slot.model)
  assert.equal(v.materialSlot,v.id)
  assert.equal(v.mesh.LOD0,v.shape)
  if(slot.vehicle<20){
    const ref=dossier.sources.find(s=>s.id===slot.sourceId).chapters[slot.vehicle]
    assert.equal(ref.timestamp,slot.timestamp)
    assert.equal(ref.label,slot.inspiration)
  }
 }
})
test('Five original shells, hydraulic suspension, differentiated engines and turbo response',()=>{
 const g={gearbox:'Auto',tcs:true,absOn:true,stm:true,rain:.84,s:0}
 const counts=new Set()
 for(let id=26;id<=30;id++){
   equip(g,id)
   const geo=shell(0,g.vehicle.shape,id)
   counts.add(geo.index.count)
   assert.ok(geo.index.count/3<6200)
   assert.ok(geo.attributes.normal.array.every(Number.isFinite))
   geo.dispose()
   for(let j=0;j<120;j++)dynamics(g,1/60,0,0,true,false,4)
   if(id===28)assert.ok(g.lift>.28)
   else assert.equal(g.lift,0)
   for(let j=0;j<360;j++)dynamics(g,1/60,1,0,false,false,4)
   assert.ok(g.lift<.001)
   assert.ok(g.speed>16)
   if(id===29||id===30)assert.ok(g.spool>.71)
 }
 assert.equal(counts.size,5)
 assert.equal(new Set(roster.slice(26).map(v=>v.audio.pitch)).size,5)
})

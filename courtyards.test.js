import test from 'node:test'
import assert from 'node:assert/strict'
import {blockType,hash} from './exterior-grid.js'
import {addressLot} from './districts.js'
import {courtyard,villaZ} from './courtyards.js'
import {walkable} from './character-state.js'
import {createDrive} from './roam-drive.js'
import {relocate,missionMode} from './sandbox.js'
const lots=new Map()
for(let i=-50;i<50;i++)for(let j=-50;j<50;j++){
 const type=blockType(i,j)
 if(type!=='suburban'&&type!=='downtown')continue
 const home=type==='suburban',style=(hash(i,j)>>>7)%(home?2:3)
 lots.set([i,j],{x:i*132,z:j*132,home,style})
}
test('All residential and downtown lanes connect to all four streets and exclude solids',()=>{
 assert.equal(lots.size,2047)
 for(const [[i,j],{x,z,home,style}] of lots){
   for(const lane of home?[49,83]:[50,82])for(let u=11;u<=121;u+=2){
     assert.equal(courtyard(x+lane,z+u,1.46),1)
     assert.equal(courtyard(x+u,z+lane,1.46),1)
   }
   if(addressLot(i,j)){
     assert.ok(!walkable(x+13,z+66))
     assert.ok(walkable(x+9.4,z+66))
   }
   assert.ok(!walkable(x+66,z+66))
   for(let col=0;col<3;col++)for(let row=0;row<(home?2:3);row++)
     assert.ok(!walkable(x+(home?32+34*col:34+32*col),z+(home?villaZ(row,col,style):34+row*32)))
 }
})
test('Cross each courtyard style at speed, stop at a wall and reverse out without snapping to the main street',t=>{
 const {g,step}=createDrive('pro',{assist:'partial'})
 t.after(()=>g.activity.dispose())
 g.density=0;missionMode(g,'Cruise')
 const seen=new Set()
 for(const {x,z,home,style} of lots.values()){
   const key=home+':'+style
   if(seen.has(key))continue
   seen.add(key)
   const gas=new Set(['KeyW']),back=new Set(['KeyS'])
   relocate(g,x+(home?49:50),z+4,Math.PI)
   for(let n=0;n<600&&g.z<z+126;n++)step(1/60,gas,()=>{})
   assert.ok(g.z>=z+126)
   relocate(g,x+(home?32:34),z+4,Math.PI)
   for(let n=0;n<230;n++)step(1/60,gas,()=>{})
   assert.ok(g.z>z+12&&g.z<z+25,JSON.stringify({key,z,gz:g.z,x,gx:g.x,place:g.place,alert:g.alert}))
   for(let n=0;n<180;n++)step(1/60,back,()=>{})
   assert.ok(g.z<z+10)
 }
 assert.equal(seen.size,5)
})

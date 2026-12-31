import test from 'node:test'
import assert from 'node:assert/strict'
import {CellGrid} from './stream.js'
import {FIXED_DT,MAX_STEPS,frameDelta,tiers} from './budgets.js'
import {Quality} from './quality.js'
import {RaceInput} from './controls.js'
import {initRace,advance,selectRoute} from './track.js'
import {shiftRace,dash} from './dynamics.js'

test('Fixed-step bounds and quality budgets for all 20 stages',()=>{
 assert.equal(FIXED_DT,1/60);assert.equal(MAX_STEPS,2)
 assert.equal(frameDelta(-1),0);assert.equal(frameDelta(3000),.05)
 for(const profile of ['mp','balanced','eco','showcase']){
  const q=new Quality(null,profile,false)
  q.configure({quality:profile,pacing:'quality',bloom:true,grade:true,volumetric:true})
  for(let p=20;p;p--){
   q.stage(p)
   const t=tiers[p]
   assert.equal(t.cars,8)
   assert.equal(t.draws===0,p>=17)
   assert.ok(q.sparks<=t.sparks&&q.drops<=t.rain&&q.sprayCap<=t.spray&&q.reflectionSize<=t.reflection)
  }
  for(let i=0;i<1200;i++)q.record(66)
  assert.equal(q.scale,.35);assert.ok(!q.bloom&&!q.mirror&&!q.volumetric)
  for(let i=0;i<1200;i++)q.record(16)
  assert.ok(q.scale>.35&&q.scale<=q.base)
 }
})
test('Rapid travel cancels stale detail jobs and never exceeds 25 resident slots',()=>{
 const grid=new CellGrid()
 for(let i=0;i<1300;i++){
   grid.move((i%101-50)*132,((i*3)%101-50)*132,1+i%2)
   for(let j=0;j<(i%3===1?3:25);j++)grid.next()
   const ids=new Set(grid.ids);ids.delete(-1)
   assert.equal(grid.count,ids.size)
   assert.ok(grid.count<=(1+2*grid.radius)**2)
   for(const id of ids){
     assert.ok(Math.abs(id%101-50-grid.cx)<=grid.radius)
     assert.ok(Math.abs(Math.floor(id/101)-50-grid.cz)<=grid.radius)
   }
 }
})
test('Race clutch prevents unloaded shifts, limiter and thermal channels stay finite',()=>{
 selectRoute(false)
 const g=initRace(false,1),k=new RaceInput(),noop=()=>{}
 k.transmission='clutch';k.add('KeyW');g.time=0
 assert.equal(shiftRace(g,1,k),false)
 k.add('KeyB');assert.equal(shiftRace(g,1,k),true)
 for(let i=0;i<120;i++)advance(g,FIXED_DT,k,k,noop)
 assert.equal(g.v,0);k.delete('KeyB')
 for(let i=0;i<600;i++)advance(g,FIXED_DT,k,k,noop)
 dash(g,k);assert.equal(g.gear,2);assert.ok(g.v>28&&g.v<34)
 k.transmission='auto';k.abs=k.tcs=k.stm=false
 for(let i=0;i<12000;i++){
   if(i%700===0){g.v=97;g.grid[0].v=97;k.add('KeyS')}
   if(i%700===80)k.delete('KeyS')
   advance(g,FIXED_DT,k,k,noop)
   assert.ok(Number.isFinite(g.tyreC+g.wear+g.v+g.s+g.vx+g.x+g.rotorTemp[0]))
   assert.ok(g.v>=0&&g.v<=97)
 }
})

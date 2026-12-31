import test from 'node:test'
import assert from 'node:assert/strict'
import {selectRoute,active,L,initRace,advance,tourInput,tourControls} from './track.js'
import {venues} from './tracks.js'
import {Trace,decode} from './challenge.js'
import {Quality} from './quality.js'
import {createDrive} from './roam-drive.js'
const noop=()=>{}
test('International lap distances, starting line, grade, AI routes and ghost round-trips',()=>{
  for(const venue of venues){
    selectRoute(false,venue.id)
    assert.equal(active.id,venue.id)
    assert.equal(L,venue.length)
    assert.ok(active.pt(0).distanceTo(active.pt(L))<.01)
    const g=initRace(false,1,'legend'), keys=tourControls(), controls={assist:'full'}
    const trace=new Trace(1,1,'legend',venue.id)
    for(let i=0;i<20000&&!g.finished;i++){
      tourInput(g,keys);advance(g,1/60,keys,controls,noop)
      trace.record(g)
      assert.ok(Number.isFinite(g.s+g.x+g.v+active.heightAt(g.s,g.x)))
    }
    assert.ok(g.finished,venue.id)
    assert.ok(g.grid.slice(1).every(r=>r.done),venue.id)
    const ghost=decode(trace.encode())
    assert.equal(ghost.route,venue.id)
    assert.ok(Math.abs(ghost.total-g.time)<.002)
  }
})
test('Performance caps, adaptation floor, mirror shedding and adaptive FX',()=>{
  const q=new Quality(null,'showcase',false)
  q.stage(1)
  for(const cap of [30,40,50,60]){
    q.configure({pacing:'ls',cap,quality:'balanced'})
    assert.equal(q.target,cap)
  }
  q.configure({pacing:'lock',quality:'showcase',bloom:true,volumetric:true,grade:true})
  assert.equal(q.target,100)
  assert.equal(q.bloom,false)
  for(let i=0;i<400;i++)q.record(10)
  assert.ok(q.bloom&&q.volumetric&&q.grade)
  for(let i=0;i<600;i++)q.record(64)
  assert.equal(q.scale,.35)
  assert.equal(q.mirror,0)
  assert.ok(!q.bloom&&!q.volumetric&&!q.grade)
})
test('All five heists activate patrols, pay out on delivery, and wrap to the first job',()=>{
 const {g,step}=createDrive('pro',{assist:'partial'})
 const input=new Set(),payouts=[]
 const event=(e,c)=>{if(e==='payday')payouts.push(c)}
 for(let job=0;job<5;job++){
  assert.equal(g.job,job)
  g.x=g.goalX;g.z=g.goalZ
  step(1/60,input,event)
  assert.equal(g.phase,1);assert.ok(g.place>0&&g.siren>0)
  // Isolate the delivery transition after a successful evasion.
  g.phase=2;g.place=0
  for(const c of g.cops)c.alive=false
  g.x=g.goalX;g.z=g.goalZ
  step(1/60,input,event)
  assert.equal(g.phase,0)
 }
 assert.equal(payouts.length,5);assert.equal(g.lap,1)
})

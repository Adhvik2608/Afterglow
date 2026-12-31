import test from 'node:test'
import assert from 'node:assert/strict'
import { advance, bend, initRace, L, laps, selectRoute, tourControls, tourInput } from './track.js'

const dt=1/60
const standard={assist:'partial'}
import {levels} from './track.js'
import {drive} from './pace-check.js'
const ignore=()=>{}

// Probe each field with the *same* stationary car. All seven must pass it
// cleanly across lap boundaries. This also isolates the driver's input from
// the ranking test and checks that the AI doesn't wait for throttle.
function field(city,difficulty){
  selectRoute(city)
  const g=initRace(false,1,difficulty,city)
  const keys=tourControls()
  let blocked=false,driversBoosting=0,driversBraking=0,passing=0
  for(let step=0;step<60*190;step++){
    advance(g,dt,keys,standard,ignore)
    let complete=true
    for(let i=1;i<8;i++){
      const a=g.grid[i]
      if(!a.done)complete=false
      if(a.boosting)driversBoosting|=1<<i
      if(a.brake>.3)driversBraking|=1<<i
      if(a.pass)passing|=1<<i
      for(let j=0;j<i;j++){
        const b=g.grid[j],gap=Math.abs(a.s-b.s)%L
        if(Math.min(gap,L-gap)<4.9&&Math.abs(a.x-b.x)<1.92)blocked=true
      }
    }
    if(complete)break
  }
  assert.equal(g.s,0)
  assert.ok(!blocked,'Rivals must not drive through parked or moving cars')
  assert.ok(passing!==0)
  if(difficulty==='legend')assert.ok(driversBoosting!==0)
  assert.equal(driversBraking,254,'All seven drivers must brake at corners')
  const finish=g.grid.slice(1).map(c=>c.finish)
  assert.ok(finish.every(x=>Number.isFinite(x)&&x>0))
  return finish.reduce((n,x)=>n+x,0)/finish.length
}

function run(city,difficulty,evo=false,boostLine=false){
  selectRoute(city)
  const g=initRace(evo,1,difficulty,city),keys=tourControls()
  let finishes=0,stages=g.p===20?1:0,passes=0,near=0,steps=0
  function event(type){
    if(type==='finish')finishes++
    if(type==='stage'){assert.equal(g.p,20-stages);stages++}
  }
  for(let j=0;j<60*210&&!g.finished;j++){
    if(!boostLine)tourInput(g,keys)
    else{
      keys.clear()
      keys.add('KeyW')
      const corner=Math.max(-3.6,Math.min(3.6,bend(g.s+16)*190))
      const err=corner-g.x-g.vx*.2
      if(err>.7)keys.add('KeyD')
      if(err<-.7)keys.add('KeyA')
      if(g.limit>82&&g.v>26)keys.add('ShiftLeft')
    }
    const place=g.place
    advance(g,dt,keys,standard,event)
    if(g.place<place)passes++
    for(let i=1;i<8;i++)if(Math.abs(g.grid[i].s-g.s)<31){near++;break}
    steps++
  }
  assert.equal(g.finished,true)
  assert.equal(g.lap,laps)
  assert.equal(finishes,1)
  assert.equal(g.grid[0].finish,g.time)
  assert.equal(g.place,1+g.grid.slice(1).filter(c=>c.finish!==null&&c.finish<g.time).length)
  assert.ok(g.bestLap>0&&g.bestLap<=g.lastLap)
  if(difficulty==='novice'||difficulty==='racer')assert.ok(passes>0)
  if(evo)assert.equal(stages,20)
  if(difficulty==='pro')assert.ok(near/steps>.4,'Keep the default field within reach')
  return [g.place,g.time,g.bestLap,passes]
}

for(const city of [false,true]){
  const route=city?'City Heist':'Stadium'
  test(route+' • seven rivals finish, avoid overlaps, and improve with difficulty',t=>{
    const averages=levels.map(d=>field(city,d))
    t.diagnostic('Mean finish in seconds, Novice / Racer / Pro / Elite / Legend = '+averages.map(v=>v.toFixed(2)).join(' / '))
    for(let i=1;i<levels.length;i++)assert.ok(averages[i]<averages[i-1]-.4,levels[i]+' should consistently beat '+levels[i-1])
    assert.ok(averages[4]<(city?105.82:80.18),'Legend must improve on former High')
  })
  test(route+' • routine input loses to Legend while skilled driving can win',t=>{
    const results=levels.map(d=>run(city,d))
    t.diagnostic('Tour placement, Novice / Racer / Pro / Elite / Legend = '+results.map(v=>v[0]).join(' / '))
    assert.equal(results[0][0],1)
    assert.ok(results[4][0]>=6)
    assert.ok(run(city,'legend',false,true)[0]>1,'Uncontested throttle and basic steering should lose')
    for(let p of city?[1]:[1,10]){
      const fast=drive(city,p,'legend')
      t.diagnostic('Skilled replay · P'+p+' · winning margin '+fast.leadMeters.toFixed(1)+' m')
      assert.equal(fast.place,1)
      assert.ok(fast.leadMeters<50,'Keep the lead rival in contention')
      assert.deepEqual(drive(city,p,'legend',fast.tape),fast)
    }
  })
}
test('A 60 Hz replay reproduces all 20 stages and the exact result',()=>{
  assert.deepEqual(run(false,'pro',true),run(false,'pro',true))
})
test('Analog steering, braking energy and cooling are simulated at each wheel',()=>{
  selectRoute(true)
  const g=initRace(false,1,'legend',true)
  const player=g.grid[0]
  const settings={assist:'partial',steer:.4,throttle:.85,brake:0}
  const keys=tourControls()
  g.time=0
  for(let j=0;j<40;j++)advance(g,dt,keys,settings,ignore)
  assert.ok(g.x>-1.35&&g.v>10)
  settings.steer=0
  for(let j=0;j<130;j++)advance(g,dt,keys,settings,ignore)
  const cold=g.rotorTemp[0]
  settings.throttle=0
  settings.brake=1
  for(let j=0;j<65;j++)advance(g,dt,keys,settings,ignore)
  assert.equal(g.rotorTemp,player.rotorTemp)
  const hot=g.rotorTemp[0]
  assert.ok(hot>cold&&hot>g.rotorTemp[2])
  settings.brake=0
  for(let j=0;j<400;j++)advance(g,dt,keys,settings,ignore)
  assert.ok(g.rotorTemp[0]<hot)
  for(const temp of g.rotorTemp)assert.ok(temp>=0&&temp<=1)
})

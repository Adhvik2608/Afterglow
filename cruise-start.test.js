import test from 'node:test'
import assert from 'node:assert/strict'
import {cruiseStart} from './net-rally.js'
import {serviceZones} from './vehicle-service.js'
import {heightAt} from './terrain.js'
test('All 60 Cruise arrivals clear through lanes, intersections, Pitlane and each other',()=>{
 const starts=Array.from({length:60},(_,id)=>cruiseStart(id))
 for(const [i,p] of starts.entries()){
   assert.ok(Math.abs(p.x)-3.6>3.5&&Math.abs(p.x)<9)
   assert.ok(Math.abs(p.z-Math.round(p.z/132)*132)>=18)
   assert.ok(Math.cos(p.a)*p.x>0)
   assert.ok(Math.abs(heightAt(p.x,p.z))<.4)
   for(const b of serviceZones())assert.ok(Math.abs(b.x-p.x)>3.1||Math.abs(b.z-p.z)>9)
   for(const q of starts.slice(i+1))assert.ok(Math.hypot(q.x-p.x,q.z-p.z)>=6.49)
 }
})

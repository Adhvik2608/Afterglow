import test from 'node:test'
import assert from 'node:assert/strict'
import {riverPath} from './river-route.js'
import {riverStops,nearRiverRoad,riverRoads} from './river-plan.js'
import {nearestStop,riverClick} from './river-chart.js'
import {worldPoint} from './atlas-view.js'
import {district,districtX,districtZ} from './districts.js'

test('River routes between all scenic stops stay on the drivable ribbons, including every bridge',()=>{
 for(const a of riverStops)for(const b of riverStops){
   const path=riverPath(a,b)
   if(a===b){assert.equal(path.length,0);continue}
   assert.ok(path.length>=Math.hypot(a.x-b.x,a.z-b.z))
   let prev=a
   for(const p of path.points){
     assert.ok(nearRiverRoad(p.x,p.z).edge<=0,a.name+' to '+b.name)
     assert.ok(Math.hypot(p.x-prev.x,p.z-prev.z)<=12.01)
     prev=p
   }
   assert.equal(prev.x,b.x);assert.equal(prev.z,b.z)
 }
})
test('A route from Broadway and the return each use a real westbound city connection',()=>{
 const city={x:3.6,z:87},connections=riverRoads().slice(4).map(road=>road.points[0])
 for(const stop of riverStops){
   for(const path of [riverPath(city,stop),riverPath(stop,city)]){
     assert.ok(path.points.some(p=>connections.some(q=>Math.hypot(p.x-q.x,p.z-q.z)<.1)))
     assert.ok(path.length<(stop.id<11007?18000:29500))
   }
 }
 assert.equal(riverPath(city,{x:132,z:0}),null)
})
test('Atlas clicks retain 25 city districts and all 32 east-bank destinations, including the inset',()=>{
 const scale=1120/27300
 const click=p=>worldPoint((20+scale*(p.x+6600))/1160,(580+scale*p.z)/1160)
 for(let r=0;r<25;r++){
   const p=click({x:districtX(r),z:districtZ(r)})
   assert.equal(district(p.x,p.z),r)
 }
 for(const p of riverStops){
   const hit=click(p)
   assert.equal(nearestStop(hit.x,hit.z),p)
   assert.equal(riverClick(1072+(p.x-13656)*.0105,580+p.z*.077,riverStops[0]),p)
   assert.equal(riverClick(987/2+(p.x-Math.max(8350,Math.min(18860,p.x)))*.265,580+.265*(p.z-Math.max(-4380,Math.min(4380,p.z))),p),p)
 }
})

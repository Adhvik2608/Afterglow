import test from 'node:test'
import assert from 'node:assert/strict'
import {fastest} from './navigation.js'
import {floorOf,floorOptions,insideRoute,roomGoal,roomPath,layout} from './plans.js'
import {riverRoads,bridgeMid,riverSample} from './river-plan.js'

function near(a,b){assert.ok(Math.abs(a-b)<1e-7,a+' vs '+b)}
function coords(route){return route.points.map(p=>[p.x,p.z])}
test('Both segment ends participate in A* even when the farther junction wins',()=>{
 const a={x:0,z:40},b={x:132,z:125}
 const r=fastest(a,b),back=fastest(b,a)
 assert.deepEqual(coords(r),[[0,40],[0,132],[132,132],[132,125]])
 assert.deepEqual(coords(back),coords(r).reverse())
 near(r.seconds,92/18+132/12+7/12)
 near(r.length,231);near(back.seconds,r.seconds)
 // Reversing the route exercises selection of the farther terminal junction.
 assert.equal(r.points[0],a);assert.equal(r.points.at(-1),b)
})
test('Same-road directions travel directly, include partial blocks and handle a stationary pin',()=>{
 const a={x:3.6,z:52},b={x:3.6,z:79}
 const route=fastest(a,b)
 assert.deepEqual(route.points,[a,b])
 near(route.length,27);near(route.seconds,27/18)
 const straight=fastest({x:-29,z:132},{x:119,z:132})
 near(straight.length,148);near(straight.seconds,148/12)
 assert.deepEqual(fastest(a,a),{points:[a],length:0,seconds:0})
})
test('Simplification preserves a reversal from an off-road entrance to the street and back',()=>{
 const route=fastest({x:30,z:45},{x:43,z:45})
 assert.deepEqual(coords(route),[[30,45],[0,45],[43,45]])
 near(route.length,73);near(route.seconds,73/12)
})
test('Beacon Tunnel and Eastwind have distinct approaches even at the same map coordinate',()=>{
 const low={x:1719,z:-4092,y:0},high={...low,y:8}
 const across=fastest({x:1719,z:-4180},low)
 near(across.length,88)
 assert.ok(across.points.some(p=>p.tunnel))
 const upper=fastest({x:1660,z:-4092,y:8},high)
 near(upper.length,59);near(upper.seconds,59/29)
 assert.ok(!upper.points.some(p=>p.tunnel))
 const change=fastest(low,high),back=fastest(high,low)
 assert.ok(change.length>500&&change.points.some(p=>p.tunnel))
 near(back.seconds,change.seconds)
 assert.equal(change.points.at(-1).y,8)
 const pass=fastest({x:1716,z:-4224},{x:1716,z:-3960})
 assert.ok(pass.points.some(p=>p.tunnel&&p.z===-4092))
 near(pass.length,264)
})
test('Boundary intersections remain connected across repeated searches',()=>{
 const a={x:-6600,z:-6600},b={x:6600,z:6600}
 const r=fastest(a,b)
 near(r.length,26400)
 assert.ok(r.seconds>0&&Number.isFinite(r.seconds))
 near(fastest(b,a).seconds,r.seconds)
 assert.ok(r.points.every(p=>Math.max(Math.abs(p.x),Math.abs(p.z))<=6600))
})
test('Inside routes use quarter-metre cells through a doorway and stop before a blocked target',()=>{
 const legal=(x,z)=>Math.abs(x)<=3&&Math.abs(z)<=3&&(x!==0||z>=1)
 const stage={x:-2,z:0,legal}
 const path=insideRoute(stage,{x:2,z:0})
 assert.ok(path.some(p=>p.x===0&&p.z>=1))
 for(const [i,p] of path.entries()){
   assert.ok(legal(p.x,p.z))
   if(i)near(Math.hypot(path[i-1].x-p.x,path[i-1].z-p.z),.25)
 }
 assert.deepEqual(path.at(-1),{x:2,z:0})
 assert.deepEqual(insideRoute(stage,{x:0,z:0}).at(-1),{x:-.25,z:0})
 assert.deepEqual(insideRoute(null,{x:2,z:0}),[])
})
test('Level choices, tunnel versus roof and deck, and interior lift transfers use the active floor',()=>{
 const g={x:1719,z:-4092,vehicleY:0}
 assert.equal(floorOf(g),'Tunnel')
 g.vehicleY=8;assert.notEqual(floorOf(g),'Tunnel')
 g.walking=true;g.character={floorY:20};g.lastRoof={x:1719,z:-4092,floor:20}
 assert.equal(floorOf(g),'R')
 const road=riverRoads()[11],q=riverSample(road,bridgeMid(road))
 assert.equal(floorOf({x:q.x,z:q.z,vehicleY:q.y}),'Deck')
 const venue={id:100105,type:'hotel'}
 assert.deepEqual(floorOptions(g,venue),['B1','G','L2'])
 assert.deepEqual(floorOptions(g,{outdoor:true}),[])
 Object.assign(g,{building:venue,room:venue,floorCode:'G',insideGoal:{building:venue,floor:'L2',where:'wing'},
   indoorStage:{x:0,z:0,visit:1,legal:()=>true}})
 assert.equal(roomGoal(g),layout.lift)
 const lift=roomPath(g)
 assert.equal(roomPath(g),lift)
 g.floorCode='L2';g.indoorStage.visit++
 assert.equal(roomGoal(g),layout.wing)
 assert.notEqual(roomPath(g),lift)
 g.insideGoal.building={id:100106};assert.equal(roomGoal(g),null)
})

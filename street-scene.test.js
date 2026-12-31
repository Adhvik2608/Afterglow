import test from 'node:test'
import assert from 'node:assert/strict'
import {makeDirectory} from './addresses.js'
import {streetBlock} from './city-places.js'
import {streetPlan} from './street-scene.js'
import {riverCanvas} from './river-canvas.js'
import {riverStops,riverJunctions,riverTowers,riverSample,riverRoads,bridgeMid} from './river-plan.js'

test('Broadway terraces, transit stop, meters and banners leave through lanes and doors free',()=>{
 makeDirectory()
 const row=[...streetPlan(0,0),...streetPlan(-1,0)]
 for(const name of ['bistro0','bistro1','awning','mural','bus','flag0','flag1','hydrant','meter']){
   assert.ok(row.some(o=>o.name===name),name)
 }
 assert.deepEqual(row,[...streetPlan(0,0),...streetPlan(-1,0)])
 let count=0
 for(let i=-50;i<50;i++)for(let j=-50;j<50;j++){
   const parts=streetPlan(i,j)
   if(!parts.length)continue
   const doors=streetBlock(i,j)
   for(const o of parts){
     count++
     assert.equal(o.dx*o.dx+o.dz*o.dz,1)
     const dx=Math.abs(o.x-132*Math.round(o.x/132)),dz=Math.abs(o.z-132*Math.round(o.z/132))
     const depth=Math.min(dx,dz)
     assert.ok(depth>10.799)
     if(o.name==='bus')assert.ok(depth+.36<11.4)
     if(o.name.startsWith('flag'))assert.ok(depth+.17<11.4)
     if(o.name.startsWith('bistro'))assert.ok(depth>13.4&&depth<16.)
     for(const p of doors)assert.ok((o.x-p.x)**2+(o.z-p.z)**2>2.85**2)
   }
 }
 assert.ok(count>10000)
})

test('River canvas follows all seven stops, bridge centre, tower fronts and junction signals',()=>{
 const q={stack:0,lights:0,instances:0,tiles:0,paths:0}
 function check(...v){for(const x of v)if(typeof x==='number')assert.ok(Number.isFinite(x))}
 const c={save(){q.stack++},restore(){q.stack--},translate:check,rotate:check,moveTo:check,lineTo:check,
   beginPath(){q.paths++},closePath(){},arc:check,stroke(){},fill(){},fillRect:check,setLineDash(){},
   drawImage(...args){check(...args);q.tiles++}}
 const b={c,w:54,h:36,t:17,s:11,instances:0,art:{tower:Array(6),palm:{}}}
 function frame(p){
   b.x=p.x;b.z=p.z
   riverCanvas(b,p,()=>q.lights++,check)
   assert.equal(q.stack,0)
 }
 for(const p of riverStops)frame(p)
 const road=riverRoads()[11]
 frame(riverSample(road,bridgeMid(road)))
 const count=q.lights
 for(const p of riverJunctions())frame(p)
 assert.ok(q.lights>=count+4*riverJunctions().length)
 const bldgs=riverTowers(riverStops[0].x,riverStops[0].z,430)
 assert.ok(bldgs.length>0)
 for(const p of bldgs)frame(p)
 assert.ok(b.instances>=bldgs.length)
 assert.equal(q.tiles,b.instances*3)
 const prior=q.paths
 frame({x:3.6,z:87})
 assert.equal(prior,q.paths)
})

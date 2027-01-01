import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {riverStops,reachIndex,riverRoads,riverJunctions,nearRiverRoad,riverTowers,riverSample} from './river-plan.js'
import {series} from './aurora-series.js'
import {condition,routine,living} from './lifestyle.js'
import {stormAt,advanceClimate,setClimate} from './climate.js'
import {threadedTree,movingScene,CAP} from './reach-bvh.js'
import {halton} from './aurora-resolve.js'
import {driverRig} from './character-rig.js'
import {newSlot} from './save.js'
import {createDrive} from './roam-drive.js'
import {relocate} from './sandbox.js'
test('All five chapters use distinct surveyed starts and no inaccessible gate',()=>{
 assert.equal(series.length,25)
 assert.ok(riverRoads().reduce((a,r)=>a+r.length,0)>790000)
 assert.equal(riverJunctions().length,901)
 assert.equal(new Set(series.map(e=>e.district)).size,25)
 for(const [i,e] of series.entries()){
   assert.equal(reachIndex(...e.path.slice(0,2)),i)
   assert.ok(e.line.every(p=>nearRiverRoad(p.x,p.z).edge<0))
   assert.ok(e.gold*2.35<320*e.interval)
   for(const p of e.gates){
     const q=nearRiverRoad(p.x,p.z)
     assert.ok(q.edge<0&&Math.abs(q.y-p.y)<.08)
   }
 }
 const lots=riverTowers(13650,0,10000)
 assert.ok(lots.length>8000)
})
test('Eastern crossroads have a common level contact patch across both lanes',()=>{
 for(const j of riverJunctions())if(j.road>=19){
   for(const d of [-10,0,10]){
     const a=riverSample(riverRoads()[j.road],j.s+d),b=riverSample(riverRoads()[j.cross],j.t-d)
     assert.ok(Math.abs(a.y-b.y)<.005)
   }
 }
})
test('Continuous local rainfall changes grip state independently of the time preset',()=>{
 const g={clock:'Night',x:10450,z:2220,regionalWeather:true}
 assert.ok(stormAt(g.x,g.z,0)>.95&&stormAt(7900,0,0)===0)
 for(let i=0;i<480;i++)advanceClimate(g,1/60)
 assert.ok(g.wetness>.9&&g.rain>.9)
 setClimate(g,'Clear',13)
 for(let i=0;i<480;i++)advanceClimate(g,1/60)
 assert.ok(!g.cellActive&&g.rain<.02&&g.wetness>g.rain)
})
test('Driver physiology persists independently and interpolates towards diet targets',()=>{
 const g={career:newSlot(),driver:0,v:7,walking:false}
 const [a,b]=g.career.vitals
 routine(g,'meal');routine(g,'drink')
 assert.ok(a.target>a.weight&&a.weight===b.weight)
 for(let i=0;i<480;i++)living(g,1/60)
 assert.ok(a.weight>b.weight)
 g.walking=true
 for(let i=0;i<3600;i++)living(g,1/60)
 assert.ok(a.muscle>b.muscle&&a.fatigue>.05&&a.sweat>.5)
 routine(g,'rest');assert.ok(a.fatigue<.01&&a.sweat===0)
 assert.deepEqual(newSlot(JSON.parse(JSON.stringify(g.career))).vitals,g.career.vitals)
 assert.deepEqual(b,condition({weight:NaN,fatigue:-1}))
})
test('Threaded hierarchy refits all leaf bounds and forward escape links without invalid nodes',()=>{
 const tree=threadedTree(),boxes=Array.from({length:CAP},(_,i)=>new T.Matrix4().makeTranslation(i,0,-i))
 const color=boxes.map(()=>new T.Color(1,.5,0))
 for(let step=0;step<20;step++){
   boxes[4].makeTranslation(step*7,-step,0)
   const n=tree.update(boxes,color,boxes.length)
   assert.equal(n,CAP*2-1);assert.equal(tree.data[3],n)
   assert.equal(tree.data[4],Math.max(CAP-1,step*7)+.5)
   for(let k=0;k<n;k++)assert.ok(tree.data[k*12+3]>k&&tree.data[k*12+3]<=n)
 }
 assert.equal(halton(1,2),.5);assert.equal(halton(2,3),2/3)
})
test('Skin, hair, chassis and wheels have finite dynamic proxies after relocation, outfit and driver changes',()=>{
 const {g}=createDrive('pro',{assist:'partial'}),scene=new T.Scene(),rig=driverRig(scene,g)
 const actors=movingScene(null)
 try{
   g.career=newSlot();g.drivers=g.career.drivers
   const m=rig.mesh
   for(let i=0;i<4;i++){
     const d=riverStops[10+i];relocate(g,d.x,d.z,d.a,true,true)
     g.driver=i%2;g.drivers[g.driver].hat=i===2
     g.walking=true;g.character.floorY=d.y
     const cam=new T.PerspectiveCamera(52,1,.085,900)
     cam.position.set(g.x,d.y+1.7,g.z+3);cam.lookAt(g.x,d.y+1,g.z);cam.updateMatrixWorld()
     rig(cam,false,false)
     assert.ok(m.visible&&m.material[1].stencilRef===1&&m.material[2].stencilRef===2)
     assert.ok(m.geometry.groups.length>=2)
     const n=actors.update(g,rig,true)
     assert.ok(n>=35&&n<CAP*2&&actors.tex.image.data.every(Number.isFinite))
   }
 }finally{actors.dispose();g.activity.dispose()}
})

test('Alternate gates are clear of lots and award a single boost on crossing',()=>{
 const {g}=createDrive('pro',{assist:'off'}),a=g.activity
 let cuts=0
 try{
   for(const [i,e] of series.entries())for(const [j,p] of e.gates.entries()){
     if(!p.cut)continue
     cuts++
     assert.equal(riverTowers(p.cut.x,p.cut.z,16).length,0)
     a.select(i+11,true);a.gate=j;a.waiting=false;g.goalX=p.x;g.goalZ=p.z
     g.boost=.1;g.x=p.cut.x;g.z=p.cut.z;a.step(1/60);a.step(1/60)
     assert.equal(a.gate,j+1);assert.equal(g.boost,.35)
   }
   assert.ok(cuts>=7)
 }finally{a.dispose()}
})

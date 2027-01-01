import test from 'node:test'
import assert from 'node:assert/strict'
import {Scene,FogExp2} from 'three'
import {buildOutskirts,outskirtsHeight} from './outskirts.js'
import {Surfaces} from './surfaces.js'
import {riverRoads,riverJunctions,riverSample,nearRiverRoad,inRiver,riverParking,riverTowers,riverSignal} from './river-plan.js'
import {districtList} from './city-desk.js'
import {roofLanding} from './roof-landing.js'
import {heightAt} from './terrain.js'
test('Both carriageways clear the hills and meet the deck at every signal',()=>{
 const roads=riverRoads()
 let count=0
 for(const r of roads)for(let s=1;s<r.length;s+=2)for(const offset of [-.49,-.25,0,.25,.49]){
   const p=riverSample(r,s,offset*r.width)
   assert.ok(inRiver(p.x,p.z)&&p.y>outskirtsHeight(p.x,p.z),'terrain occlusion '+r.id+' at '+s)
   count++
 }
 assert.ok(count>250000)
 for(const j of riverJunctions()){
   const a=riverSample(roads[j.road],j.s),b=riverSample(roads[j.cross],j.t)
   assert.ok(Math.abs(a.y-b.y)<.08)
   for(let t=0;t<32;t+=.25)assert.ok(!riverSignal(j,t,true)||!riverSignal(j,t,false))
 }
})
test('River addresses, doors, outward normals, curb parking and roof landings agree',()=>{
 const lots=riverTowers(13650,0,10000),list=districtList(25),ids=new Map(list.map(p=>[p.id,p]))
 const surfaces=new Surfaces()
 assert.ok(lots.length>1600)
 assert.equal(ids.size,lots.length)
 for(const b of lots){
   const a=ids.get(b.id)
   assert.ok(a&&a.kind===b.kind)
   const y=heightAt(a.x,a.z),u=Math.sin(a.a),v=-Math.cos(a.a)
   const hit=surfaces.probe(a.x,a.z,y,2*u,2*v)
   assert.ok(Math.abs(hit.wallT-.725)<.001&&hit.wallNX*u+hit.wallNZ*v<-.99)
   const top=roofLanding({surfaces},a)
   assert.ok(top&&Math.abs(top.floor-b.y-b.h)<.001)
   const car=riverParking(a.x,a.z)
   assert.ok(nearRiverRoad(car.x,car.z).edge<-.5)
 }
})
test('Aurora distant terrain streams one coarse mesh outside the 49 shared contact tiles',()=>{
 const scene=new Scene()
 scene.fog=new FogExp2(0x345876,.0017)
 const update=buildOutskirts(scene,true)
 update(8210,107)
 assert.equal(scene.children.length,50)
 const far=scene.children.find(m=>!m.frustumCulled)
 const a=far.geometry.attributes.position,n=a.version
 update(8210.01,107)
 assert.equal(n,a.version)
 update(9250,-3500)
 assert.ok(a.version>n&&a.array.every(Number.isFinite))
 assert.equal(scene.children.length,50)
 update(0,0)
 assert.ok(!far.visible)
})

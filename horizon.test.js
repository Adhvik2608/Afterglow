import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {createHorizon} from './horizon.js'
import {districts,districtX,districtZ} from './districts.js'
import {buildCity} from './roam-city.js'
import {kit} from './exterior-kit.js'
import {hash,blockType} from './exterior-grid.js'

function makeView(){
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(48,1,.085,420)
 scene.userData.street={air:{value:new T.Vector4()},time:{value:0}}
 const tick=createHorizon(scene),[hills,city]=scene.children
 const update=(x,z,weather={},level=2)=>{
   camera.position.set(x,2,z)
   tick(weather,camera,{level})
 }
 return {scene,camera,hills,city,update}
}
test('All 25 districts share two bounded indexed draws, with no instance or near-world changes',()=>{
 const {scene,camera,hills,city,update}=makeView()
 assert.equal(scene.children.length,2)
 let bytes=0
 for(const mesh of [hills,city]){
   assert.equal(mesh.userData.horizon,true)
   assert(!mesh.isInstancedMesh)
   bytes+=mesh.geometry.index.array.byteLength
   for(const attr of Object.values(mesh.geometry.attributes))bytes+=attr.array.byteLength
 }
 assert(bytes<1200000,bytes)
 const geo=city.geometry,pos=geo.attributes.position
 for(let r=0;r<districts.length;r++){
   const x=districtX(r),z=districtZ(r)
   update(x,z)
   assert(hills.visible)
   if([8,12,17,18].includes(r))assert(city.visible)
   assert(geo.drawRange.count<geo.index.count)
   assert.equal(geo.drawRange.count,geo.userData.shapes*30)
   assert.equal(camera.far,420)
   const version=pos.version
   update(x+40,z+40)
   assert.equal(pos.version,version)
   assert.equal(pos,geo.attributes.position)
 }
 update(7953,44)
 assert(!city.visible&&!hills.visible)
})
test('Clock and lamp uniforms stay shared and mist, rain and quality alter the fade',()=>{
 const {update,hills,city,scene}=makeView()
 update(0,0)
 const u=city.material.uniforms
 assert.equal(u.air,scene.userData.street.air)
 assert.equal(u.time,scene.userData.street.time)
 assert.equal(u.visibility,hills.material.uniforms.visibility)
 assert.equal(u.visibility.value,1)
 update(0,0,{mist:1,rain:.7},0)
 assert(u.visibility.value<.1)
 assert.equal(u.localRange.value,174)
})
test('Distant towers correspond to the solid downtown roof heights and footprints',()=>{
 const {update,city}=makeView()
 update(0,0)
 const geo=city.geometry,a=geo.attributes.position
 const roofs=new Map()
 for(let n=0;n<geo.userData.shapes*8;n+=8){
   if(a.getY(n)>0)continue
   const x=(a.getX(n)+a.getX(n+2))/2,z=(a.getZ(n)+a.getZ(n+2))/2
   roofs.set(x+','+z,a.getY(n+4))
 }
 let coreCount=0
 buildCity(null,{addCore(g,x,z){
   if(absCentre(x)&&absCentre(z)){
     const a=g.attributes.position
     for(const [dx,dz,w,d] of [[-13,-13,12,12],[14,13,14,11],[16,-14,9,10]]){
       const h=roofs.get((x+dx)+','+(z+dz))
       assert(h)
       let top=0
       for(let n=0;n<a.count;n++){
         if(a.getX(n)===dx-w&&a.getZ(n)===dz-d)top=Math.max(top,a.getY(n))
       }
       assert(Math.abs(top-h)<.6)
       coreCount++
     }
   }
 }})
 function absCentre(x){return Math.abs(x)%132===66}
 assert(coreCount>=60)
 const variants=new Set()
 for(let i=-5;i<=5;i++)for(let j=-5;j<=5;j++){
   if(blockType(i,j)!=='downtown')continue
   const style=(hash(i,j)>>>7)%3
   if(variants.has(style))continue
   const [solid]=kit({},'downtown',style),v=solid.v
   const x=132*i+66,z=132*j+66
   const h=roofs.get(x+','+z)
   let actual=0
   for(let n=0;n<v.length;n+=3){
     if(Math.abs(v[n]-66)<=14&&Math.abs(v[n+2]-66)<=14)actual=Math.max(actual,v[n+1])
   }
   assert(Math.abs(actual-h-(style%2?4.39:13))<.1)
   variants.add(style)
 }
 assert.equal(variants.size,3)
})

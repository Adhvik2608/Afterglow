import test from 'node:test'
import assert from 'node:assert/strict'
import {Scene,WebGLRenderTarget} from 'three'
import {districtLight,districtUniforms} from './district-light.js'
import {screenPass} from './city-resolve.js'
import {districtX,districtZ,REGION} from './districts.js'

function values(u){
 return [u.districtShade,u.districtKey,u.districtAir].flatMap(p=>p.value.toArray())
}
function centre(r,extra={}){
 return {x:districtX(r),z:districtZ(r),...extra}
}
test('Subtle time and weather response across every district, with neutral indoor and garage passes',()=>{
 const u=districtUniforms()
 for(let r=0;r<25;r++)for(const day of [0,.5,1]){
   districtLight(centre(r,{day}),u)
   const gains=values(u)
   assert(gains.every(Number.isFinite))
   assert(gains.slice(0,6).every(v=>Math.abs(v)<.1))
   assert(gains[9]>0&&gains[9]<.041)
   districtLight(centre(r,{day,rain:1,mist:1}),u)
   assert(u.districtAir.value.w<gains[9])
 }
 for(const v of [{room:{}},{garage:true},{}]){
   districtLight(centre(8),u)
   districtLight(centre(8,v),u,{options:{grade:!!(v.room||v.garage)}})
   assert(values(u).every(n=>n===0))
 }
})
test('The port favours bronze highlights, hills lift greens and coast shadows cool at night',()=>{
 const u=districtUniforms()
 districtLight(centre(18,{day:1}),u)
 const key=u.districtKey.value
 assert(key.x>key.y&&key.y>key.z)
 districtLight(centre(6),u)
 const shade=u.districtShade.value
 assert(shade.y>shade.x&&shade.y>shade.z)
 districtLight(centre(0,{day:1}),u)
 const daylight=shade.z
 districtLight(centre(0),u)
 assert(shade.z>daylight&&shade.z>shade.x)
})
test('Crossing district corners, western boundaries and the Aurora seam has continuous colour and haze',()=>{
 const u=districtUniforms()
 for(let i=-2.5;i<=2.5;i++)for(let j=-2.5;j<=2.5;j++){
   const sample=(d)=>{
     districtLight({x:i*REGION+d,z:j*REGION+d,day:.27,sunset:.69,rain:.09},u)
     return values(u)
   }
   const a=sample(-.01),b=sample(.01)
   for(let n=0;n<a.length;n++)assert(Math.abs(a[n]-b[n])<.00002)
 }
})
test('Existing resolve keeps a single fullscreen plane and reuses grade vectors',()=>{
 const view=new Scene(),target=new WebGLRenderTarget(32,32)
 const u=screenPass(view,target)
 const air=u.districtAir.value
 districtLight(centre(21),u)
 assert.equal(view.children.length,1)
 assert.equal(view.children[0].material.uniforms.districtAir.value,air)
 assert(air.w>0)
 view.children[0].material.dispose();view.children[0].geometry.dispose();target.dispose()
})

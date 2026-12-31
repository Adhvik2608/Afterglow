// Geometry upload only. Keep world positions, kilometre-scale road coordinates
// and transforms at FP32. Atlas UVs and dark linear tints need >8 bits to avoid
// bleeding and banding. Preserve non-unit/HDR values without clipping.
import * as T from 'three'
export function packed(key,src,width){
 if(key==='position')return new T.Float32BufferAttribute(src,width)
 const normal=key==='normal'
 if(!normal&&key!=='groupID'){
   let unit=true
   for(let i=0;i<src.length;i++)if(src[i]<0||src[i]>1){unit=false;break}
   if(unit){
    const arr=new Uint16Array(src.length)
    for(let i=0;i<src.length;i++)arr[i]=Math.round(src[i]*65535)
    return new T.BufferAttribute(arr,width,true)
   }
 }
 if(normal){
  const arr=new Int16Array(src.length)
  for(let i=0;i<src.length;i++)arr[i]=Math.round(Math.max(-1,Math.min(1,src[i]))*32767)
  return new T.BufferAttribute(arr,width,true)
 }
 const attr=new T.Float16BufferAttribute(src.length,width)
 for(let i=0;i<src.length;i++)attr.array[i]=T.DataUtils.toHalfFloat(src[i])
 return attr
}
// Shared compile-time layout flags. Per-frame pressure changes uniforms or
// instance counts, never shader permutations.
export const variants=Object.freeze({
 road:{VESPER_WET_ASPHALT:1,VESPER_FLOODLIGHTS:1},
 rival:{VESPER_BRAKE_GLOW:1},
 weather:{VESPER_RAIN_STREAKS:1},
 plume:{VESPER_SPRAY:1}
})
export const lightBudget=[0,12,24]
export const flareBudget=[0,48,96]
export const dropBudget=[0,112,240]
export const wakes=[24,56,96]
export const bursts=[12,32,56]
// Stable priority pool for compacting lights with no per-frame sort arrays.
export function lightPicker(src,stride,radius){
 const keep=new Uint32Array(src.length/stride),scores=new Float32Array(keep.length)
 const frustum=new T.Frustum(),clip=new T.Matrix4(),bounds=new T.Sphere(new T.Vector3(),radius)
 return function select(camera,dest,limit,range){
  const eye=camera.position,p=bounds.center
  if(!limit)return 0
  frustum.setFromProjectionMatrix(clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
  let n=0
  for(let j=0;j<src.length;j+=stride){
   p.fromArray(src,j)
   const rank=eye.distanceToSquared(p)
   if(rank>range*range||n===limit&&rank>=scores[n-1]||!frustum.intersectsSphere(bounds))continue
   let k=Math.min(n,limit-1)
   while(k>0&&scores[k-1]>rank){
    scores[k]=scores[k-1];keep[k]=keep[k-1];k--
   }
   scores[k]=rank;keep[k]=j
   if(n<limit)n++
  }
  for(let i=0;i<n;i++){
   const base=keep[i]
   for(let j=0;j<stride;j++)dest[i*stride+j]=src[base+j]
  }
  return n
 }
}
export function sprayCount(q,remaining,distance,power){
 if(power<.08||distance>=65||remaining<=0)return 0
 const weight=(1-Math.max(0,distance-19)/48)*(.45+.55*Math.min(1,power))
 return Math.min(remaining,Math.ceil(q.spray*weight))
}

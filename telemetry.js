// Estimate requested WebGL storage. No readbacks, getError or state queries in draw.
// Tracks object lifetimes including Three's hidden caches. Excludes driver padding,
// shader binaries, backbuffer and foreign contexts. Three allocates most maps via
// texStorage2D. For mutable maps count level zero, excluding duplicate subimages.
export function instrument(gl){
 const buffers=new Map(),textures=new Map(),depths=new Map()
 const bound=new Map(),units=new Array(64).fill(null)
 const stats={left:Infinity,remaining:Infinity,peak:0,bytes:0,buffers:0,textures:0,depths:0,unit:0,depth:null}
 function size(map,key,bytes){
  if(!key)return
  stats.bytes+=bytes-(map.get(key)||0)
  stats.peak=Math.max(stats.bytes,stats.peak)
  if(bytes)map.set(key,bytes)
  else map.delete(key)
  stats.buffers=buffers.size;stats.textures=textures.size;stats.depths=depths.size
 }
 function hook(name,run){
   const original=gl[name]
   if(original)gl[name]=function(){run.apply(null,arguments);return original.apply(gl,arguments)}
 }
 // A budget breach cancels the frame before dispatching excess draws.
 // The caller switches to the safe renderer, preserving the race state.
 function consume(){
   if(--stats.left<0)throw Error('Tier draw ceiling reached')
 }
 hook('drawArrays',consume);hook('drawElements',consume)
 function instances(n){
   consume()
   stats.remaining-=n
   if(stats.remaining<0)throw Error('Profile instance ceiling reached')
 }
 hook('drawArraysInstanced',(mode,first,count,n)=>instances(n))
 hook('drawElementsInstanced',(mode,count,type,offset,n)=>instances(n))
 function bpp(format){
  switch(format){
   case gl.R8:case gl.RED:return 1
   case gl.R16F:case gl.RG8:case gl.DEPTH_COMPONENT16:return 2
   case gl.RGB:case gl.RGB8:return 3
   case gl.RGBA16F:return 8
   case gl.RGBA32F:return 16
   default:return 4
  }
 }
 hook('bindBuffer',(target,b)=>bound.set(target,b))
 hook('bufferData',(target,data,usage,start,length)=>size(buffers,bound.get(target),typeof data==='number'?data:length?length*data.BYTES_PER_ELEMENT:data?.byteLength||0))
 hook('deleteBuffer',b=>size(buffers,b,0))
 hook('activeTexture',u=>stats.unit=u-gl.TEXTURE0)
 hook('bindTexture',(target,t)=>{if(target===gl.TEXTURE_2D)units[stats.unit]=t})
 hook('texStorage2D',(target,levels,format,w,h)=>{
  if(target===gl.TEXTURE_2D)size(textures,units[stats.unit],Math.ceil(w*h*bpp(format)*(levels>1?4/3:1)))
 })
 hook('texImage2D',(target,level,format,w,h,src)=>{
   if(target===gl.TEXTURE_2D&&!level)size(textures,units[stats.unit],(src?.width||w)*(src?.height||h)*bpp(format))
 })
 hook('deleteTexture',t=>size(textures,t,0))
 hook('bindRenderbuffer',(_,b)=>stats.depth=b)
 hook('renderbufferStorage',(_,f,w,h)=>size(depths,stats.depth,w*h*bpp(f)))
 hook('renderbufferStorageMultisample',(_,n,f,w,h)=>size(depths,stats.depth,w*h*bpp(f)*n))
 hook('deleteRenderbuffer',b=>size(depths,b,0))
 return stats
}
export function memoryLine(stats){
 const heap=performance.memory?.usedJSHeapSize
 return (heap?'JS '+Math.round(heap/1048576)+' MiB':'JS n/a')+'   GPU ≈'+Math.round((stats?.bytes||0)/1048576)+' MiB'
}

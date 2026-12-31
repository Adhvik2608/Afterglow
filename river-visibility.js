import {uploadBatch} from './instance-range.js'

// Horizontal envelope of the view and its reflection in the water. Expand
// the diagonal half-angle for pitch, roll, camera motion and road grade.
export function sight(out,camera){
 const e=camera.matrixWorld.elements
 const x=-e[8],z=-e[10],len=Math.hypot(x,z)
 const half=Math.atan(Math.hypot(camera.aspect,1)*Math.tan(camera.fov*Math.PI/360)/camera.zoom)
 const angle=half+Math.acos(Math.min(len,1))+.15
 out.all=angle>1.53||!!camera.view?.enabled
 out.x=camera.position.x;out.z=camera.position.z
 const a=x/(len||1),b=z/(len||1),s=Math.sin(angle),c=Math.cos(angle)
 out.ax=a*s+b*c;out.az=b*s-a*c
 out.bx=a*s-b*c;out.bz=b*s+a*c
 out.a=a;out.b=b;out.angle=angle
 return out
}
export function inside(v,x,z,radius){
 if(v.all)return true
 x-=v.x;z-=v.z
 return x*v.ax+z*v.az>=-radius&&x*v.bx+z*v.bz>=-radius
}
// Reuse one backing store per batch. The full transforms survive both
// compaction and half turns. Shader animation remains on the same instances.
export function staticView(entries){
 const batches=entries.map(([mesh,r])=>{
   const n=mesh.instanceMatrix.count
   return {mesh,r,m:new Float32Array(n*16),c:new Float32Array(n*3),ids:new Uint16Array(n)}
 })
 const v={}
 let dirty=true,x,z,a,b,angle,all
 return {
  capture(){
   dirty=true
   for(const f of batches){
     const mesh=f.mesh
     f.n=mesh.count
     f.m.set(mesh.instanceMatrix.array.subarray(0,f.n*16))
     if(mesh.instanceColor)f.c.set(mesh.instanceColor.array.subarray(0,f.n*3))
   }
  },
  draw(camera,full){
   sight(v,camera)
   v.all||=full
   if(!dirty&&v.all===all&&(all||((v.x-x)**2+(v.z-z)**2<100&&v.a*a+v.b*b>.997&&Math.abs(v.angle-angle)<.045)))return
   x=v.x;z=v.z;a=v.a;b=v.b;angle=v.angle;all=v.all
   for(const {mesh,n,r,m,c,ids} of batches){
     let count=0,changed=dirty
     const mat=mesh.instanceMatrix.array,tint=mesh.instanceColor?.array
     for(let i=0;i<n;i++){
       const src=16*i
       if(!inside(v,m[src+12],m[src+14],r+12))continue
       if(dirty||ids[count]!==i||count>=mesh.count){
         changed=true;ids[count]=i
         for(let k=0;k<16;k++)mat[count*16+k]=m[src+k]
         if(tint)for(let k=0;k<3;k++)tint[count*3+k]=c[i*3+k]
       }
       count++
     }
     mesh.count=count
     if(changed)uploadBatch(mesh)
   }
   dirty=false
  }
 }
}

// Preorder threaded BVH. Each row contains lo.xyz/escape, hi.xyz/leaf,
// and a linear radiance proxy. A miss skips both children without a stack.
import * as T from 'three'
import {riverTowers} from './river-plan.js'
import {bodyLength,bodyWidth} from './impacts.js'
import {heightAt} from './terrain.js'
const {min,max,abs,cos,sin}=Math
export const CAP=48
export function threadedTree(){
 const data=new Float32Array(CAP*2*12),order=new Int16Array(CAP)
 let last=-1,count=0,frame=0
 function split(items,l,r){
   if(r-l<2)return
   let x=Infinity,z=Infinity,u=-Infinity,v=-Infinity
   for(let k=l;k<r;k++){
     const m=items[order[k]].elements
     x=min(x,m[12]);u=max(u,m[12]);z=min(z,m[14]);v=max(v,m[14])
   }
   const axis=u-x>v-z?12:14
   order.subarray(l,r).sort((a,b)=>items[a].elements[axis]-items[b].elements[axis])
   const mid=l+r>>1
   split(items,l,mid);split(items,mid,r)
 }
 function refit(items,tints,l,r){
   const a=count++*12
   if(r-l===1){
     const index=order[l],m=items[index].elements,c=tints[index]
     for(let j=0;j<3;j++){
       const e=.5*(abs(m[j])+abs(m[j+4])+abs(m[j+8]))
       data[a+j]=m[j+12]-e;data[a+4+j]=m[j+12]+e
     }
     data[a+7]=1;data[a+8]=c.r;data[a+9]=c.g;data[a+10]=c.b
   }else{
     const mid=l+r>>1,left=refit(items,tints,l,mid),right=refit(items,tints,mid,r)
     for(let j=0;j<3;j++){
       data[a+j]=min(data[left+j],data[right+j]);data[a+j+4]=max(data[left+j+4],data[right+j+4])
     }
     data[a+7]=0
   }
   data[a+3]=count;return a
 }
 return {data,update(items,tints,n){
   count=0
   if(n>CAP)throw RangeError('Too many ray proxies')
   if(!n)return 0
   if(last!==n||++frame%16===0){
     for(let k=0;k<n;k++)order[k]=k
     split(items,0,n);last=n
   }
   refit(items,tints,0,n)
   return count
 }}
}
export function movingScene(depth){
 const tree=threadedTree(),tex=new T.DataTexture(tree.data,3,CAP*2,T.RGBAFormat,T.FloatType)
 const poses=Array.from({length:CAP},()=>new T.Matrix4()),rgb=poses.map(()=>new T.Color())
 const history=new WeakMap(),wheels=[{},{},{},{}],joints=Array.from({length:13},()=>({}))
 const prev=new T.InstancedBufferAttribute(new Float32Array(CAP*16),16)
 const geo=new T.BoxGeometry()
 geo.setAttribute('backward',prev)
 const uniforms={invVP:{value:new T.Matrix4()},depth:{value:depth},resolution:{value:new T.Vector2()},oldVP:{value:new T.Matrix4()}}
 const mat=new T.ShaderMaterial({uniforms,side:T.BackSide,depthTest:false,depthWrite:false,
 vertexShader:`
 attribute mat4 backward;
 varying mat4 vBack,vLocal;
 void main(){
   vLocal=inverse(instanceMatrix);
   vBack=backward;
   gl_Position=projectionMatrix*viewMatrix*instanceMatrix*vec4(position,1.);
 }`,fragmentShader:`
 varying mat4 vBack,vLocal;
 uniform sampler2D depth;
 uniform vec2 resolution;
 uniform mat4 invVP,oldVP;
 void main(){
   vec2 uv=gl_FragCoord.xy/resolution;
   vec4 h=invVP*vec4(uv*2.-1.,texture2D(depth,uv).r*2.-1.,1.);
   vec4 p=h/h.w;
   vec3 q=abs((vLocal*p).xyz);
   if(max(max(q.x,q.z),q.y)>.57)discard;
   vec4 old=oldVP*vBack*p;
   gl_FragColor=vec4(.5+.5*old.xy/max(.01,old.w)-uv,old.w,1.);
 }`})
 const scene=new T.Scene(),mesh=new T.InstancedMesh(geo,mat,CAP)
 mesh.frustumCulled=false;scene.add(mesh)
 const m=new T.Matrix4(),root=new T.Matrix4(),local=new T.Matrix4(),back=new T.Matrix4()
 const pos=new T.Vector3(),size=new T.Vector3(),q=new T.Quaternion(),rot=new T.Euler()
 let n,stamp=0,near=[],lastX=Infinity,lastZ=Infinity
 function box(x,y,z,a,w,h,d,ax=0,az=0){
   return m.compose(pos.set(x,y,z),q.setFromEuler(rot.set(ax,-a,az,'YXZ')),size.set(w,h,d))
 }
 function add(key,matrix,c){
   const i=n++
   poses[i].copy(matrix);rgb[i].set(c)
   if(!key)return
   const old=history.get(key)||{pose:new T.Matrix4()}
   if(old.frame===stamp-1)back.copy(matrix).invert().premultiply(old.pose)
   else back.identity()
   back.toArray(prev.array,i*16);mesh.setMatrixAt(i,matrix)
   old.frame=stamp;old.pose.copy(matrix);history.set(key,old)
 }
 function update(g,rig,rays){
   n=0;stamp++
   const p=g.walking?g.park:g,a=p.a,y=g.vehicleY??0,w=bodyWidth(g.vehicle),l=bodyLength(g.vehicle)
   add(p,box(p.x,y+.72,p.z,a,2*w,1.56,2*l,g.roadPitch||0,g.roll||0),g.paint||0xe75b36)
   for(let k=0;k<4;k++){
     const x=(k&1?1:-1)*(w-.16),z=(k<2?-1:1)*(g.vehicle.wheelbase||2.7)*.5
     add(wheels[k],box(p.x+cos(a)*x-sin(a)*z,y+.36+(g.wheelTravel?.[k]||0),p.z+sin(a)*x+cos(a)*z,a+(g.wheelAngleRad?.[k]||0),.38,.81,.81,g.wheelSpin?.[k]||0),0x263145)
   }
   if(rig.mesh.visible){
     rig.mesh.updateMatrixWorld()
     const d=g.drivers[g.driver],b=g.career?.vitals?.[g.driver]
     for(let i=0;i<13;i++){
       const h=i===1?.29:i===0?.63:i<6?.34:i<10?.45:.18
       const r=i===1?(d.hat?.315:.27):i===0||i===12?.49+.13*((b?.weight||.42)-.42):.17
       root.copy(rig.mesh.matrixWorld).multiply(local.fromArray(rig.matrices,16*i))
       root.multiply(box(0,i===0?.29:i===1?0:-h*.44,0,0,r,h,r*.83))
       add(joints[i],root,i===1?d.skin||0xc98065:[0xe87949,0x2487ab,0x8a4d93,0xacacad,0x5f6982][d.outfit%5])
     }
   }
   for(let i=0;i<g.count&&n<25;i++){
     const c=g.traffic[i]
     if(!c?.alive||(c.x-g.x)**2+(c.z-g.z)**2>82**2)continue
     add(c,box(c.x,(c.vehicleY??heightAt(c.x,c.z))+.76,c.z,c.a,2,1.55,4.52),i%2?0x579cf2:0xdb5652)
   }
   for(let i=0;i<g.walkers&&n<31;i++){
     const c=g.crowd[i]
     if(!c||(c.x-g.x)**2+(c.z-g.z)**2>36**2)continue
     add(c,box(c.x,(c.floor??heightAt(c.x,c.z))+.93,c.z,c.angle||0,.75,2,.78),0xc48857)
   }
   mesh.count=n;mesh.instanceMatrix.needsUpdate=prev.needsUpdate=true
   if(!rays)return 0
   const gate=g.activity?.active&&g.activity.event.gates?.[g.activity.gate]
   if(gate)add(null,box(gate.x,gate.y+5.35,gate.z,gate.a,gate.width,.42,.5),0x4cffff)
   if((g.x-lastX)**2+(g.z-lastZ)**2>23**2){
     lastX=g.x;lastZ=g.z
     const dist=b=>(b.x-g.x)**2+(b.z-g.z)**2
     near=riverTowers(g.x,g.z,158).sort((a,b)=>dist(a)-dist(b))
   }
   for(const b of near){
     if(n===CAP)break
     add(null,box(b.x,b.y+b.h*.5,b.z,-b.a,b.w,b.h,b.d),[0x5186b2,0xc3726c,0x488eae,0x87569d,0x49afa4][b.kind])
   }
   tex.needsUpdate=true
   return tree.update(poses,rgb,n)
 }
 return {scene,uniforms,update,tex,dispose(){mesh.dispose();tex.dispose();geo.dispose();mat.dispose()}}
}

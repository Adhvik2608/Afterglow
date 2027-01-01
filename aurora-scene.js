// Emissive wayfinding and district sculptures. Two instanced submissions,
// including the soft sleeve around each light. No per-frame scene churn.
import * as T from 'three'
import {reachDistricts,reachIndex,riverStops,inRiver} from './river-plan.js'
const {cos,sin,PI,hypot}=Math
const swatches=[0x70edff,0xff548f,0x37ffc3,0xb494ff,0xffb954]
export function auroraLights(scene){
 function layer(halo){
   const mat=new T.MeshBasicMaterial({transparent:halo,depthWrite:!halo,opacity:halo?.117:1,
     blending:halo?T.AdditiveBlending:T.NormalBlending})
   const mesh=new T.InstancedMesh(new T.BoxGeometry(),mat,620)
   mesh.setColorAt(0,new T.Color());mesh.frustumCulled=false;mesh.count=0
   mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
   mesh.instanceColor.setUsage(T.DynamicDrawUsage)
   scene.add(mesh);return mesh
 }
 const solid=layer(false),haze=layer(true),m=new T.Matrix4(),s=new T.Vector3(),p=new T.Vector3(),q=new T.Quaternion()
 const up=new T.Vector3(0,1,0),d=new T.Vector3(),color=new T.Color()
 let glow=false
 function line(x,y,z,u,v,w,r,c,energy=1.4){
   if(solid.count>=620)return
   d.set(u-x,v-y,w-z)
   const h=d.length();if(h<.001)return
   q.setFromUnitVectors(up,d.normalize())
   p.set((x+u)*.5,(y+v)*.5,(z+w)*.5)
   color.setHex(c).multiplyScalar(energy)
   const i=solid.count++
   solid.setMatrixAt(i,m.compose(p,q,s.set(r,h+r*.2,r)));solid.setColorAt(i,color)
   if(glow){
     haze.setMatrixAt(i,m.compose(p,q,s.set(r*4,h+r*.5,r*4)));haze.setColorAt(i,color);haze.count++
   }
 }
 function arch(b,t,first,last,next){
   const u=cos(b.a),v=sin(b.a),r=b.width*.5-.4,x=b.x,y=b.y+.13,z=b.z,h=5.3
   const c=last||b.bonus?0xffcb4b:first?0x39ffde:0x8274ff
   const pulse=first?1.7+.44*sin(t*4):.85
   function bar(l,k,a,f,w,col=c){line(x+l*u,y+k,z+l*v,x+a*u,y+f,z+a*v,w,col,pulse)}
   for(const sign of [-1,1]){
     const n=sign*r
     bar(n,0,n,h-1,.19)
     bar(n,h-1,n-sign,h,.19)
     bar(n-sign,h,sign*.55,h,.13)
     for(let i=0;i<3;i++)bar(n-sign*.5,1+i*.83,n,1.35+i*.83,.13)
     bar(n,.03,sign*.72*r,.03,.075)
   }
   if(last)for(let i=-6;i<=6;i++)bar(i*.55,4.5+(i&1)*.41,i*.55+.48,4.5+(i&1)*.41,.36,0xffffff)
   if(next){
     const side=Math.sign(sin(next.a-b.a))
     if(Math.abs(sin(next.a-b.a))>.5)for(let i=-1;i<=1;i++){
      bar(i*1.6-side*.42,3.52,i*1.6+side*.42,4.21,.2,0xffb838)
      bar(i*1.6-side*.42,4.90,i*1.6+side*.42,4.21,.2,0xffb838)
     }
   }
 }
 function sculpture(p,i,t,n){
   const c=swatches[(i/5|0)%5],alt=swatches[(i+2)%5]
   const cross=p===riverStops[0]?-34:0
   const x=p.x+sin(p.a)*110+cos(p.a)*cross,z=p.z-cos(p.a)*110+sin(p.a)*cross,y=p.y+41+sin(t*.7+i)*1.3
   const type=i%5
   for(let b=0;b<3;b++){
     const tilt=[.35,1.15,.02,1.4,.68][type]+(b-1)*.52
     const phase=p.a+.16*sin(t*.38+b*2)+b*(type===4?.94:.24)
     const R=(type===1?20:15)-b*2.25
     let X,Y,Z
     for(let k=0;k<=n;k++){
       const a=k*2*PI/n+t*(b%2?-.22:.23)
       const r=R*(type===2?.89+.15*cos(5*a):type===3?.95+.09*sin(3*a):1)
       const u=r*cos(a),v=r*sin(a)
       const xx=x+cos(phase)*u-sin(phase)*v*sin(tilt)
       const yy=y+v*cos(tilt)+(type===1?b*3:0)
       const zz=z+sin(phase)*u+cos(phase)*v*sin(tilt)
       if(k)line(X,Y,Z,xx,yy,zz,b===1?.42:.23,k%7?b===1?alt:c:0xffffff,1.8)
       if(k&&k%4===0)line(xx,yy,zz,xx,yy+.9,zz,.56,0xffffff)
       X=xx;Y=yy;Z=zz
     }
   }
   for(let i=0;i<6;i++){
     const a=PI*i/3+t*.5,X=x+cos(a)*3.3,Z=z+sin(a)*3.3
     line(x,y-7,z,X,y,Z,.32,c);line(x,y+7,z,X,y,Z,.32,alt)
   }
 }
 return function draw(g,quality){
   solid.count=haze.count=0;glow=quality.level>0
   if(inRiver(g.x,g.z)){
     const t=g.stable?0:g.shared?.time??g.time,a=g.activity
     const idx=reachIndex(g.x,g.z)
     const origin=riverStops[0]
     if(hypot(g.x-origin.x,g.z-origin.z)<590)sculpture(origin,0,t,glow?44:24)
     const b=reachDistricts[idx]
     if(hypot(g.x-b.x,g.z-b.z)<570)sculpture(b,idx,t,glow?36:20)
     if(a.active&&a.event.aurora){
       const gates=a.event.gates
       for(let i=a.gate;i<Math.min(a.gate+5,gates.length);i++)
         if(hypot(g.x-gates[i].x,g.z-gates[i].z)<410){
           arch(gates[i],t,i===a.gate,i===gates.length-1,gates[i+1])
           if(gates[i].cut)arch(gates[i].cut,t,i===a.gate,false,null)
         }
     }
   }
   for(const mesh of [solid,haze]){
     mesh.visible=mesh.count>0
     if(!mesh.visible)continue
     mesh.instanceMatrix.needsUpdate=mesh.instanceColor.needsUpdate=true
     quality.instances+=mesh.count
   }
 }
}

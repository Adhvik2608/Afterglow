import * as T from 'three'
import {V,pointTo,seeded,L} from './circuit.js'
import {gates,duelGates} from './rush.js'

// World-space light ribbons. No textures, framebuffers or independent particle
// objects. A single draw range covers two aerial shells and the wingtip trails.
export function festival(scene){
 const cap=320,geo=new T.BufferGeometry(),indices=[]
 const pos=new T.BufferAttribute(new Float32Array(cap*12),3).setUsage(T.DynamicDrawUsage)
 const light=new T.BufferAttribute(new Float32Array(cap*16),4).setUsage(T.DynamicDrawUsage)
 for(let i=0;i<cap*4;i+=4)indices.push(i,i+1,i+2,i+2,i+1,i+3)
 geo.setAttribute('position',pos);geo.setAttribute('glint',light);geo.setIndex(indices)
 const mat=new T.ShaderMaterial({transparent:true,blending:T.AdditiveBlending,side:T.DoubleSide,depthWrite:false,
 vertexShader:`attribute vec4 glint; varying vec4 v;
 void main(){ v=glint; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
 fragmentShader:`varying vec4 v;
 void main(){
   float d=abs(v.x),glow=pow(max(0.,1.-d),2.);
   float core=1.-smoothstep(.03,.23,d);
   vec3 color=mix(vec3(.01,.74,1.),vec3(1.,.28,.028),v.z);
   gl_FragColor=vec4(mix(color,vec3(1.),core*.63),(.82*glow+.58*core)*v.y*v.w);
 }`})
 mat.forceSinglePass=true
 const mesh=new T.Mesh(geo,mat);mesh.frustumCulled=false;mesh.renderOrder=5;scene.add(mesh)
 const rand=seeded(797),origin=V(),a=V(),b=V(),normal=V(),ray=V()
 const stars=Array.from({length:108},(_,i)=>{
   const y=rand()*2-1,t=i*2.39996,r=Math.sqrt(1-y*y)
   return {v:V(Math.cos(t)*r,y,Math.sin(t)*r).multiplyScalar(8+rand()*10),delay:rand()*.071,life:.72+rand()*.7}
 })
 let count=0
 function line(eye,w,k,hue,fade){
   normal.subVectors(a,b).cross(ray.subVectors(eye,b)).normalize().multiplyScalar(w)
   let i=count++*4
   for(let side=-1;side<=1;side+=2){
     pos.setXYZ(i,a.x+side*normal.x,a.y+side*normal.y,a.z+side*normal.z);light.setXYZW(i++,side,k,hue,1)
     pos.setXYZ(i,b.x+side*normal.x,b.y+side*normal.y,b.z+side*normal.z);light.setXYZW(i++,side,k,hue,fade)
   }
 }
 function star(p,v,t){
   p.copy(origin).addScaledVector(v,t*(1-.34*t))
   p.y+=2.4*t-5.5*t*t
 }
 function burst(eye,s,x,height,t,hue,n){
   if(t<=0||t>1.49)return
   pointTo(origin,s,x,height)
   for(let i=0;i<n;i++){
     const {v,delay,life}=stars[i],u=t-delay
     if(u<=0||u>life)continue
     star(a,v,u);star(b,v,Math.max(0,u-.18))
     line(eye,.225,Math.min(1,(life-u)*2.3),i%6?hue:1-hue,.024)
   }
 }
 const lanes=[-1,1]
 let previous,charge=0
 return (g,camera,dt,q,menu)=>{
   count=0
   if(previous!==g){previous=g;charge=0}
   if(menu||g.p>3||g.stable){mesh.visible=false;return}
   const eye=camera.position,r=g.rush,n=q.level?108:64
   charge+=((g.boosting?1:0)-charge)*(1-Math.exp(-dt*15))
   if(r&&g.clipTime==null){
     if(g.time<1.4){
       burst(eye,96,-12,14,g.time+.84,0,n)
       burst(eye,105,14,16,g.time+.54,1,n)
     }else if(g.s>L-120){
       const t=1.8-(L-g.s)/68
       burst(eye,L+39,-11,13,t,1,n)
       burst(eye,L+51,13,16,t-.49,0,n)
     }else if(r.grade===2&&g.time-r.last<1.48){
       const s=(r.duel?duelGates:gates)[r.index-1][0]
       burst(eye,s+78,(r.index%2?1:-1)*8,14,g.time-r.last,1,n)
     }
   }
   if(charge>.04&&g.v>8){
     for(const k of lanes){
       // Trace the arc of the car back across the surface. A dimmer,
       // broader ribbon tracks the wet reflection directly underneath.
       for(let i=0;i<9;i++){
         const l=i*.49,z=g.s-2.21-l
         const x=g.x+k*.84-(g.vx||0)*l/Math.max(20,g.v)+g.turn*.19
         const h=.86+.012*Math.sin(g.time*22+i)
         pointTo(a,z,x,h);pointTo(b,z-.53,x-(g.vx||0)*.53/Math.max(20,g.v),h-.014)
         line(eye,.139,charge*(1-i/9),0,.82)
         if(g.p===1){
           pointTo(a,z,x,.058);pointTo(b,z-.53,x,.058)
           line(eye,.43,charge*(1-i/9)*.53,0,.93)
         }
       }
     }
   }
   mesh.visible=count>0
   if(count){geo.setDrawRange(0,count*6);pos.needsUpdate=light.needsUpdate=true}
 }
}

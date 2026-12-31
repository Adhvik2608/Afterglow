import * as T from 'three'
import {pt} from './circuit.js'
import {gates,duelGates} from './rush.js'

// One indexed mesh, including the light spilling across the track. Each
// ribbon fades at its edges. The depth buffer hides it behind cars and walls.
export function neonGates(scene){
 const points=[],data=[],indices=[],offset=[0]
 for(const [s,x] of [...gates,duelGates[0]]){
   const p=(a,b,z=0)=>pt(s+z,x+a,b)
   const line=(a,b,dir,strength=1,gold=0)=>{
     const start=points.length/3
     for(const [v,k] of [[a,-1],[a,1],[b,-1],[b,1]]){
       points.push(v.x+dir.x*k,v.y+dir.y*k,v.z+dir.z*k)
       data.push(k,strength,gold,s)
     }
     indices.push(start,start+1,start+2,start+1,start+3,start+2)
   }
   function bar(x1,y1,x2,y2,width,light=1,gold=0){
     const t=width/Math.hypot(x2-x1,y2-y1)
     line(p(x1,y1),p(x2,y2),p((y1-y2)*t,(x2-x1)*t).sub(p(0,0)),light,gold)
   }
   for(const k of [-1,1]){
     bar(k*3.1,.02,k*3.1,3.3,.59)
     bar(k*3.1,3.26,k*2.45,3.96,.59)
     bar(k*2.5,3.92,0,3.92,.59)
     bar(k*3.47,.05,k*3.47,2.6,.105,.97)
     for(let i=0;i<3;i++)bar(k*3.55,2.54+i*.25,k*3.78,2.78+i*.25,.12)
     bar(k*.82,3.48,0,2.95,.23,1,1)
     bar(k*1.08,3.65,k*2.25,3.65,.095,.72)
     for(let j=0;j<4;j++){
       const z=-3.5-j*3.1
       const a=p(k*1.32,.053,z-1.1),b=p(0,.053,z)
       line(a,b,p(0,0,.52).sub(p(0,0)),1-j*.14,1)
     }
     for(let j=0;j<8;j++){
       const z=-17-j*6.6
       line(p(k*1.08,.078,z-1.2),p(0,.078,z),p(0,0,.62).sub(p(0,0)),.75-j*.049)
     }
     for(let i=0;i<12;i++){
       const z=-2.35*i
       line(p(3.1*k,.044,z),p(3.1*k,.044,z-1.4),p(.18,0).sub(p(0,0)),1-i*.066)
     }
     line(p(k*3.1,.041,-6),p(k*3.1,.041,2),p(1.55,0).sub(p(0,0)),.19)
   }
   line(p(-3.1,.05),p(3.1,.05),p(0,0,.64).sub(p(0,0)))
   offset.push(indices.length)
 }
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(points,3))
 geo.setAttribute('lightData',new T.Float32BufferAttribute(data,4));geo.setIndex(indices)
 const mat=new T.ShaderMaterial({
   transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,
   uniforms:{along:{value:0},time:{value:0}},
   vertexShader:`attribute vec4 lightData;varying vec4 v;
   void main(){v=lightData;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`,
   fragmentShader:`varying vec4 v;uniform float along,time;
   void main(){
     float d=abs(v.x);
     float edge=max(.012,fwidth(v.x)*.65);
     float core=1.-smoothstep(.115-edge,.115+edge,d);
     float halo=pow(max(0.,1.-d),3.);
     float a=(.84*core+.46*halo)*v.y*(.92+.08*sin(time*5.));
     vec3 hue=mix(vec3(.015,.94,1.),vec3(1.,.43,.035),v.z);
     gl_FragColor=vec4(mix(hue,vec3(1.),core*.36),a*(1.-smoothstep(125.,202.,v.w-along)));
   }`
 })
 mat.forceSinglePass=true
 const mesh=new T.Mesh(geo,mat)
 mesh.frustumCulled=false;mesh.renderOrder=4;scene.add(mesh)
 return g=>{
   mesh.visible=!!g.rush&&g.rush.index<gates.length
   if(!mesh.visible)return
   const i=g.rush.duel&&!g.rush.index?gates.length:g.rush.index
   geo.setDrawRange(offset[i],offset[i+1]-offset[i])
   mat.uniforms.along.value=g.s;mat.uniforms.time.value=g.time
 }
}

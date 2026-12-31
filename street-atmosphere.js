import {uploadPrefix,uploadBatch} from './instance-range.js'
import * as T from 'three'
import {roadHeight} from './elevation.js'
// Lamps, rain spray and cross-street vapour share one instanced quad batch
// and sample the existing street noise. No new image or render target.
export function streetAtmosphere(scene){
 const max=128,geo=new T.PlaneGeometry()
 const color=new T.InstancedBufferAttribute(new Float32Array(4*max),4).setUsage(T.DynamicDrawUsage)
 geo.setAttribute('lightKind',color)
 const material=new T.ShaderMaterial({
   transparent:true,depthWrite:false,blending:T.AdditiveBlending,
   uniforms:{grain:scene.userData.street.grain,time:scene.userData.street.time},
   vertexShader:`
   attribute vec4 lightKind;
   varying vec4 tint;
   varying vec2 uv0;
   varying float seed;
   void main(){
     vec4 center=instanceMatrix[3];
     vec4 at=viewMatrix*center;
     vec2 dims=vec2(instanceMatrix[0].x,instanceMatrix[1].y);
     at.xy+=position.xy*dims;
     gl_Position=projectionMatrix*at;
     vec3 fade=lightKind.rgb*smoothstep(1.8,6.,-at.z)*(1.-smoothstep(42.,108.,-at.z));
     tint=vec4(fade,lightKind.a);
     uv0=uv;
     seed=fract(dot(center.xz,vec2(.0721,.3495)));
   }`,
   fragmentShader:`
   varying vec2 uv0;
   varying vec4 tint;
   varying float seed;
   uniform float time;
   uniform sampler2D grain;
   void main(){
    vec2 p=uv0;
    float y=p.y,x=2.*p.x-1.;
    float a;
    if(tint.w<.5){
      // Scattered light suspended in the rain, strongest at the luminaire.
      float radius=.08+.88*(1.-y);
      float shaft=1.-smoothstep(0.,radius,abs(x));
      a=shaft*shaft*smoothstep(0.,.57,y)*(1.-smoothstep(.92,1.,y))*(.35+y*y);
    }else{
      float wind=time*(tint.w>1.5?.18:.055);
      vec2 phase=vec2(seed+wind*.26,seed-wind);
      vec2 curl=texture2D(grain,phase+.012*p).gb-.5;
      float n=texture2D(grain,phase*.63+p*.03+curl*.004).g;
      x+=.34*curl.y+.36*y*sin(3.5*y+time+seed*47.);
      float r=(tint.w>1.5?1.:.18)+y*.52;
      a=(1.-smoothstep(.02,r,abs(x)))*smoothstep(0.,.14,y)*(1.-smoothstep(.21,1.,y));
      a*=smoothstep(.24,.75,n+curl.x*.64);
      a*=1.-smoothstep(.76,1.,abs(uv0.x*2.-1.));
    }
    gl_FragColor=vec4(tint.rgb,clamp(a,0.,1.));
    #include <colorspace_fragment>
   }`
 })
 const mesh=new T.InstancedMesh(geo,material,max)
 mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);mesh.userData.skipMirror=true
 mesh.frustumCulled=false;mesh.renderOrder=6;mesh.visible=false
 scene.add(mesh)
 const matrix=new T.Matrix4(),probe=new T.Vector3()
 function emit(camera,x,y,z,w,h,r,g,b,kind){
   if(mesh.count>=max)return
   probe.set(x,y,z).applyMatrix4(camera.matrixWorldInverse)
   if(probe.z>-.9||probe.z< -112||Math.abs(probe.x)>w-probe.z*camera.aspect||Math.abs(probe.y)>h-probe.z*.86)return
   mesh.setMatrixAt(mesh.count,matrix.makeScale(w,h,1).setPosition(x,y,z))
   color.setXYZW(mesh.count++,r,g,b,kind)
 }
 return function update(g,camera,q){
   mesh.visible=false
   if(!q.level||q.memoryPressure||q.shed||g.meet?.active&&q.profile==='mp')return
   const x=camera.position.x,z=camera.position.z
   if(Math.max(Math.abs(x),Math.abs(z))>6590||camera.position.y>33)return
   mesh.count=0
   const wet=g.wetness??g.rain,night=g.lampGain
   // Match the three lamp posts along each face of a downtown block.
   if(night>.06&&Math.abs(x)<405&&Math.abs(z)<405){
     const i=Math.round(x/132),j=Math.round(z/132)
     for(let col=i-1;col<=i+1;col++)for(let row=j-1;row<=j+1;row++){
       const ox=132*col,oz=132*row
       for(let d=-1;d<=1;d+=2)for(let k=0;k<3;k++){
         const lane=d*7.38,s=d*(25+94*k/3)
         const f=night*(.016+wet*.045+.045*g.mist)
         if(Math.abs(ox-s)<396&&Math.abs(oz)<396)
           emit(camera,ox-s,4.65,oz+lane,7.4,8.9,f*.74,f*.84,f,0)
         if(Math.abs(oz-s)<396&&Math.abs(ox)<396)
           emit(camera,ox+lane,4.65,oz-s,7.4,8.9,f,f*.76,f*.51,0)
       }
     }
   }
   if(wet>.04){
     const along=Math.round((z-7.5)/33),across=Math.round((x-7.5)/33)
     const cx=Math.round(x/132)*132,cz=Math.round(z/132)*132
     for(let k=-2;k<=2;k++){
       const px=(across+k)*33+7.5,pz=(along+k)*33+7.5
       if((along+k)%2===0)emit(camera,cx+1.66,1.44+roadHeight(cx+1.66,pz),pz,3.35,2.88,.116*wet,.137*wet,.185*wet,1)
       if((across+k)%2===0)emit(camera,px,1.44+roadHeight(px,cz+1.66),cz+1.66,3.35,2.88,.13*wet,.16*wet,.19*wet,1)
     }
     for(let i=0;i<g.count;i++){
       const c=g.traffic[i]
       if(!c.alive||c.v<5||(c.x-x)**2+(c.z-z)**2>62*62)continue
       const f=Math.min(1,c.v/22)*wet
       const px=c.x-2.6*Math.sin(c.a),pz=c.z+2.6*Math.cos(c.a)
       emit(camera,px,.46+roadHeight(px,pz),pz,3.8,1.12,f*.165,f*.124,f*.15,2)
     }
   }
   mesh.visible=mesh.count>0
   if(mesh.visible){uploadPrefix(mesh.instanceMatrix,mesh.count);uploadPrefix(color,mesh.count);q.instances+=mesh.count}
 }
}

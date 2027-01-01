// The main pass stays forward shaded. This deferred light supplement reads
// linear scene radiance + depth, then resolves history at output resolution.
import * as T from 'three'
import {movingScene} from './reach-bvh.js'
const vertexShader='varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}'
const shared=`
 varying vec2 v;
 uniform sampler2D depth,source;
 uniform mat4 invVP,oldVP;
 uniform vec2 jitter,pixel;
 uniform float giLevel,mirrorLevel,rain,wet,sunlight,exposure;
 vec3 positionAt(vec2 uv,float z){
    vec4 p=invVP*vec4(uv*2.-1.,z*2.-1.,1.);
    return p.xyz/p.w;
 }
`
const rays=shared+`
 uniform sampler2D nodes;
 uniform vec3 eye,solar;
 uniform int total;
 vec4 trace(vec3 p,vec3 d){
   vec3 inv=sign(d+vec3(1.e-8))/max(abs(d),vec3(.00003));
   vec4 hit=vec4(0.,0.,0.,120.);
   int i=0;
   for(int j=0;j<96;j++){
     if(i>=total)break;
     vec4 l=texelFetch(nodes,ivec2(0,i),0),h=texelFetch(nodes,ivec2(1,i),0);
     vec3 a=(l.xyz-p)*inv,b=(h.xyz-p)*inv,lo=min(a,b),hi=max(a,b);
     float enter=max(max(lo.x,lo.y),lo.z),leave=min(min(hi.x,hi.y),hi.z);
     if(enter>min(leave,hit.a)||leave<.045){i=int(l.w);continue;}
     if(h.w>.5&&enter>.04)hit=vec4(texelFetch(nodes,ivec2(2,i),0).rgb,enter);
     i++;
   }
   hit.rgb*=1.-smoothstep(36.,120.,hit.a);
   return hit;
 }
 void main(){
   float z=texture2D(depth,v).r;
   vec3 p=positionAt(v,z),V=p-eye;
   vec3 a=dFdx(p),b=dFdy(p);
   float dist=length(V);
   gl_FragColor=vec4(0.);
   if(z>.99998||dist>72.||max(length(a),length(b))>2.)return;
   vec3 n=normalize(cross(a,b));
   if(dot(n,V)>0.)n=-n;
   vec3 o=p+n*.13;
   vec3 base=texture2D(source,v).rgb;
   float facing=clamp(dot(n,solar),0.,1.);
   float sh=0.;
   if(facing*sunlight>.05)sh=1.-step(119.,trace(o,solar).w);
   vec3 reflected=reflect(V/dist,n);
   vec3 delta=-base*sh*sunlight*facing*.21;
   float film=wet*max(0.,n.y);
   if(mirrorLevel>.5&&(film>.09||abs(n.y)<.36)&&(mirrorLevel>1.5||dist<32.)){
     vec4 mirror=trace(o,reflected);
     float fresnel=pow(clamp(1.+dot(V/dist,n),0.,1.),4.);
     delta+=mirror.rgb*(.012+.19*film)*(.25+fresnel);
   }
   // A single diffuse gather in a fixed sky-facing lobe. The hit is a
   // proxy tint and falloff, not a recursive path-traced light solution.
   if(giLevel>.5&&(giLevel>1.5||dist<32.)){vec4 indirect=trace(o,normalize(n+vec3(.53,.42,-.31)));
   delta+=indirect.rgb*(base+.075)*(.095+.06*sunlight)*exp(-indirect.w*.031);}
   gl_FragColor=vec4(delta*(1.-smoothstep(33.,72.,dist)),dist);
 }`
const accumulate=shared+`
 uniform sampler2D lastFrame,motion,light;
 uniform float historyWeight,previousExposure,useRays;
 uniform vec3 eye;
 void main(){
   vec2 uv=v-jitter;
   vec3 base=texture2D(source,uv).rgb;
   float z=texture2D(depth,uv).r;
   vec3 world=positionAt(uv,z);
   vec4 old=oldVP*vec4(world,1.);
   vec2 coord=old.xy/max(.01,old.w)*.5+.5;
   vec4 obj=texture2D(motion,uv);
   float expected=old.w;
   if(obj.w>.5){coord=uv+obj.xy;expected=obj.z;}
   vec4 hist=texture2D(lastFrame,coord);
   vec2 dx=vec2(pixel.x,0.),dy=vec2(0.,pixel.y);
   vec3 a=texture2D(source,uv-dx).rgb,b=texture2D(source,uv+dx).rgb;
   vec3 c=texture2D(source,uv-dy).rgb,d=texture2D(source,uv+dy).rgb;
   vec3 lo=min(base,min(min(a,b),min(c,d))),hi=max(base,max(max(a,b),max(c,d)));
   float gradient=length(hi-lo);
   float trust=historyWeight;
   if(expected<=0.||z>.99998||any(greaterThan(abs(coord-.5),vec2(.499)))||
     abs(hist.a-expected)>.075+.011*expected)trust=0.;
   float reactive=max(obj.w*.88,max(smoothstep(.25,1.18,gradient),.67*rain));
   reactive=max(reactive,.84*smoothstep(.16,.78,length(base-hist.rgb/previousExposure)));
   float velocity=length((coord-v)/pixel);
   trust*=(1.-reactive)*(1.-.92*smoothstep(2.,34.,velocity));
   vec3 extra=vec3(0.);
   if(useRays>.5){
     vec4 lit=texture2D(light,uv);
     extra=lit.rgb*(1.-smoothstep(.3,1.35,abs(lit.w-length(world-eye))));
   }
   vec3 h=clamp(hist.rgb/max(.01,previousExposure),lo,hi);
   vec3 result=(mix(base,h,trust)+extra)*exposure;
   // Alpha stores view depth in metres, never display alpha or raw z.
   vec4 projected=invVP*vec4(uv*2.-1.,z*2.-1.,1.);
   gl_FragColor=vec4(max(result,vec3(0.)),1./projected.w);
 }`
export function halton(n,b){let v=0;for(let f=1/b;n>0;n=Math.floor(n/b),f/=b)v+=(n%b)*f;return v}
export function temporalResolve(renderer,target,post){
 const hdr=renderer.extensions.has('EXT_color_buffer_float')
 if(!hdr)return {begin(g){g.resolveMode='Spatial'}, finish(){},reset(){},dispose(){}}
 target.texture.colorSpace=T.LinearSRGBColorSpace;target.texture.type=T.HalfFloatType
 function buffer(nearest=false){
   return new T.WebGLRenderTarget(2,2,{depthBuffer:false,type:T.HalfFloatType,
    minFilter:nearest?T.NearestFilter:T.LinearFilter,magFilter:nearest?T.NearestFilter:T.LinearFilter})
 }
 let read=buffer(),write=buffer(),frame=0,on=false,valid=false,full=false,signature='',lastExposure=1
 const mask=buffer(true),light=buffer(),actors=movingScene(target.depthTexture)
 const oldCamera=new T.Vector3(),oldRotation=new T.Quaternion(),vp=new T.Matrix4()
 const cam=new T.Camera(),quad=new T.PlaneGeometry(2,2),clear=new T.Color()
 const u={...actors.uniforms,giLevel:{value:2},mirrorLevel:{value:2},source:{value:target.texture},jitter:{value:new T.Vector2()},pixel:{value:new T.Vector2()},
   eye:{value:new T.Vector3()},solar:{value:new T.Vector3()},nodes:{value:actors.tex},total:{value:0},
   rain:{value:0},wet:{value:0},sunlight:{value:0},lastFrame:{value:null},motion:{value:mask.texture},
   light:{value:light.texture},useRays:{value:0},historyWeight:{value:0},exposure:{value:1},previousExposure:{value:1}}
 function pass(fragmentShader){
   const scene=new T.Scene(),material=new T.ShaderMaterial({uniforms:u,vertexShader,fragmentShader,depthTest:false,depthWrite:false})
   const mesh=new T.Mesh(quad,material);mesh.frustumCulled=false;scene.add(mesh)
   return {scene,material}
 }
 const bounce=pass(rays),resolve=pass(accumulate)
 function reset(){
   post.frame.value=target.texture;valid=on=false

 }
 function begin(g,camera,q,w,h,cut,dt,mode){
   const high=q.profile==='showcase'
   const opt=q.options||{}
   u.giLevel.value=opt.rayGI??2;u.mirrorLevel.value=opt.rayMirror??2
   on=(opt.aa==='auto'||!opt.aa||opt.aa==='taa')&&q.level>0&&!q.shed&&!q.memoryPressure&&!q.phone&&(high||q.profile==='balanced'&&!q.limited)&&
     !g.photo&&!g.director?.active&&!g.garage&&!g.wheelTrip&&q.stress<2
   g.resolveMode='Spatial'
   if(!on){
     reset()
     if(q.memoryPressure&&read.width>2)for(const t of [read,write,mask,light])t.setSize(2,2)
     return
   }
   full=(u.giLevel.value+u.mirrorLevel.value>0)&&high&&q.level===2&&!q.hold&&g.x>6950&&g.x<20700
   g.resolveMode=full?'Temporal + BVH':'Temporal'
   const id=[w,h,target.width,target.height,g.driver,g.vehicle.id,mode,g.walking,g.character.pov,full,Math.round(camera.fov)].join('/')
   if(cut||dt>.083||signature!==id||camera.position.distanceToSquared(oldCamera)>36||
      Math.abs(camera.quaternion.dot(oldRotation))<.976||g.landingPulse>.16||g.hit>.2)valid=false
   signature=id
   read.setSize(w,h);write.setSize(w,h);mask.setSize(w,h)
   if(full)light.setSize(Math.max(2,target.width>>2),Math.max(2,target.height>>2))
   u.lastFrame.value=read.texture;u.historyWeight.value=valid?.69:0
   u.pixel.value.set(1/target.width,1/target.height)
   u.resolution.value.set(w,h)
   u.eye.value.copy(camera.position);u.solar.value.copy(g.solar)
   u.rain.value=g.rain;u.wet.value=g.wetness;u.sunlight.value=g.day*(1-.89*g.cloud)
   u.previousExposure.value=lastExposure
   const ev=1.085-.145*g.day-.09*g.lightning
   u.exposure.value=lastExposure=valid?lastExposure+(ev-lastExposure)*(1-Math.exp(-dt*2.8)):ev
   vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
   if(!valid)u.oldVP.value.copy(vp)
   const n=1+frame++%8
   u.jitter.value.set(valid?(halton(n,2)-.5)/target.width:0,valid?(halton(n,3)-.5)/target.height:0)
   camera.projectionMatrix.elements[8]+=u.jitter.value.x*2;camera.projectionMatrix.elements[9]+=u.jitter.value.y*2
   camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
   u.invVP.value.multiplyMatrices(camera.matrixWorld,camera.projectionMatrixInverse)
   oldCamera.copy(camera.position);oldRotation.copy(camera.quaternion)
 }
 function finish(g,camera,rig){
   if(!on)return
   u.total.value=actors.update(g,rig,full);u.useRays.value=+full
   renderer.getClearColor(clear)
   const alpha=renderer.getClearAlpha(),auto=renderer.autoClear
   renderer.autoClear=false;renderer.setClearColor(0,0)
   renderer.setRenderTarget(mask);renderer.clear();renderer.render(actors.scene,camera)
   renderer.setClearColor(clear,alpha)
   if(full){renderer.setRenderTarget(light);renderer.render(bounce.scene,cam)}
   // Initialize both halves before sampling history, even on resize.
   if(!valid){renderer.setRenderTarget(read);renderer.clear()}
   renderer.setRenderTarget(write);renderer.render(resolve.scene,cam)
   renderer.setRenderTarget(null);renderer.autoClear=auto
   post.frame.value=write.texture;post.px.value.set(1/write.width,1/write.height)
   const swap=read;read=write;write=swap
   camera.updateProjectionMatrix()
   u.oldVP.value.copy(vp);valid=true
 }
 return {begin,finish,reset,dispose(){for(const t of [read,write,mask,light,quad,bounce.material,resolve.material,actors])t.dispose()}}
}

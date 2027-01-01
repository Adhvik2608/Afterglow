import {bridgeLayout} from './bridge-solids.js'
import * as T from 'three'
import {bankX,bridgeMid,riverJunctions,riverRoads,riverSample} from './river-plan.js'
const {abs,min,max,ceil}=Math
const steel=0x91aabd,web=0x3b5067,concrete=0x748599,ivory=0xe4e8e6
const lights=[0x3de3e9,0xffb458,0x71adee,0xf78173,0x9d8aff]
const vertexShader=`
 attribute vec4 coat;
 attribute float taper;
 varying vec4 tint;
 varying vec3 N,P,local;
 void main(){
   vec3 p=position;
   p.xz*=mix(1.,taper,p.y+.5);
   P=(instanceMatrix*vec4(p,1.)).xyz;
   N=normalize(mat3(instanceMatrix)*normal);
   local=position;
   tint=coat;
   gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
 }`
const fragmentShader=`
 varying vec4 tint;
 varying vec3 N,P,local;
 uniform vec3 fogTint,weather,skySun;uniform vec4 skyAir;
 uniform float reach,tick;
 void main(){
   vec3 eye=cameraPosition-P;
   float d=length(eye)/reach;
   vec3 V=normalize(eye);
   float day=weather.x,sunset=weather.y,rain=weather.z;
   vec3 L=skySun;
   vec3 key=mix(vec3(1.,.95,.88),vec3(1.,.51,.27),sunset);
   float incidence=max(0.,dot(L,N));
   float gloss=pow(max(0.,dot(normalize(L+V),N)),32.);
   vec3 sky=vec3(.35,.56,.85)*(.32+.19*N.y);
   vec3 finish=tint.rgb*(sky*(.56+.94*day)+key*(.21+.9*day+.72*sunset)*incidence*(1.-.57*skyAir.x));
   finish+=key*gloss*(.21+.42*day)+(.08+.09*rain)*sky*pow(1.-abs(dot(N,V)),3.);
   // A narrow chamfer catches the sky at each rolled steel edge.
   vec3 rim=abs(local);
   float edge=max(min(rim.x,rim.z),max(min(rim.x,rim.y),min(rim.y,rim.z)));
   finish+=tint.rgb*smoothstep(.451,.501,edge)*.17;
   float power=tint.a*(.14+.86*skyAir.w);
   // Staggered travelling accents in the cable lighting, measured in metres.
   float wave=fract((P.x+.18*P.z+P.y*.57)*.012-tick*.29);
   float pulse=1.-smoothstep(.014,.114,abs(wave-.5));
   vec3 col=finish+power*(tint.rgb+.015);
   col+=skyAir.w*pulse*min(1.,power)*(.24+.76*tint.rgb);
   float haze=max(smoothstep(.76,1.,d),1.-exp(-d*d*(1.26+rain*.91)-dot(eye,eye)*.000124*pow(skyAir.y,6.)));
   gl_FragColor=vec4(mix(col,fogTint,haze),1.);
   #include <colorspace_fragment>
 }`
const glowVertex=`
 attribute vec3 glow;
 varying vec3 tint;
 varying vec2 disc;
 uniform float reach;
 uniform vec3 weather;uniform vec4 skyAir;
 void main(){
   vec4 mv=viewMatrix*instanceMatrix[3];
   float f=smoothstep(.0,.85,length(mv.xyz)/reach);
   disc=uv*2.-1.;
   tint=glow*(1.-f)*skyAir.w*exp(-dot(mv.xyz,mv.xyz)*.000124*pow(skyAir.y,6.));
   mv.xy+=position.xy*instanceMatrix[0].x;
   mv.z+=.32;
   gl_Position=projectionMatrix*mv;
 }`
const glowFragment=`
 varying vec3 tint;
 varying vec2 disc;
 void main(){
   float r=dot(disc,disc);
   float halo=max(0.,1.-r);
   gl_FragColor=vec4(tint,.49*halo*halo/(1.+15.*r));
   #include <colorspace_fragment>
 }`

// Each bridge is assembled once. A tapered square section covers slender
// stays, massive pier legs and the folded steel arch ribs in the same draw.
function span(road,far=false){
 const {edge,west,east,length,start,end,id,prism,arch,suspend,feet}=bridgeLayout(road)
 const accent=prism?0x38dbff:id===14?0xff9c38:id===5?0xff874e:lights[id%lights.length]
 const second=prism?0xff6f9c:id===14?0xffda85:id===5?0xffc684:lights[(id+2)%lights.length]
 const matrices=[],colors=[],tapers=[],lamps=[],halos=[]
 const u=new T.Vector3(),v=new T.Vector3(),w=new T.Vector3(),color=new T.Color()
 const matrix=new T.Matrix4()
 function at(s,r=0,h=0){
   const p=riverSample(road,s,r)
   p.y+=h
   return p
 }
 function beam(a,b,width,depth,tint,light=0,taper=1){
   u.set(b.x-a.x,b.y-a.y,b.z-a.z)
   const len=u.length()
   if(len<.001)return
   u.multiplyScalar(1/len)
   if(abs(u.y)>.9999)v.set(1,0,0)
   else v.set(u.z,0,-u.x).normalize()
   w.crossVectors(v,u).normalize()
   v.crossVectors(u,w).normalize()
   matrix.makeBasis(v.multiplyScalar(width),u.multiplyScalar(len+.015),w.multiplyScalar(depth))
   matrix.setPosition((a.x+b.x)*.5,(a.y+b.y)*.5,(a.z+b.z)*.5)
   matrix.toArray(matrices,matrices.length)
   color.setHex(tint);colors.push(color.r,color.g,color.b,light)
   tapers.push(taper)
 }
 function flare(p,size,tint){
   matrix.makeScale(size,size,size).setPosition(p.x,p.y,p.z)
   matrix.toArray(lamps,lamps.length)
   color.setHex(tint);halos.push(color.r,color.g,color.b)
 }
 function cross(s,r,h,d,e,col,light=0){
   beam(at(s,-r,h),at(s,r,h),d,e,col,light)
 }
 function pier(s){
   const y=riverSample(road,s).y
   cross(s,edge+.92,-1.71,4.3,1.43,concrete)
   cross(s,edge+.06,-.96,4.55,.22,web)
   for(const sign of [-1,1]){
     const r=sign*(edge-2.1)
     beam(at(s,r,-y-2.4),at(s,r,-1.48),4.9,4.4,concrete,0,.73)
     beam(at(s,r,-y-.93),at(s,r,-y+.62),6.6,6.6,web,0,.91)
     beam(at(s,r,-y+.59),at(s,r,-y+.81),6.07,6.07,accent,1.3)
     beam(at(s,r,-6.9),at(s,sign*2,-1.96),1.66,2.35,steel)
   }
 }
 // Continue the rail along the real curved sidewalk. Keep both boulevard
 // junctions open and leave the traffic lane unoccupied by the cable feet.
 const n=ceil((end-start)/(far?17:6.2))
 for(let k=0;k<n;k++){
   const s=start+(end-start)*k/n,t=start+(end-start)*(k+1)/n
   beam(at(s,0,-.53),at(t,0,-.53),2*edge-.52,.77,web)
   if(k%3===0)cross(s,edge,-1.06,.5,.92,web)
   for(const sign of [-1,1]){
     const r=sign*edge,tint=sign===1?accent:second
     if(far){
       beam(at(s,r,-.27),at(t,r,-.27),.73,1.3,steel)
       beam(at(s,r,.96),at(t,r,.96),.21,.24,tint,1.88)
       if(k%2===0)flare(at(s,r,1),4,tint)
       continue
     }
     beam(at(s,r,.11),at(t,r,.11),.35,.31,steel)
     beam(at(s,r-.34*sign,-.82),at(t,r-.34*sign,-.82),.74,1.32,web)
     beam(at(s,r,-1.5),at(t,r,-1.5),.52,.18,tint,1.63)
     beam(at(s,r,.1),at(s,r,1.1),.147,.147,steel)
     beam(at(s,r,.58),at(t,r,.58),.085,.09,steel)
     beam(at(s,r,.96),at(t,r,.96),.153,.137,tint,1.84)
     if(k%4===1){
       const tip=at(s,r,1.38)
       beam(at(s,r,1.04),tip,.23,.23,ivory,2.2)
       flare(tip,4,tint)
     }
   }
 }
 if(arch){
   // Twin bowstrings follow the bend. The inner ribs lean together above
   // clearance and each transverse frame has a pair of diagonal knee braces.
   const [a,b]=feet,rise=length*(id===5?.242:.177),count=far?16:32
   pier(a);pier(b)
   for(const s of [a,b])for(const side of [-1,1]){
     const r=side*(edge+1.47)
     beam(at(s,r,-1.66),at(s,r,.89),3.13,3.14,steel,.04,.78)
     beam(at(s,r,.78),at(s,r,1.24),2.64,2.64,accent,1.38)
   }
   function rib(k,side,h=0){
     const t=k/count,f=4*t*(1-t)
     return at(a+t*(b-a),side*(edge+1.47-5.2*f),.46+rise*f+h)
   }
   for(let i=0;i<=count;i++){
     const s=a+i/count*(b-a)
     for(const side of [-1,1]){
       if(i<count){
         beam(rib(i,side),rib(i+1,side),1.11,1.42,ivory)
         beam(rib(i,side,1.06),rib(i+1,side,1.06),.57,.52,accent,1.62)
         beam(rib(i,side,-1.19),rib(i+1,side,-1.19),.29,.35,web)
       }
       if(i>0&&i<count){
         beam(rib(i,side),rib(i,side,-1.21),.26,.24,steel)
         const base=at(s,side*edge,.16)
         beam(base,rib(i,side,-1.16),.132,.132,i%4===0?second:steel,i%4===0?1.55:.3)
         if(i%4===0)flare(rib(i,side,1.08),5,accent)
       }
     }
     if(i%4===0&&i>=4&&i<=count-4){
       beam(rib(i,-1),rib(i,1),.89,.95,steel)
       beam(rib(i,-1,-.55),rib(i,1,-.55),.21,.18,accent,1.85)
       if(i<count-4)for(const side of [-1,1])beam(rib(i,side),rib(i+4,-side),.21,.21,web)
     }
   }
 }else{
   const [a,b]=feet,mid=(a+b)*.5
   const rise=prism?67:min(65,max(34,length*(suspend?.192:.218)))
   for(const base of [a,b]){
     const dir=base===a?-1:1,tint=base===a?accent:second
     const top=base+(suspend?0:dir*(prism?11:6.5))
     const spread=suspend?edge+1.22:prism?2.8:4.4
     pier(base)
     for(const side of [-1,1]){
       const r=side*(edge+1.24),tip=side*spread
       const shoe=at(base,r,-2.15),knee=at(base,r,rise*.27)
       const summit=at(top,tip,rise)
       beam(shoe,knee,3.25,3.61,steel,0,.84)
       beam(knee,summit,3.18,3.02,ivory,0,.61)
       for(const face of [-1,1]){
         const outside=at(base+1.51*face,r,rise*.27)
         beam(at(base+1.71*face,r,.11),outside,.4,.48,tint,1.6)
         beam(outside,at(top+1.01*face,tip,rise),.56,.54,tint,1.8,.75)
       }
       beam(at(top,tip,rise-.4),at(top,tip,rise+1.5),2.34,2.38,tint,1.43)
       const light=at(top,tip,rise+2.22)
       beam(at(top,tip,rise+1.4),light,.49,.49,0xff625b,2.1)
       flare(light,9,0xff664a)
       flare(knee,8,tint)
       if(!suspend){
         for(const anchor of [base===a?start:end,mid]){
           const count=far?5:prism?11:8
           for(let i=1;i<=count;i++){
             const t=i/count,s=base+(anchor-base)*t
             const f=.37+.56*t
             const cable=at(base+(top-base)*f,r+(tip-r)*f,rise*(.27+.73*f))
             const shoe=at(s,side*edge,1.7)
             beam(at(s,side*edge,-.8),shoe,.46,.54,steel,0,.83)
             beam(shoe,cable,.164,.164,i%3===1?tint:ivory,i%3===1?1.68:.34)
             beam(shoe,at(s,side*edge,2),.36,.38,tint,1.82)
             if(i%2===0)flare(shoe,3.9,tint)
           }
         }
       }
     }
     cross(top,spread,rise-.7,1.74,1.86,ivory)
     cross(top,spread,rise-1.72,.33,.28,tint,1.9)
     if(suspend){
       for(const h of [.35,.67]){
         cross(base,spread,h*rise,1.48,1.65,steel)
         cross(base,spread,h*rise-.91,.32,.24,tint,1.65)
       }
     }else{
       cross(base+(top-base)*.42,spread*.42+(edge+1.24)*.58,rise*.577,1.36,1.51,steel)
       cross(base+(top-base)*.42,spread*.42+(edge+1.24)*.58,rise*.577-.86,.26,.22,tint,2.05)
     }
   }
   if(suspend){
     for(const side of [-1,1]){
       const r=side*(edge+1.22)
       for(const [lo,hi,mode] of [[start,a,-1],[a,b,0],[b,end,1]]){
         const count=ceil((hi-lo)/(far?15:6.65))
         let prev
         for(let j=0;j<=count;j++){
           const t=j/count,s=lo+t*(hi-lo)
           const curve=mode===0?.135+.865*(2*t-1)**2:mode===1?(1-t)**1.45:t**1.45
           const p=at(s,r,1.52+(rise-2.86)*curve)
           if(prev)beam(prev,p,.49,.5,accent,1.28)
           if(j&&j<count){
             beam(at(s,side*edge,.24),p,.126,.126,ivory,.52)
             if(j%4===0)flare(p,5,second)
           }
           prev=p
         }
       }
     }
   }
 }
 return {matrices:new Float32Array(matrices),colors:new Float32Array(colors),tapers:new Float32Array(tapers),
   lamps:new Float32Array(lamps),halos:new Float32Array(halos)}
}

// Two draw calls cover up to three nearby spans. Only a change of visible
// bridges uploads matrices. Weather and distance are shader uniforms.
export function riverBridgeScene(scene){
 const uniforms={tick:{value:0},skyAir:scene.userData.street?.air??{value:new T.Vector4()},skySun:scene.userData.street?.sun??{value:new T.Vector3(-1,.23,-.4).normalize()},fogTint:{value:scene.fog?.color||new T.Color(0x314768)},weather:{value:new T.Vector3()},reach:{value:980}}
 const geom=new T.BoxGeometry(),quad=new T.PlaneGeometry()
 const maxBeams=4800,maxGlows=480
 const beams=new T.InstancedMesh(geom,new T.ShaderMaterial({vertexShader,fragmentShader,uniforms}),maxBeams)
 const glow=new T.InstancedMesh(quad,new T.ShaderMaterial({vertexShader:glowVertex,fragmentShader:glowFragment,uniforms,
   transparent:true,depthWrite:false,blending:T.AdditiveBlending}),maxGlows)
 const coat=new T.InstancedBufferAttribute(new Float32Array(maxBeams*4),4)
 const taper=new T.InstancedBufferAttribute(new Float32Array(maxBeams),1)
 const halos=new T.InstancedBufferAttribute(new Float32Array(maxGlows*3),3)
 geom.setAttribute('coat',coat);geom.setAttribute('taper',taper);quad.setAttribute('glow',halos)
 beams.name='Aurora · bridge structures';glow.name='Aurora · bridge lanterns'
 for(const item of [beams,glow]){item.count=0;item.visible=false;item.frustumCulled=false;scene.add(item)}
 const crossings=riverRoads().filter(road=>road.bridge).map(road=>{
   const p=riverSample(road,bridgeMid(road))
   return {road,data:null,silhouette:null,x:p.x,z:p.z,sphere:new T.Sphere(new T.Vector3(p.x,p.y+20,p.z),288)}
 })
 const frustum=new T.Frustum(),matrix=new T.Matrix4()
 let old=0
 function upload(attribute,count){
   attribute.clearUpdateRanges();attribute.addUpdateRange(0,count*attribute.itemSize)
   attribute.needsUpdate=true
 }
 return function update(g,camera,q){
   const p=camera.position
   beams.visible=glow.visible=false
   if(p.x<6540||p.x>9820||abs(p.z)>7300)return
   const level=q.shed||q.memoryPressure?0:q.level
   const reach=uniforms.reach.value=min(camera.far-3,level===0?725:level===1?920:1060)
   uniforms.tick.value=g.shared?.time??g.time??0
   uniforms.weather.value.set(g.day,g.sunset,g.wetness??g.rain)
   if(!scene.userData.street)uniforms.skyAir.value.set(g.cloud||0,g.mist||0,g.rain,g.lampGain??(1-g.day))
   frustum.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
   // Keep every visible span. Only the nearest crossing needs individual
   // rail posts and full cable density. Cache both mesh resolutions.
   let mask=0,nearest=-1,distance=363**2
   for(let i=0;i<crossings.length;i++){
     const b=crossings[i],d=(b.x-p.x)**2+(b.z-p.z)**2
     if(d<(reach+254)**2&&frustum.intersectsSphere(b.sphere)){
       mask|=1<<i
       if(d<distance){distance=d;nearest=i}
     }
   }
   if(!mask)return
   const key=mask|((nearest+1)<<15)
   if(old!==key){
     old=key
     beams.count=glow.count=0
     for(let i=0;i<crossings.length;i++)if(mask&(1<<i)){
       const b=crossings[i],data=i===nearest?(b.data??=span(b.road)):(b.silhouette??=span(b.road,true))
       const n=data.tapers.length,l=data.halos.length/3
       if(beams.count+n>maxBeams||glow.count+l>maxGlows)continue
       beams.instanceMatrix.array.set(data.matrices,beams.count*16)
       coat.array.set(data.colors,beams.count*4);taper.array.set(data.tapers,beams.count)
       glow.instanceMatrix.array.set(data.lamps,glow.count*16);halos.array.set(data.halos,glow.count*3)
       beams.count+=n;glow.count+=l
     }
     upload(beams.instanceMatrix,beams.count);upload(coat,beams.count);upload(taper,beams.count)
     upload(glow.instanceMatrix,glow.count);upload(halos,glow.count)
   }
   beams.visible=beams.count>0;glow.visible=glow.count>0&&uniforms.skyAir.value.w>.05
   q.instances+=beams.count+(glow.visible?glow.count:0)
 }
}

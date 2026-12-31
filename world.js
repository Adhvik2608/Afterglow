import {packed,variants,lightPicker,lightBudget,flareBudget,dropBudget} from './gpu-packing.js'
import {marina,horizon} from './marina.js'
import {makeVenue} from './venues.js'
import {createSurfaces,surfaceUniforms} from './surfacing.js'
import {buildHarbor} from './harbor.js'
import * as T from 'three'
import {V,pt,L,yaw,mix,clamp,seeded,wrap,active,pointTo,pitch,roll} from './circuit.js'
const PI=Math.PI
let rnd=seeded(4861)
export function tex(w,h,draw,srgb=true){
 const c=document.createElement('canvas');c.width=w;c.height=h
 draw(c.getContext('2d'),w,h)
 const t=new T.CanvasTexture(c)
 if(srgb)t.colorSpace=T.SRGBColorSpace
 t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=2
 return t
}
function gradient(c,x,y,w,h,colors){
 let g=c.createLinearGradient(0,y,0,y+h)
 colors.forEach((k,i)=>g.addColorStop(i/(colors.length-1),k))
 c.fillStyle=g;c.fillRect(x,y,w,h)
}
export function radial(color='#fff',power=1){
 return tex(128,128,(c)=>{
  let g=c.createRadialGradient(64,64,0,64,64,64)
  for(let i=0;i<12;i++)g.addColorStop(i/11,color+Math.round(255*Math.pow(1-i/11,power)).toString(16).padStart(2,'0'))
  c.fillStyle=g;c.fillRect(0,0,128,128)
 })
}
function grain(){
 return tex(512,512,(c,w,h)=>{
  let m=c.getImageData(0,0,w,h),d=m.data
  for(let j=0;j<w*h;j++){
   d[4*j]=rnd()*255;d[j*4+1]=rnd()*255;d[j*4+2]=rnd()*255;d[j*4+3]=255
  }
  c.putImageData(m,0,0)
 },false)
}
function clouds(w,h){
 const c=document.createElement('canvas'); c.width=w;c.height=h
 const a=c.getContext('2d');a.fillStyle='#000';a.fillRect(0,0,w,h)
 const ns=document.createElement('canvas'),b=ns.getContext('2d')
 a.globalCompositeOperation='lighter'
 for(let i=0;i<6;i++){
  ns.width=8<<i;ns.height=4<<i
  let im=b.createImageData(ns.width,ns.height)
  for(let j=0;j<im.data.length;j+=4){
   let l=rnd()*255;im.data[j]=im.data[j+1]=im.data[j+2]=l;im.data[j+3]=255
  }
  b.putImageData(im,0,0);a.globalAlpha=.34*Math.pow(.68,i);a.drawImage(ns,0,0,w,h)
 }
 return c
}
function skyTexture(night,sunset){
 let t=tex(night?1536:1024,night?768:512,(c,w,h)=>{
 gradient(c,0,0,w,h*.53,night?['#01040c','#040c22','#10152f','#0d2242','#4d6891']:sunset?['#232447','#674869','#d76d62','#ffae65','#ffe39a']:['#2673b4','#3a8dd1','#70bae3','#a9dbff','#dfecff'])
 c.globalAlpha=night?.83:.38;c.globalCompositeOperation=night?'overlay':'soft-light';c.drawImage(clouds(w,h/2),0,0,w,h*.53);c.globalAlpha=1;c.globalCompositeOperation='source-over'
 if(night)horizon(c,w,h,active.id==='vesper')
 if(sunset){
  const x=w*.72,y=h*.453
  const halo=c.createRadialGradient(x,y,3,x,y,127)
  halo.addColorStop(0,'#fffbd5');halo.addColorStop(.18,'#ffef9cbb');halo.addColorStop(.72,'#ff91392c');halo.addColorStop(1,'#ff5d1300')
  c.fillStyle=halo;c.fillRect(x-127,y-127,254,254)
  c.fillStyle='#fff5b1';c.beginPath();c.arc(x,y,14,0,PI*2);c.fill()
  c.globalAlpha=.25;c.drawImage(clouds(w,h/4),0,h*.335,w,h*.2);c.globalAlpha=1
 }
 c.fillStyle=night?'#213954':'#ffa673';c.fillRect(0,h*.53,w,h*.5)
 })
 t.wrapT=T.ClampToEdgeWrapping
 return t
}
class Batch{
 constructor(){this.v=[];this.col=[];this.uv=[];this.indices=[]}
 quad(a,b,c,d,color=0xffffff,u=0,u1=1,v=0,v1=1){
  let n=this.v.length/3,r=new T.Color(color)
  for(let p of [a,b,c,d]){this.v.push(p.x,p.y,p.z);this.col.push(r.r,r.g,r.b)}
  this.uv.push(u,v,u1,v,u1,v1,u,v1)
  this.indices.push(n,n+1,n+2,n+2,n+3,n)
 }
 mesh(mat={}){
  let g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(this.v,3))
  if(!mat.isShaderMaterial)g.setAttribute('color',packed('color',this.col,3))
  if(mat.isShaderMaterial||mat.map)g.setAttribute('uv',mat.isShaderMaterial?new T.Float32BufferAttribute(this.uv,2):packed('uv',this.uv,2))
  g.setIndex(this.indices)
  const obj=new T.Mesh(g,mat.isMaterial?mat:new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true,...mat}))
  if(mat.isShaderMaterial)obj.renderOrder=2
  return obj
 }
}
function banner(type){
 return tex(2048,160,(c,w,h)=>{
  let orange=type===1
  c.fillStyle=orange?'#fa4607':type===2?'#081424':'#081421';c.fillRect(0,0,w,h)
  c.fillStyle=orange?'#1d1a1e':'#ffffff'
  for(let j=0;j<2;j++){
   c.save();c.translate(1024*j+512,0);c.transform(1,0,-.24,1,22,0)
   c.textAlign='center';c.font='900 108px "Archivo Black",Arial,sans-serif'
   let label=type===0?'AFTERGLOW':'VESPER',tw=c.measureText(label).width
   c.fillText(label,55,119)
   c.fillStyle=orange?'#151623':'#ff5214'
   for(let i=0;i<3;i++)c.fillRect(-tw/2-79+i*34,40,25,79)
   c.restore()
  }
  c.fillStyle=orange?'#ff9160':'#4f677a';c.fillRect(0,0,w,5);c.fillRect(0,155,w,5)
 })
}
function windowMap(){
 return tex(512,1024,(c,w,h)=>{
  gradient(c,0,0,w,h,['#122447','#050d1b','#101937','#081123'])
  for(let j=0;j<64;j++){if(rnd()<.65){c.fillStyle='rgba(77,166,211,.16)';c.fillRect(0,j*16+1,w,10)}}
  for(let j=0;j<64;j++)for(let i=0;i<20;i++){
    c.fillStyle=rnd()>.39?'#142437':(rnd()>.25?['#cddfe7','#899ebe','#45678c','#49768d','#6887b5','#ffffee'][rnd()*6|0]:['#c79862','#ffca86','#f9e6c5'][rnd()*3|0])
    const x=i*25.6+2,y=j*16+2
    c.fillRect(x,y,22,9)
    c.fillStyle='rgba(4,7,14,.62)';c.fillRect(x+10,y,1.5,10)
    if(rnd()<.55)c.fillRect(x,y+3+rnd()*3,22,4)
    if(i%4===0){c.fillStyle='rgba(64,109,137,.52)';c.fillRect(x-1,y-1,1.8,16)}
  }
  for(let i=0;i<20;i++){c.fillStyle='#030a11';c.fillRect(i*25.6,0,1.4,h)}
 })
}
function roadMaterial(mirror,urban,surfaces){
 const uniforms={...surfaces.uniforms,planeNormal:{value:V(0,1,0)},planePoint:{value:V()},rainBias:{value:1},mirror:{value:mirror.texture},quality:{value:1},city:{value:urban?1:0},rough:{value:grain()},cloud:{value:new T.CanvasTexture(clouds(512,512))},proj:{value:new T.Matrix4()},stage:{value:1},lengthS:{value:L},fogTint:{value:new T.Color()},timer:{value:0}}
 uniforms.cloud.value.wrapS=uniforms.cloud.value.wrapT=T.RepeatWrapping
 return new T.ShaderMaterial({side:T.FrontSide,uniforms,defines:{...variants.road,VESPER_CITY:+urban},
 vertexShader:`
 varying vec2 uv0;
 varying vec4 mirrorUv;
 varying vec3 world;
 uniform mat4 proj;
 void main(){
  uv0=uv;world=position;mirrorUv=proj*vec4(position,1.0);gl_Position=projectionMatrix*viewMatrix*vec4(position,1.0);
 }`,
 fragmentShader:`
 varying vec2 uv0;
 varying vec4 mirrorUv;
 varying vec3 world;
 ${surfaceUniforms}
 uniform sampler2D mirror,rough,cloud,streaks;
 uniform vec3 planeNormal,planePoint;
 uniform vec3 fogTint;
 uniform float stage,lengthS,timer,city,quality,rainBias;
 float band(float x,float a,float b){float f=min(fwidth(x)*.5,.12);return smoothstep(a-f,a+f,x)-smoothstep(b-f,b+f,x);}
 void main(){
  float dist=length(cameraPosition-world);
  vec2 p=uv0;
  float lane=abs(p.x),s=p.y;
  vec3 n=texture2D(rough,p*.08).rgb-.5;
  // Per-pass uniform control makes the constrained wet fallback skip six
  // samplers without introducing divergent texture derivatives.
  bool lean=stage<=5.&&quality<.5;
  vec3 fine=lean?n.zxy*.72:texture2D(rough,p*.253).rgb-.5;
  float mott=texture2D(cloud,p*vec2(.15,.066)).r;
  float cracks=lean?.5+.36*n.z:texture2D(cloud,p*vec2(.87,.4)).r;
  // Pools of light coincide with the 48 pairs of stadium poles.
  #if VESPER_FLOODLIGHTS
   float span=VESPER_CITY==1?s*.249:(s-24.)*301.59289/lengthS;
   float light=.5+.5*cos(span);
  #else
   float light=.5;
  #endif
  float night=step(stage,8.0);

  float b=mix(.21,.023,night);
  if(stage==9.0)b=.13;
  vec3 asphalt=vec3(.78,.89,1.0)*b;
  if(stage==9.0)asphalt=vec3(.23,.129,.092);
  float racing=lane-2.16+.64*sin(s*.039)+.22*sin(s*.17);
  float wear=1.-smoothstep(.085,.35,abs(abs(racing)-.84)+.105*cracks);
  float rut=lean?.5:texture2D(rough,vec2(p.x*.026,p.y*.0003)).r;
  float texel=0.92+1.0*n.r+.62*fine.g+(mott-.5)*1.55+.65*(cracks-.5)+.38*(rut-.5);
  float texOn=step(stage,14.);
  vec3 col=asphalt*mix(1.,max(.18,texel-.24*wear),texOn);
  col*=1.+night*light*.91;
  // UVs stay in track space so material direction follows banked corners.
  vec2 tileUV=p*vec2(.20,.16);
  vec2 tc=.005+fract(tileUV)*.49;
  vec2 dx=dFdx(tileUV)*.49,dy=dFdy(tileUV)*.49;
  vec3 orm=vec3(1.,.65,0.);
  vec4 relief=vec4(.5,.5,1.,0.);
  if(lean){
    relief.xy+=n.rg*.29;orm.g+=n.b*.17;
    col*=.89+.25*n.r;
  }else if(texOn>.5){
    vec3 albedo=textureGrad(albedoAtlas,tc,dx,dy).rgb;
    orm=textureGrad(ormAtlas,tc,dx,dy).rgb;
    relief=textureGrad(normalAtlas,tc,dx,dy);
    col*=mix(vec3(1.),albedo*orm.r*1.45,.71);
    col*=1.+(relief.y-.5)*.53-.16*relief.a;
  }
  if(stage<=10.){
    float row=mod(s+4.,16.);
    float shift=abs(p.x-(row>8.?-1.85:1.85));
    float box=band(shift,1.38,1.48)*band(mod(row,8.),4.1,6.0)+band(shift,-.2,1.47)*band(mod(row,8.),5.85,6.);
    float paint=clamp(box*step(s,75.)+band(lane,6.78,6.95),0.,1.);
    float fin=band(s,0.,2.);
    float check=mod(floor(s*2.)+floor(p.x*2.),2.);
    col=mix(col,vec3(.67,.76,.83)*(.84+n.g*.34),paint*.82);
    col=mix(col,mix(vec3(.015),vec3(.79),check),fin*.86);
    if(city>.5){
      float roadline=band(abs(lane-3.6),0.,.094)*step(6.5,mod(s+2.,10.));
      float sidewall=band(lane,7.85,8.01)+band(lane,8.14,8.2);
      col=mix(col,vec3(.34,.47,.53),.47*roadline);
      col=mix(col,vec3(.93,.51,.039),sidewall);
      col*=1.-.62*band(lane,9.,10.);
    }else col=mix(col,vec3(.022,.13,.14)*texel,band(lane,7.,11.));
  }
  if(lane>6.98&&lane<7.77&&(city<.5||s>163.&&s<277.||s>717.&&s<950.||s>1810.&&s<2219.)){
   float block=smoothstep(.48,.52,fract(s*.25));
   col=mix(vec3(.71,.024,.015),vec3(.78,.84,.91),block)*mix(1.,texel*.79,texOn);
  }
  #if VESPER_WET_ASPHALT
  {
   float puddle=smoothstep(.29,.75,1.-mott+.16*(.5-cracks)-.12*wear);
   float r=clamp(.5+(mott-.5)*2.4+(cracks-.5)*.8-.15*wear-.15*puddle,.1,.97);
   vec3 tint=city>.5?mix(vec3(.007,.41,.71),vec3(.92,.009,.18),smoothstep(-1.6,1.6,p.x)):vec3(.11,.17,.27);
   if(city>.5&&s>323.&&s<654.)tint=vec3(.06,.45,.67);
   if(city>.5&&s>1245.&&s<1530.)tint=vec3(.82,.19,.03);
   if(city>.5&&s>1530.&&s<1735.)tint=vec3(.52,.035,.99);
   float strip=1.-smoothstep(.15,4.9,abs(lane-5.6+.75*sin(s*.061)+n.x*.48));
   vec3 normal=normalize(cross(dFdx(world),dFdy(world)));
   vec3 view=(cameraPosition-world)/max(.01,dist);
   float grazing=1.-clamp(abs(dot(view,normal)),0.,1.);
   float fresnel=.08+.92*grazing*grazing*grazing;
   float gloss=clamp(.60+.05*rainBias-.38*r-.15*wear+.29*fresnel-.31*(orm.g-.67)+fine.z*.11+.13*n.y,.12,.84);
   vec2 ripples=(relief.xy-.5)*(1.-.41*puddle);
   // A sparse storm cell contributes a passing specular wave. This stays
   // in road coordinates while the camera moves. Skip in low-power modes.
   if(quality>1.5 && stage<=3. && dist<17.){
    vec2 ip=p*2.16;
    vec3 seed=fract(floor(ip).xyx*vec3(.1031,.1030,.0973));
    seed+=dot(seed,seed.yzx+33.33);
    seed=fract((seed.xxy+seed.yzz)*seed.zyx);
    vec2 off=fract(ip)-(.31+seed.xy*.38);
    float age=fract(timer*1.56+seed.z);
    float wave=1.-smoothstep(.014,.077,abs(length(off)-age*.35));
    wave*=max(0.,1.-5.2*abs(age-.27)*abs(age-.27))*(1.-smoothstep(6.,17.,dist));
    ripples+=off*wave*.38;
    col+=vec3(.055,.095,.16)*wave*(.3+.7*light);
   }
   vec2 scroll=vec2(p.x*.051+.5+.012*sin(s*.048),s*.014-timer*.019);
   vec2 scatter=vec2(n.g*.012+fine.x*.008,ripples.y*.16+n.y*.046);
   vec3 trail=texture2D(streaks,scroll+scatter).rgb;
   // Low tiers keep the edge fixtures, alternating wall panels and kerb
   // colors in the reflection without redrawing the entire scene.
   float edge=1.-smoothstep(.04,.89,abs(lane-5.73-mott+n.x*.11));
   vec3 bank=mix(vec3(.125,.33,.70),vec3(1.,.09,.009),smoothstep(-.55,.42,cos(s*.069)));
   vec3 simulated=trail*(.56+.54*fresnel)+tint*(strip*.35+.04)*(.28+.85*light);
   simulated+=bank*edge*(.24+.45*light+.31*n.r)+vec3(.14,.20,.29)*max(0.,1.-abs(lane-4.+n.x)*.59)*light;
   vec3 ref=simulated;
   if(quality>.5){
    vec2 st=mirrorUv.xy/max(.01,mirrorUv.w)*.5+.5;
    vec2 dd=vec2(n.g*.0036+fine.x*.003,.035*n.r+fine.y*.02+.03*(cracks-.5))*(.39+r)+ripples*vec2(.012,.07);
    vec3 live=texture2D(mirror,st+dd).rgb*.61+texture2D(mirror,st+dd*.38+vec2(.001,.008*r)).rgb*.39;
    if(quality>1.5)live=live*.73+texture2D(mirror,st+dd*1.3-vec2(.001,.011*r)).rgb*.27;
    // Blend to the strip near the projected edge and away from the tangent
    // plane. A single mirror cannot represent the next crest or overpass.
    float deviation=abs(dot(world-planePoint,planeNormal));
    vec2 border=min(st,1.-st);
    float coverage=smoothstep(.012,.09,min(border.x,border.y))*(1.-smoothstep(.17,1.64,deviation));
    live+=tint*(strip*.096+.012)*light+trail*(.125+.10*fresnel);
    ref=mix(simulated,live,coverage);
   }
   col=mix(col,ref*(1.04+.48*n.z+.28*fine.x),gloss*.97);
   col+=vec3(.23,.42,.61)*max(0.,n.z+fine.x-.55)*(.18+.55*light);
  }
  #endif
  float fd=dist*mix(.0035,.0056,night);
  float fog=1.-exp(-fd*fd);
  gl_FragColor=vec4(mix(col,fogTint,fog),1.);
  #include <colorspace_fragment>
 }`})
}
function makeStadium(scene,rm){
 const basic=new T.Group(),stadium=new T.Group(),city=new T.Group(),lamps=new T.Group(),nature=new T.Group()
 scene.add(basic,stadium,lamps,city,nature)

 let road=new Batch(),walls=new Batch(),lines=new Batch(),fence=new Batch(),signs=[new Batch(),new Batch(),new Batch()],seats=new Batch(),stand=new Batch(),light=new Batch(),poles=new Batch(),beams=new Batch()
 let ban=[banner(0),banner(1),banner(2)]
 let green=new T.Mesh(new T.PlaneGeometry(2400,2400),new T.MeshBasicMaterial({color:0x578847,side:T.FrontSide}))
 green.rotation.x=-PI/2;green.position.y=-.16;scene.add(green)
 let dots=[],lamplocs=[]
 // Index the track in 49 arcs. A duplicated index buffer (no duplicated
 // vertices) keeps the visible slice contiguous even across the finish line.
 const k=980, sectors=49
 const ranged=[road,walls,stand,lines,seats,fence]
 const ranges=ranged.map(()=>new Uint32Array(sectors+1))
 const geometries=[]
 function clipped(batch,material){
   const mesh=batch.mesh(material)
   let n=ranged.indexOf(batch)
   const geo=geometries[n]=mesh.geometry
   const index=geo.index.array,loop=new index.constructor(index.length*2)
   ranges[n][sectors]=index.length
   loop.set(index);loop.set(index,index.length)
   geo.setIndex(new T.BufferAttribute(loop,1))
   return mesh
 }
 let lastIndex=-1
 // A conservative sphere contains both banks of the full 20-strip sector.
 // Retain a contiguous middle range for crests, hairpins and wrapped starts.
 const sectorBounds=Array.from({length:sectors},(_,i)=>new T.Sphere(pt((i+.5)*L/sectors,0,7),36+L/(2*sectors)))
 const frustum=new T.Frustum(),clipMatrix=new T.Matrix4()
 function clip(s,distance,level,camera){
   const i=Math.floor(wrap(s,L)*sectors/L)
   const span=Math.ceil(distance*1.32*sectors/L)+1
   frustum.setFromProjectionMatrix(clipMatrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
   let left=i-span,right=i+span
   while(left<i&&!frustum.intersectsSphere(sectorBounds[wrap(left,sectors)]))left++
   while(right>i&&!frustum.intersectsSphere(sectorBounds[wrap(right,sectors)]))right--
   const first=wrap(left,sectors),end=first+right-left+1
   if(lastIndex===first+end*sectors)return
   lastIndex=first+end*sectors
   // Both banks are stored in spine order, two posts per sample. Upload
   // only the resident arc when the camera crosses the next sector boundary.
   const base=first*20,n=Math.min(k,20*(end-first))
   const buf=post.instanceMatrix.array
   for(let j=0;j<n;j++){
    const src=((base+j)%k)*3,q=j*16
    buf[q+12]=posts[src];buf[q+13]=posts[src+1];buf[q+14]=posts[src+2]
   }
   post.count=n;post.instanceMatrix.needsUpdate=true
   for(let j=0;j<geometries.length;j++){
     const r=ranges[j]
     const stop=end>sectors?r[end-sectors]+r[sectors]:r[end]
     geometries[j].setDrawRange(r[first],stop-r[first])
   }
 }
 for(let i=0;i<k;i++){
  if(i%20===0)for(let j=0;j<ranged.length;j++)ranges[j][i/20]=ranged[j].indices.length
  let s=i*L/k,t=(i+1)*L/k
  road.quad(pt(s,-10),pt(s,10),pt(t,10),pt(t,-10),0xffffff,-10,10,s,t)
  for(let side of [1,-1]){
   const panel=(batch,d1,y1,d2,y2,c=0xffffff,u=0,u1=1)=>{
    let a=pt(s,side*d1,y1),b=pt(t,side*d1,y1),cc=pt(t,side*d2,y2),dd=pt(s,side*d2,y2)
    if(side<0)batch.quad(b,a,dd,cc,c,u1,u);else batch.quad(a,b,cc,dd,c,u,u1)
   }
   panel(walls,9.7,-.19,9.7,1.13,0x253241)
   panel(walls,9.7,1.13,10.1,1.13,0xaab4bf)
   panel(lines,9.636,1.01,9.636,1.105,0xbdeaff)
   panel(lines,9.62,.075,9.62,.14,0xdde9e9)
   panel(signs[Math.floor(i/16)%3],9.653,.16,9.653,.99,0xffffff,-i/6*side,-(i+1)/6*side)
   panel(fence,9.91,1.13,9.91,4,0xffffff,i/2,(i+1)/2)
   panel(stand,9.87,4,9.87,4.06,0x5d7486)
   if((side===1&&(s<14||s>155&&s<240||s>565&&s<760||s>1080&&s<1230||s>L-160))||(side===-1&&(s<252||s>680&&s<916||s>1310&&s<1460||s>L-204))){
    panel(stand,15,-.2,15,2.4,0x263443)
    panel(seats,15,2.4,30,11,0xffffff,i/16,(i+1)/16)
    panel(stand,30,11,30,16,0x1f2b3f)
    panel(stand,30,16,12,14,0x263746)
    panel(stand,12,14,12,14.63,0x63778e)
    panel(stand,11.96,13.89,11.96,14.07,0xddf6ff)
    panel(stand,11.96,14.54,11.96,14.66,0xf8460f)
    panel(stand,15.2,5.7,15.2,6.05,0x9cdfff)
    panel(stand,15.1,5.39,15.1,5.55,0x0a1426)
    panel(stand,15.1,6.15,15.1,6.21,0xff6e31)
    panel(stand,14.9,2.57,14.9,2.67,0x84b6da)
    panel(stand,14.9,2.95,14.9,3.06,0x3e5172)
    panel(stand,19,14.55,19,14.64,0x4a5871)
    panel(stand,24,15,24,15.18,0x455975)
    if(i%2===0)stand.quad(pt(s,side*14.9,2.4),pt(s+.09,side*14.9,2.4),pt(s+.09,side*14.9,3),pt(s,side*14.9,3),0x49657a)
    if(i%5===0){
     for(let m=0;m<6;m++){
      const x=12+2.7*m,h=13.52+m*.26
      stand.quad(pt(s,side*x,h),pt(s,side*(x+2.7),h-.33),pt(s,side*(x+2.7),h-.43),pt(s,side*x,h-.09),0x7694ad)
      stand.quad(pt(s,side*x,h-.69),pt(s,side*(x+2.7),h-.43),pt(s,side*(x+2.7),h-.52),pt(s,side*x,h-.78),0x45567d)
     }
     stand.quad(pt(s,side*27,1),pt(s+.33,side*27,1),pt(s+.33,side*27,16),pt(s,side*27,16),0x425463)
     stand.quad(pt(s,side*12,13.95),pt(s,side*12,13.68),pt(s,side*30,14.53),pt(s,side*30,16),0x111d2d)
    }
    if(i%6===0)dots.push(pt(s,side*11.96,13.95))
   }
  }
 }
 const wire=tex(256,256,(c,w,h)=>{
  c.strokeStyle='#23303b';c.lineWidth=2;c.beginPath()
  for(let i=-w;i<w;i+=16){c.moveTo(i,0);c.lineTo(i+w,h);c.moveTo(i+w,0);c.lineTo(i,h)}
  c.stroke()
 })
 const crowd=tex(768,512,(c,w,h)=>{
  c.fillStyle='#101928';c.fillRect(0,0,w,h)
  for(let i=0;i<27;i++){
   c.fillStyle='#405676';c.fillRect(0,19*i,w,3)
   for(let j=0;j<56;j++){
    let x=j*14+rnd()*6,y=i*19-rnd()*6
    c.fillStyle=['#3e5772','#cf5131','#c1cdd9','#246385','#133868','#090e1b','#1d273e','#080b1a'][rnd()*8|0]
    c.fillRect(x,y+4,11,9);c.fillRect(x+1,y+2,9,3)
    c.fillStyle='rgba(19,24,35,.49)';c.fillRect(x+7,y+4,4,9)
    c.fillStyle=rnd()>.3?'#968379':'#080d1a';c.fillRect(x+2,y-3,6,7)
    c.fillStyle='#111723';c.fillRect(x+2,y-4,6,3)
    if(rnd()<.052){c.fillStyle='#efffff';c.fillRect(x,y,3,3);c.fillStyle='rgba(166,219,255,.27)';c.fillRect(x-3,y-2,9,7)}
    if(rnd()<.18){c.fillStyle='#979ca9';c.fillRect(x-2,y-2,2,8)}
   }
  }
  const shade=c.createLinearGradient(0,0,w,0)
  for(let i=0;i<9;i++)shade.addColorStop(i/8,i%2?'rgba(3,12,22,.52)':'rgba(32,45,57,.1)')
  c.fillStyle=shade;c.fillRect(0,0,w,h)
  c.fillStyle='#273950';c.fillRect(289,0,43,h)
  for(let y=0;y<h;y+=9){c.fillStyle='#627588';c.fillRect(290,y,42,2)}
 })
 const roadObj=clipped(road,rm)
 const wallObj=clipped(walls)
 wallObj.material.userData.surface='barrier'
 basic.add(roadObj,wallObj)
 const postMat=new T.MeshBasicMaterial({color:0x364859})
 const post=new T.InstancedMesh(new T.BoxGeometry(.098,3.1,.098),postMat,k)
 const posts=new Float32Array(3*k)
 post.instanceMatrix.setUsage(T.DynamicDrawUsage);post.frustumCulled=false
 let ii=0
 for(let i=0;i<k;i+=2)for(let side of [1,-1]){
  pt(i*L/k,side*9.86,2.65).toArray(posts,(ii++)*3)
 }
 stadium.add(post)
 stadium.add(clipped(fence,{map:wire,alphaTest:.025,transparent:true,opacity:.63,depthWrite:false,forceSinglePass:true}),clipped(stand),clipped(lines),clipped(seats,{map:crowd}))
 const lampTex=tex(512,224,(c,w,h)=>{
  c.fillStyle='#719cbd';c.fillRect(0,0,w,h)
  for(let i=0;i<8;i++)for(let j=0;j<3;j++){
   let x=i*64,y=j*75;c.fillStyle='#bddcfb';c.fillRect(x+2,y+4,60,67)
   c.fillStyle='#fff';c.fillRect(x+7,y+8,51,58)
  }
 })
 for(let j=0;j<48;j++){
  let s=L*j/48+24
  for(let side of [-1,1]){
   let h=side===1?10.8+j%3:14.7+(j%3)*1.02
   let p=(a,d,y)=>pt(s+a,side*d,y)
   poles.quad(p(-.22,11.3,-1),p(.22,11.3,-1),p(.16,11.3,h),p(-.16,11.3,h),0x6c819d)
   poles.quad(p(0,11.1,-1),p(0,11.5,-1),p(0,11.45,h),p(0,11.15,h),0x415163)
   for(let a of [-1,1])poles.quad(p(0,11.4,h-3),p(0,11.4,h-3.28),p(2.3*a,9.1,h+.25),p(2.3*a,9.1,h+.48),0x6d7b8d)
   let pivot=p(0,9.02,h)
   let poly=(x,y)=>V(x,y*.865,-y*.52).applyAxisAngle(V(0,1,0),yaw(s)+side*.73).add(pivot)
   light.quad(poly(-2.4,0),poly(2.4,0),poly(2.4,1.85),poly(-2.4,1.85))
   lamplocs.push(poly(0,.91))
   for(let x of [-1.7,-.55,.55,1.7])dots.push(poly(x,.65))
  }
 }
 {
   const ctr=pt(63,26,7.5)
   function bulb(x,y){return V(x*.89,y*.93,x*.46-y*.35).add(ctr)}
   for(let q of [-1,1]){
    let a=bulb(q*1.9,-.18),b=bulb(q*2.28,-.18)
    poles.quad(a,b,V(b.x,-.25,b.z),V(a.x,-.25,a.z),0x506e87)
    poles.quad(bulb(q*2.2,-.21),bulb(q*2.6,-.21),bulb(0,-4.2),bulb(0,-3.8),0x637789)
   }
   for(let j=-1;j<=1;j++){
    light.quad(bulb(j*3.35-1.57,0),bulb(j*3.35+1.57,0),bulb(j*3.35+1.57,1.53),bulb(j*3.35-1.57,1.53))
    lamplocs.push(bulb(j*3.35,.75))
    for(let x of [-1,0,1])dots.push(bulb(j*3.35+x,.83))
   }
  }
 lamps.add(light.mesh({map:lampTex}),poles.mesh())
 for(let [n,s] of [0,344,567,872,1135,1400,1614].entries()){
  for(let d of [-1,1]){
   beams.quad(pt(s,d*10.7,0),pt(s,d*9.88,0),pt(s,d*9.88,8.1),pt(s,d*10.7,8.1),0x3e5161)
   for(let i=0;i<8;i++)beams.quad(pt(s,d*10.7,i),pt(s,d*9.87,i+1),pt(s,d*9.87,i+1.1),pt(s,d*10.7,i+.1),0x98abba)
  }
  let bar=(h,k,col)=>beams.quad(pt(s,-10.8,h),pt(s,10.8,h),pt(s,10.8,k),pt(s,-10.8,k),col)
  bar(5.34,5.57,0xe2faff);bar(8.27,8.38,0xff511e)
  signs[n%3].quad(pt(s,-10.8,5.56),pt(s,10.8,5.56),pt(s,10.8,8.28),pt(s,-10.8,8.28))
  for(let j=-4;j<=4;j++)dots.push(pt(s,j*2.29,5.43))
 }
 const animate=marina(stadium,Batch,tex,beams)
 stadium.add(beams.mesh())
 signs.forEach((b,i)=>stadium.add(b.mesh({map:ban[i]})))
 const win=new Batch(),build=new Batch(),skyline=new Batch(),bulbs=[]
 for(let i=0;i<470;i++){
  let a=i/470*2*PI
  let x=200+Math.cos(a)*(272+rnd()*215),z=Math.sin(a)*(324+rnd()*194)
  if(i<110){x=53+rnd()*92;z=-152+rnd()*219}
  if(i>=110&&i<182){x=-45-rnd()*101;z=-220+rnd()*450}
  let w=7+rnd()*19,d=9+rnd()*11,h=10+Math.pow(rnd(),1.75)*83
  if(i<110)h*=x<92?.29:.68
  // Keep the central airspace open over the wheel.
  if(i<110&&x<77&&z< -46&&z> -127)x+=29
  // Cull lots that reach into the racing ribbon or a grandstand.
  if(i>=182){
   let conflict=false
   for(let j=0;j<active.map.length;j++){
    const a=active.map[j],dx=x-a.x,dz=z-a.z
    if(dx*dx+dz*dz<1764){conflict=true;break}
   }
   if(conflict)continue
  }
  const tint=[0xff5c35,0xffbf92,0x1ae4ff,0x1beec3,0x6091ff,0xa79fff,0xff616c][i%7]
  if(i%21===0)h*=1.45
  let tone=[0x8497ab,0x9bacc9,0xdfdfed,0xcfbfa4,0xa7cddf][i%5]
  const slab=(y,ht,r)=>{
   let corners=[[-w,-d],[w,-d],[w,d],[-w,d]].map(([dx,dz])=>V(x+dx*.5*r,y,z+dz*.5*r))
   for(let j=0;j<4;j++){
    let p=corners[j],q=corners[(j+1)%4],b=p.clone(),e=q.clone();b.y=e.y=y+ht
    win.quad(p,q,e,b,j%2?tone:0x63748f,0,(j%2?d:w)*.054,0,ht*.018)
    if(i%4===0&&j%2===0){
     const c=p.clone().lerp(q,.027),d=c.clone();d.y=b.y
     skyline.quad(p,c,d,b,tint)
     if(i%12===0){
      const f=p.clone().lerp(q,.086),g=f.clone();g.y=b.y
      skyline.quad(c,f,g,d,0x091224)
     }
    }
    if(i%6===0){
     for(let dy=5;dy<ht;dy+=5){
      let ap=p.clone(),aq=q.clone();ap.y=aq.y=y+dy
      let ab=ap.clone(),ae=aq.clone();ab.y=ae.y=y+dy+.23
      skyline.quad(ap,aq,ae,ab,tint)
     }
    }
    if(i%3!==1){
     let o=b.clone(),m=e.clone();o.y-=.49;m.y-=.49
     skyline.quad(o,m,e,b,[0xd7ffff,0xff7732,0x3aaaff,0xbfe9ff,0xabacdf][i%5])
    }
   }
  }
  slab(-1,h+1,1)
  if(i%3===0)slab(h,h*.21,.7)
  if(i%4===0){
   let top=h*(i%3===0?1.21:1)
   build.quad(V(x-.14,top,z),V(x+.14,top,z),V(x+.1,top+8,z),V(x-.1,top+8,z),0x415266)
   bulbs.push(V(x,top+8,z))
  }
 }
 let windows=win.mesh({map:windowMap()})
 city.add(windows,build.mesh(),skyline.mesh({polygonOffset:true,polygonOffsetFactor:-.5,polygonOffsetUnits:-1}))
 const trees=new Batch(),trunks=new Batch()
 for(let j=0;j<290;j++){
  let s=j/290*L,r=rnd()>.5?1:-1,d=(13+rnd()*9)*r,h=4+rnd()*7
  trunks.quad(pt(s-.25,d,0),pt(s+.25,d,0),pt(s+.25,d,h*.59),pt(s-.25,d,h*.59),0x382b1d)
  let apex=pt(s,d,h)
  for(let k=0;k<6;k++){
   let tri=(i)=>pt(s+Math.cos(i*PI/3)*2.3,d+Math.sin(i*PI/3)*2.3,h*.37)
   trees.quad(tri(k),tri(k+1),apex,apex,k%2?0x25754b:0x32885a)
  }
 }
 nature.add(trees.mesh(),trunks.mesh())
 let glow=radial('#ffffff',3.5)
 const scatter=new T.Group();lamps.add(scatter)
 const flares=[]
 function flareBatch(list,color,size,alpha,scale=1){
   const geo=new T.InstancedBufferGeometry()
   geo.setAttribute('position',new T.Float32BufferAttribute([-.5,-.5,0,.5,-.5,0,.5,.5,0,-.5,.5,0],3))
   geo.setIndex([0,1,2,0,2,3])
   const src=new Float32Array(list.flatMap(p=>p.toArray()))
   const offset=new T.InstancedBufferAttribute(src.slice(),3).setUsage(T.DynamicDrawUsage)
   geo.setAttribute('offset',offset)
   const pick=lightPicker(src,3,size*.78+1)
   geo.instanceCount=list.length
   const mat=new T.ShaderMaterial({uniforms:{glow:{value:glow},color:{value:new T.Color(color)},alpha:{value:alpha},size:{value:new T.Vector2(size,size*scale)}},
    vertexShader:`
    attribute vec3 offset;uniform vec2 size;varying vec2 vuv;varying float vis;
    void main(){
     vuv=position.xy+.5;vec4 p=modelViewMatrix*vec4(offset,1.);
     vis=1.-smoothstep(35.,235.,-p.z);p.xy+=position.xy*size;p.z+=.62;
     gl_Position=projectionMatrix*p;
    }`,
    fragmentShader:`
     varying vec2 vuv;varying float vis;uniform vec3 color;uniform sampler2D glow;uniform float alpha;
     void main(){float a=texture2D(glow,vuv).a*alpha*vis;if(a<.003)discard;gl_FragColor=vec4(color,a);}
    `,transparent:true,depthWrite:false,blending:T.AdditiveBlending})
   let o=new T.Mesh(geo,mat);o.frustumCulled=false;scatter.add(o)
   flares.push((camera,l)=>{
    geo.instanceCount=pick(camera,offset.array,(size<10?dropBudget:flareBudget)[l],l===1?184:235)
    o.visible=geo.instanceCount>0
    if(o.visible)offset.needsUpdate=true
   })
 }
 flareBatch(lamplocs,0x83ccff,22,.57);flareBatch(lamplocs,0x86cdff,34,.44,.019)
 flareBatch(dots,0xdcfeff,4,.62);flareBatch(bulbs,0xff3415,3,1)

 // The CPU batches remain reusable. Free retired group buffers, shader
 // bindings and texture allocations whenever their stage is left behind.
 function retire(o){
  if(!o.isMesh)return
  o.geometry.dispose()
  if(o.isInstancedMesh)o.dispose()
  o.material.map?.dispose()
  o.material.dispose()
 }
 function tierGroup(group,enabled){
  if(!enabled&&group.visible){
   group.traverse(retire)
   if(group===lamps)glow.dispose()
  }
  group.visible=enabled
 }
 function updateStadium(p){
  const night=p<=8,sunset=p===9
  tierGroup(lamps,p<=7);tierGroup(city,p<=14);tierGroup(stadium,p<=10);tierGroup(nature,p<=14&&p>10)
  green.material.color.set(night?0x142a2c:0x5f9a52)
  windows.material.color.set(night?0xffffff:sunset?0xffb287:0xc5dbe2)
 }
 return {clip,stage:updateStadium, tick(p,time,q,camera){
   animate(p,time);scatter.visible=q.floodlights!==false
   if(p<=7&&scatter.visible)for(let i=0;i<flares.length;i++)flares[i](camera,q.level)
  }}
}
// Reuse existing mast positions, including the paired halos in the country
// venues. Scattering is a depth-tested, tapered billboard, not ray marching.
function makeLightShafts(scene,urban){
 const sources=[]
 scene.traverse(o=>{
  const geo=o.geometry,u=o.material?.uniforms
  if(!geo?.isInstancedBufferGeometry||!u)return
  const src=urban?geo.attributes.a:geo.attributes.offset
  if(!src||(!urban&&src.itemSize===3&&u.size?.value.x!==22))return
  for(let i=0;i<src.count;i++){
   if(src.itemSize===4&&src.getW(i)<1)continue
   sources.push(src.getX(i),src.getY(i),src.getZ(i),src.itemSize===4?11.4:src.getY(i))
  }
 })
 const cap=24,lamps=new Float32Array(sources)
 const data=new T.InstancedBufferAttribute(new Float32Array(4*cap),4).setUsage(T.DynamicDrawUsage)
 const geo=new T.InstancedBufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute([-1,0,0,-1,1,0,1,1,0,1,0,0],3))
 geo.setIndex([0,1,2,0,2,3]);geo.setAttribute('lamp',data);geo.instanceCount=0
 const mat=new T.ShaderMaterial({
  transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide,
  vertexShader:`
   attribute vec4 lamp;
   varying vec2 localUv;
   varying float transmission;
   void main(){
    localUv=position.xy;
    vec4 p=viewMatrix*vec4(lamp.xyz-vec3(0.,position.y*lamp.w,0.),1.);
    float radius=lamp.w*(.094+.59*position.y);
    p.x+=position.x*radius;
    transmission=smoothstep(1.8,12.,-p.z)*(1.-smoothstep(73.,144.,-p.z));
    gl_Position=projectionMatrix*p;
   }`,
  fragmentShader:`
   varying vec2 localUv;
   varying float transmission;
   void main(){
    float radial=1.-smoothstep(.0,1.,abs(localUv.x));
    float fall=1.-localUv.y;
    float scatter=radial*fall*fall*transmission*(.13+.09*radial);
    if(scatter<.002)discard;
    gl_FragColor=vec4(.46,.71,.99,scatter);
   }`
 })
 mat.forceSinglePass=true
 const mesh=new T.Mesh(geo,mat);mesh.frustumCulled=false;mesh.visible=false;scene.add(mesh)
 const pick=lightPicker(lamps,4,21)
 return (camera,enabled,level=0)=>{
  mesh.visible=false
  if(!enabled)return
  const n=pick(camera,data.array,lightBudget[level],144)
  if(n){data.needsUpdate=true;geo.instanceCount=n;mesh.visible=true}
 }
}
export function makeWorld(scene,mirror,urban){
 rnd=seeded(4861)
 const surfaces=createSurfaces(),rm=roadMaterial(mirror,urban,surfaces)
 const update=urban?buildHarbor(scene,rm,Batch,tex,radial,windowMap):active.info?makeVenue(scene,rm,Batch,tex,radial,windowMap):makeStadium(scene,rm)
 surfaces.walls(scene,urban,rm.uniforms.stage)
 const shafts=makeLightShafts(scene,urban)
 const skies=[]
 const sky=new T.Mesh(new T.SphereGeometry(440,32,16),new T.MeshBasicMaterial({map:null,fog:false,side:T.BackSide,depthWrite:false}))
 sky.frustumCulled=false;sky.renderOrder=5;scene.add(sky)
 const hemi=new T.HemisphereLight(0xddeaff,0x5d5462,1.31),key=new T.DirectionalLight(0xfffaff,2.45),rim=new T.DirectionalLight(0x8bccff,2.3)
 key.position.set(-5,7,2);rim.position.set(4,2,-3)
 scene.add(hemi,key,rim)
 scene.fog=new T.FogExp2(0x193056,.0055)
 let cur=0
 function stage(p){
  if(cur===p)return
  mirrorAge=0
  cur=p;const night=p<=8,sunset=p===9,lit=p<=7
  if(!urban)update.stage(p)
  const i=night?0:sunset?1:2
  if(!skies[i])skies[i]=skyTexture(night,sunset)
  if(sky.material.map!==skies[i])sky.material.map?.dispose()
  sky.material.map=skies[i]
  scene.fog.color.set(night?(urban?0x1c2852:0x16294e):sunset?0xffb479:0xb1dcec)
  rm.uniforms.fogTint.value.copy(scene.fog.color)
  rm.uniforms.stage.value=p
  // Two dry variants and one wet pipeline. Keep the reflection fallback a
  // uniform so a missed frame cannot trigger shader compilation.
  if(rm.defines.VESPER_WET_ASPHALT!==+(p<=5)||rm.defines.VESPER_FLOODLIGHTS!==+(p<=8)){
   rm.defines.VESPER_WET_ASPHALT=+(p<=5);rm.defines.VESPER_FLOODLIGHTS=+(p<=8)
   rm.needsUpdate=true
  }
  // Even dry venues keep a fully rain-soaked P1 showcase.
  rm.uniforms.rainBias.value=active.info?.rain??1
  hemi.intensity=p===16?2.65:night?1.23:1.62
  key.intensity=p===16?0:lit?2.52:night?.95:2.85;key.color.set(sunset?0xff9a5d:night?0xdcf1ff:0xfff7ea);rim.intensity=lit?2.4:0
  rim.color.set(urban?0xff4689:0x8bccff)
 }
 const reflected=new T.PerspectiveCamera(),dir=V(),up=V(0,1,0)
 const clipPlane=new T.Plane(),clip4=new T.Vector4(),corner=new T.Vector4()
 const planePoint=rm.uniforms.planePoint.value,planeNormal=rm.uniforms.planeNormal.value
 // Mirror about the tangent plane at the car. Replace the near plane of
 // the virtual camera so that scenery underneath the deck never leaks in.
 function mirrorCamera(camera,s){
  pointTo(planePoint,s)
  planeNormal.set(-Math.tan(roll(s)),1,Math.tan(pitch(s))).normalize().applyAxisAngle(up,yaw(s))
  clipPlane.setFromNormalAndCoplanarPoint(planeNormal,planePoint)
  const distance=clipPlane.distanceToPoint(camera.position)
  if(distance<.04)return false
  reflected.position.copy(camera.position).addScaledVector(planeNormal,-2*distance)
  camera.getWorldDirection(dir).reflect(planeNormal)
  reflected.up.copy(up).applyQuaternion(camera.quaternion).reflect(planeNormal)
  reflected.lookAt(dir.add(reflected.position));reflected.updateMatrixWorld()
  const projection=reflected.projectionMatrix.copy(camera.projectionMatrix)
  const e=projection.elements
  clipPlane.constant+=.022
  clipPlane.applyMatrix4(reflected.matrixWorldInverse)
  clip4.copy(clipPlane.normal);clip4.w=clipPlane.constant
  corner.set((Math.sign(clip4.x)+e[8])/e[0],(Math.sign(clip4.y)+e[9])/e[5],-1,(1+e[10])/e[14])
  const denominator=clip4.dot(corner)
  if(denominator<.001)return false
  clip4.multiplyScalar(2/denominator)
  e[2]=clip4.x;e[6]=clip4.y;e[10]=clip4.z+1-.0005;e[14]=clip4.w
  reflected.projectionMatrixInverse.copy(projection).invert()
  rm.uniforms.proj.value.multiplyMatrices(projection,reflected.matrixWorldInverse)
  return true
 }
 let mirrorAge=0,mirrorS=0,lastW=0,lastH=0
 const lastLook=new T.Quaternion()
 function draw(renderer,camera,time,q,s,mirrorPass,menu,output){
  if(urban){
   update(s,time,q)
   key.intensity=2.19+.49*Math.cos(s*.25)
   rim.intensity=1.4+1.6*Math.cos(s*.068)**2
  }else update.clip(s,q.distance,q.level,camera)
  update.tick?.(cur,time,q,camera)
  scene.fog.density=(cur<=8?1.64:1.33)/q.distance
  rm.uniforms.timer.value=time
  sky.position.copy(camera.position);sky.scale.setScalar((camera.far-3)/440)
  let level=0
  // Reuse the last world-space projection at reduced cadence. Force refresh
  // after cuts or target resize, never project an obsolete view into a corner.
  const reflecting=cur<=5&&q.mirror>0
  if(reflecting&&mirrorAge>1&&Math.abs(mirrorS-s)<3.2&&Math.abs(lastLook.dot(camera.quaternion))>.999&&lastW===mirror.width&&lastH===mirror.height){
   mirrorAge--
   level=Math.max(1,q.level)
  }else if(reflecting&&mirrorCamera(camera,s)){
   lastLook.copy(camera.quaternion);lastW=mirror.width;lastH=mirror.height
   mirrorAge=q.mirrorCadence||1;mirrorS=s
   shafts(camera,false)
   rm.visible=false;mirrorPass(false)
   try{
    renderer.setRenderTarget(mirror)
    renderer.render(scene,reflected)
    level=Math.max(1,q.level)
   }finally{
    rm.visible=true;mirrorPass(true)
   }
  }
  if(level===0)mirrorAge=0
  rm.uniforms.quality.value=level
  shafts(camera,q.volumetric&&q.floodlights!==false&&cur<=7,q.level)
  renderer.setRenderTarget(output);renderer.render(scene,camera);renderer.setRenderTarget(null)
 }
 return {stage,draw,skies}
}

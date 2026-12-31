import {uploadPrefix,uploadBatch} from './instance-range.js'
import {skyMaterial,atmosphereProbe} from './climate-view.js'
import {streetLight as lampState} from './street-signals.js'
// A small kit of shared, rotated street sections. All architecture is projected
// into one atlas. City sectors retire behind the far fog plane.
import * as T from 'three'
import {makeAtlas,Sheet,facade,palm} from './boulevard.js'
import {buildExterior,streetLight} from './exterior.js'
import {roadGLSL} from './elevation.js'
import {LIMIT,addressLot} from './districts.js'
import {tex} from './world.js'
import {seeded} from './circuit.js'
import {PI,TAU,pitch,span,abs,sin,cos} from './roam-drive.js'

const V=(x,y,z)=>new T.Vector3(x,y,z)
const rnd=seeded(9182)
const street={yaw:()=>0,pt:(s,d=0,y=0)=>V(d,y,-s),bend:()=>0,L:pitch}
const colors=[0xff337a,0x68faff,0xf98542,0x92b7ff,0x43ffad]
function lights(o,g,s,left,id){
 const a=left*-10.51,b=left*-7.1
 o.props.push({x:a,z:-s,y:0,r:.092,h:8.5,type:'metal'})
 const p=(x,y,z)=>V(x,y,-s+z)
 const tint=id%2?0xc3dcf2:0xffdfbf
 o.quad(p(a-.084,.01,0),p(a+.084,.01,0),p(a+.084,8.5,0),p(a-.084,8.5,0),0x354661)
 o.quad(p(a,0,-.084),p(a,0,.084),p(a,8.5,.084),p(a,8.5,-.084),0x516587)
 o.quad(p(a,8.5,0),p(b,9,.01),p(b,9.16,.01),p(a,8.66,0),0x59718a)
 o.quad(p(b,8.97,-.66),p(b,8.97,.66),p(b+.58,8.97,.66),p(b+.58,8.97,-.66),0xffffff)
 for(let k=0;k<2;k++){
   const w=k?3.1:2.12,h=k?.14:2.14
   g.quad(p(b-w,9-h,0),p(b+w,9-h,0),p(b+w,9+h,0),p(b-w,9+h,0),tint,'fade')
 }
 g.quad(p(b,4,-4),p(b,4,4),p(b,13,4),p(b,13,-4),tint,'fade')
 g.quad(p(a-6,.018,-9),p(a+6,.018,-9),p(a+6,.018,9),p(a-6,.018,9),0x3e5464,'fade')
}
// Reserve a small transparent area in this local copy of the facade atlas.
// Several crossed, shaded blossom clusters share this one cutout.
function petals(map,patches){
 const c=map.image.getContext('2d'),r=seeded(7763)
 const x=1924,y=1796
 patches.bloom=[x+1,y+1,118,118]
 c.save();c.translate(x+60,y+60);c.clearRect(-60,-60,120,120)
 for(let i=0;i<128;i++){
   const a=r()*TAU,b=41*Math.sqrt(r()),dx=b*cos(a),dy=b*sin(a)
   for(let n=0;n<27;n++){
     const t=r()*TAU,f=r()*13
     c.beginPath();c.ellipse(dx+sin(t)*f,dy+cos(t)*f*.9,.65+r()*1.9,1.3+r()*2.7,t,0,TAU)
     const light=27+r()*40-dy*.43
     c.fillStyle='hsl('+Math.round(328+r()*24)+' 46% '+light+'%)';c.fill()
   }
 }
 c.restore();map.needsUpdate=true
}
function blossom(o,g,s){
 const r=seeded(Math.round(s*239))
 const p=(x,y,z)=>V(11.87+x,y,-s+z)
 for(let k=0;k<7;k++){
    const a=TAU*k/7,b=a+TAU/7
    const trunk=(a,y,z,r)=>p(cos(a)*r,y,z+sin(a)*r)
    o.quad(trunk(a,0,0,.23),trunk(b,0,0,.23),trunk(b,3,.28,.132),trunk(a,3,.28,.132),k<4?0x653950:0x292b48)
 }
 for(let j=0;j<9;j++){
   const a=j*2.4,fx=cos(a),fz=sin(a)
   const d=1.1+r()*1.55,b=4.3+r()*.88+(2.65-d)*.7,z=fz*d+.28,x=fx*d
   o.quad(p(-.11,2.3,.24),p(.11,2.52,.37),p(x+.05,b,z),p(x-.05,b,z),0x45253e)
   const k=1.44+r()*.85
   for(let fork=-1;fork<=1;fork+=2){
      const dir=a+fork*.92,sx=x*.65,sz=z*.65
      const ex=x+.82*cos(dir),ez=z+.82*sin(dir)
      o.quad(p(sx-.064,3.4,sz),p(sx+.064,3.4,sz),p(ex+.02,b+.1,ez),p(ex-.02,b+.1,ez),0x382e31)
   }
   for(let t=0;t<2;t++){
      const r=a+PI*t*.5,u=k*sin(r),v=k*cos(r)
      o.quad(p(x-u,b-k*.71,z-v),p(x+u,b-k*.71,z+v),p(x+u,b+k*.71,z+v),p(x-u,b+k*.71,z-v),j%2?0xb49586:0xe0b7b3,'bloom')
   }
 }
 g.quad(p(-4,1,0),p(4,1,0),p(4,9,0),p(-4,9,0),0xab0c67,'fade')
 g.quad(p(-6,.019,-4),p(-.93,.019,-4),p(-.93,.019,4),p(-6,.019,4),0xd62384,'fade')
}
function frontage(o,g,variant,r){
 const catalog=[[12,8,1,7],[6,0,13,2],[11,14,3,4],[9,3,1,8],[5,2,12,6],[14,11,7,13]]
 const names=catalog[variant%catalog.length]
 const n=variant===5?3:4,width=(pitch-32)/n
 for(let i=0;i<n;i++){
   let d=16+(i+.5)*width
   facade(o,g,street,d,1,names[i],r,width*.991,(variant+i)%4)
 }
 for(let i=0;i<4;i++){
   let d=18+i*(pitch-38)/3
   if(i===1||i===2&&variant%3===1)blossom(o,g,d)
   else palm(o,g,street,d,1,r)
   if(i!==3)lights(o,g,d+7,-1,variant+i)
 }
 // kerb, slab, storm drain stripe
 const p=(s,d,y)=>V(d,y,-s)
 o.quad(p(10.8,10.8,.15),p(121.2,10.8,.15),p(121.2,22,.15),p(10.8,22,.15),0x364055)
 o.quad(p(10.8,10.8,0),p(121.2,10.8,0),p(121.2,10.8,.15),p(10.8,10.8,.15),0x9bacc4)
 for(let j=0;j<27;j++){
   let d=11+4*j
   o.quad(p(d,10.8,.158),p(d+.065,10.8,.158),p(d+.065,16,.158),p(d,16,.158),0x131d33)
 }
 // Signal mast, emissive traffic bulbs and back-to-back navigation signs.
 const x=11.2,z=12.5
 o.quad(p(z,x-.088,0),p(z,x+.088,0),p(z,x+.088,7.75),p(z,x-.088,7.75),0x44526a)
 o.quad(p(z,x,7.48),p(z,2.9,7.48),p(z,2.9,7.66),p(z,x,7.66),0x303a50)
 o.quad(p(z,3,5.6),p(z,3.79,5.6),p(z,3.79,7.53),p(z,3,7.53),0x151826)
 for(let j=0;j<3;j++){
   let y=7.16-j*.59
   const col=0x414050
   o.quad(p(z-.05,3.205,y-.18),p(z-.05,3.57,y-.18),p(z-.05,3.57,y+.18),p(z-.05,3.205,y+.18),col)
 }
 o.quad(p(z,5.4,6.2),p(z,10.6,6.2),p(z,10.6,7.43),p(z,5.4,7.43),0xacdbfb,'shop'+names[0])
 o.quad(p(z+.05,5.4,6.2),p(z+.05,10.6,6.2),p(z+.05,10.6,7.43),p(z+.05,5.4,7.43),0xacdbfb,'shop'+names[0],true)
}
function tower(o,x,z,r,w,d,h,i,lit){
 let c=[0x697e9a,0xb1badf,0x8487b2,0x98b1df][i%4]
 let glow=colors[i%5]
 const p=(n,y)=>V(x+(n===0||n===3?-w:w),y,z+(n<2?-d:d))
 for(let k=0;k<4;k++){
   let n=(k+1)%4
   const rows=Math.max(1,Math.ceil(h/44))
   for(let j=0;j<rows;j++){
     let a=h*j/rows,b=h*(j+1)/rows
     o.quad(p(k,a),p(n,a),p(n,b),p(k,b),c,'tower'+i%4)
   }
   o.quad(p(k,h),p(n,h),p(n,h+.65),p(k,h+.65),lit?glow:0x293a50)
   if(lit){
     let a=p(k,h),b=p(k,h)
     a.x+=k%2?0:.42;a.z+=k%2?.42:0
     b.x+=k%2?-.36:0;b.z+=k%2?0:-.36
     o.quad(a,b,V(b.x,6,b.z),V(a.x,6,a.z),glow)
   }
 }
 o.quad(p(0,h),p(1,h),p(2,h),p(3,h),0x3f5265)
 if(i%3===1){
   o.quad(V(x-.26,h,z),V(x+.26,h,z),V(x+.14,h+9,z),V(x-.14,h+9,z),0x647392)
   o.quad(V(x-.26,h+9,z),V(x+.26,h+9,z),V(x+.26,h+9.65,z),V(x-.26,h+9.65,z),0xff462a)
 }
}
function wheel(o,g){
 const p=(angle,r,z=0)=>V(sin(angle)*r,34+cos(angle)*r,z)
 for(let i=0;i<60;i++){
   let a=TAU*i/60,b=TAU*(i+1)/60
   for(let k of [27,24,8]){
      let clr=k===27?0xff49b8:0x7adeff
      o.quad(p(a,k),p(b,k),p(b,k+.38),p(a,k+.38),clr)
      g.quad(p(a,k-1),p(b,k-1),p(b,k+1),p(a,k+1),clr,'strip')
   }
   if(i%2===0){
    o.quad(p(a,1),p(a+.03,1),p(a+.008,27),p(a,27),0x7ba9e2)
    let x=sin(a)*27,y=34+cos(a)*27
    o.quad(V(x-1,y-2,0),V(x+1,y-2,0),V(x+1,y,0),V(x-1,y,0),colors[i%5])
    g.quad(V(x-2,y-3,0),V(x+2,y-3,0),V(x+2,y+1,0),V(x-2,y+1,0),colors[i%5],'fade')
   }
 }
 for(let j of [-1,1])o.quad(V(11*j,0,.5),V(12*j,0,.5),V(1,34,.5),V(0,34,.5),0x86cfee)
}
// Ground mesh snapped to the same 3 m lattice and main triangle diagonal
// as driving and footsteps. Index rings let low tiers shed the far annulus
// without changing contacts or rebuilding the mesh as the camera moves.
function rollingRoad(mat,scene){
 const radius=110,side=2*radius+1
 const positions=new Int16Array(side*side*3)
 const indices=new Uint16Array(radius*radius*24)
 let count=0
 for(let z=0;z<side;z++)for(let x=0;x<side;x++){
   const k=(x+z*side)*3
   positions[k]=(x-radius)*3;positions[k+2]=(z-radius)*3
 }
 function quad(x,z){
   const a=(z+radius)*side+x+radius,c=a+side+1
   indices[count++]=a;indices[count++]=a+side;indices[count++]=c
   indices[count++]=a;indices[count++]=c;indices[count++]=a+1
 }
 for(let r=1;r<=radius;r++){
   for(let i=-r;i<r;i++){quad(i,-r);quad(i,r-1)}
   for(let i=1-r;i<r-1;i++){quad(-r,i);quad(r-1,i)}
 }
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.BufferAttribute(positions,3))
 geo.setIndex(new T.BufferAttribute(indices,1))
 const road=new T.Mesh(geo,mat)
 road.userData.skipMirror=true;road.frustumCulled=false;road.renderOrder=2
 scene.add(road)
 return (camera,q)=>{
   const r=q.level===0?72:q.level===1?92:radius
   const x=Math.round(camera.position.x/3)*3,z=Math.round(camera.position.z/3)*3
   road.visible=Math.max(abs(x),abs(z))<LIMIT+12+r*3
   road.position.set(x,0,z)
   geo.setDrawRange(0,24*r*r)
   mat.uniforms.reach.value=r*3
   mat.uniforms.detail.value=q.level>0?1:0
 }
}
// Asphalt aggregate and sealed fissures share the sky's noise sampler.
// A small static skyline strip remains available on the lowest quality tier.
function fissures(c,w,h){
 const rand=seeded(8236)
 c.fillStyle='#fff';c.fillRect(0,0,w,h)
 function spur(x,y,a,len,branch){
   c.beginPath();c.moveTo(x,y)
   for(let i=0;i<len;i++){
     a+=(rand()-.5)*1.34
     const l=3+rand()*8
     x+=sin(a)*l;y+=cos(a)*l;c.lineTo(x,y)
   }
   c.lineWidth=branch?1.37:3.8;c.strokeStyle=branch?'#777':'#aaa';c.stroke()
   c.lineWidth=branch?.65:1.37;c.strokeStyle='#191919';c.stroke()
 }
 for(let i=0;i<26;i++){
   const x=rand()*w,y=rand()*h,a=rand()*TAU
   spur(x,y,a,5+rand()*27,false);spur(x,y,a+PI*.39,2+rand()*10,true)
 }
 return c.getImageData(0,0,w,h).data
}
function pavement(scene,probe){
 const noise=tex(512,512,(c,w,h)=>{
  const seals=fissures(c,w,h),image=c.createImageData(w,h),d=image.data
  for(let i=0;i<d.length;i+=4){d[i]=rnd()*255;d[i+1]=rnd()*255;d[i+2]=rnd()*255;d[i+3]=seals[i]}
  c.putImageData(image,0,0)
 },false)
 const ribbon=tex(1024,256,(c,w,h)=>{
  c.fillStyle='#0b182f';c.fillRect(0,0,w,h)
  for(let k=0;k<72;k++){
    const x=k*14,a=150+rnd()*80
    const color=['#21aafd','#c28c55','#259bcc','#6069aa','#e8775b','#cf487b','#511865','#294577','#113568'][k%9]
    c.fillStyle=color;c.globalAlpha=.14+rnd()*.5;c.fillRect(x,0,9,a)
    for(let j=0;j<8;j++){
     c.fillStyle=rnd()>.7?'#ffce8d':'#82edff';c.globalAlpha=rnd()*.7
     c.fillRect(x,24*j+3,8,15)
    }
  }
  for(let k=0;k<8;k++){
    const x=k*128,tone=['#0bccff','#00c2ff','#7d85ff','#8b4cff','#fe288a','#ff2a57','#ff9a22','#fb3064'][k]
    c.shadowColor=tone;c.shadowBlur=12;c.globalAlpha=.8;c.fillStyle=tone
    c.fillRect(x+13,159,96,19);c.fillRect(x+8,140,8,85)
    c.fillStyle='#fcfdff';c.globalAlpha=.94;c.fillRect(x+6,204,118,3)
    c.fillStyle=tone;c.fillRect(x+16,225,98,7)
    for(let j=0;j<12;j++){ c.fillStyle='#ffffee';c.fillRect(x+18+j*7,163,4,11) }
  }
 })
 const uniforms={sun:probe.sun,air:probe.air,skyProbe:probe.probe,flash:{value:0},vehicle:{value:new T.Vector4()},mirrorMix:{value:0},mirrorPlane:{value:0},mirrorTex:{value:null},reflectionMatrix:{value:new T.Matrix4()},reach:{value:330},detail:{value:0},climate:{value:new T.Vector3()},fogTint:{value:scene.fog.color},grain:{value:noise},city:{value:ribbon},driver:{value:new T.Vector4()},dimmer:{value:1},time:{value:0}}
 const mat=new T.ShaderMaterial({uniforms,vertexShader:`
  varying vec3 pos;
  ${roadGLSL}
  void main(){
    pos=(modelMatrix*vec4(position,1.)).xyz;
    pos.y=roadY(pos.xz);
    gl_Position=projectionMatrix*viewMatrix*vec4(pos,1.);
  }
 `,fragmentShader:`
  varying vec3 pos;
  uniform sampler2D grain,city,mirrorTex,skyProbe;uniform vec3 sun;uniform vec4 air;uniform float flash;
  uniform float mirrorMix,mirrorPlane;uniform mat4 reflectionMatrix;
  uniform vec4 driver,vehicle;
  uniform float dimmer,time,reach,detail;uniform vec3 climate,fogTint;
  void main(){
    vec2 p=pos.xz, delta=p-cameraPosition.xz;
    vec2 o=mod(p+66.,132.)-66.;
    vec2 ab=abs(o);
    float ax=step(ab.y,ab.x);
    float lane=mix(o.x,o.y,ax);
    float edge=abs(lane), crossPos=max(ab.y,ab.x);
    float s=mix(p.y,p.x,ax);
    float extent=max(abs(p.x),abs(p.y));
    if(extent>6611.5||(edge>11.46&&extent>396.))discard;
    float dist=length(delta);
    vec4 coarse=texture2D(grain,p*.058);
    vec3 n=coarse.rgb-.5;
    vec2 m=texture2D(grain,p*.28).rg-.5;
    vec2 water=texture2D(grain,p*vec2(.00051,.00083)).gb-.5;
    vec4 wear=texture2D(grain,p*.0173+.03*water);
    float chips=texture2D(grain,p*.137).r;
    float graininess=(n.g*.74+m.x*.91+chips*.39+wear.b*.25-.32);
    float puddle=smoothstep(-.04,.17,water.x+.44*water.y+.085*n.z+.059*(wear.r-.5));
    float rough=clamp(.52+n.b*.22+m.r*.18-.28*puddle,.11,.86);
    float travel=min(abs(edge-3.6),abs(edge-7.24));
    float tyre=1.-smoothstep(.043,.54,abs(travel-.8)+n.y*.12+.22*water.x);
    float fresnel=1.-clamp((cameraPosition.y-pos.y)/max(1.,dist),0.,1.);
    float day=climate.x,dusk=climate.y,night=air.w;
    float activeStreet=smoothstep(10.65,10.76,crossPos);
    float wet=(1.-smoothstep(8.7,11.4,edge))*climate.z;
    float seam=min(coarse.a,wear.a);
    float fracture=(1.-seam)*(.26+.47*smoothstep(-.36,.24,water.y));
    float aggregate=clamp(1.+graininess*.64+water.y*.44-tyre*.23-fracture*.7,.14,1.68);
    float sunDot=max(0.,dot(normalize(sun.xz),delta/max(1.,dist)));
    float underRail=(1.-smoothstep(2.7,4.6,abs(p.y-132.)))*step(abs(p.x),460.);
    float direct=(1.-.68*underRail)*(1.-.37*air.x);
    vec3 asphalt=(vec3(.017,.021,.031)+direct*(day*vec3(.126,.134,.15)+dusk*vec3(.078,.044,.033)))*aggregate;
    asphalt*=1.-.45*wet-.18*wet*puddle;
    // Local resurfacing with a softened, broken bitumen seam.
    float repair=max(abs(mod(s+15.,53.)-26.5)-1.75,abs(lane+5.8)-1.03)+.06*n.x;
    float resurfaced=1.-smoothstep(-.025,.025,repair);
    asphalt*=1.-.22*resurfaced-.31*(1.-smoothstep(.01,.066,abs(repair)));
    asphalt+=vec3(.025,.021,.016)*day*smoothstep(.84,.99,chips)*(.6+water.x);
    // Expansion joints, narrow gutter and cast-iron inset service covers.
    float kerb=smoothstep(9.68,9.8,edge);
    float gutter=abs(edge-9.96);
    float crossJoint=abs(mod(s,3.)-1.5);
    asphalt=mix(asphalt,asphalt*1.5+vec3(.011),kerb);
    asphalt*=1.-.51*kerb*(1.-smoothstep(.013,.041,crossJoint));
    asphalt*=1.-.72*(1.-smoothstep(.012,.044,gutter));
    vec2 hub=vec2(lane-1.66,mod(s+9.,33.)-16.5);
    float ring=length(hub);
    float aa=min(.12,.49*fwidth(lane)+.012);
    float iron=1.-smoothstep(.36-aa,.36+aa,ring);
    float grate=smoothstep(.12,.35,abs(fract((hub.x+hub.y)*22.)-.5))*smoothstep(.12,.35,abs(fract((hub.x-hub.y)*22.)-.5));
    asphalt*=1.-iron*(.48-.39*grate);
    asphalt+=vec3(.045,.045,.044)*(1.-smoothstep(.008,.025+aa,abs(ring-.316)))*iron;
    float erode=clamp(.92-.46*graininess-1.36*fracture+.18*water.x,.12,1.);
    float line=(1.-smoothstep(.059-aa,.059+aa,abs(edge-.16)+n.r*.022))*activeStreet;
    float dash=(1.-smoothstep(.069-aa,.069+aa,abs(edge-4.8)+n.r*.025))*step(5.,mod(s,9.));
    float outer=1.-smoothstep(.089-aa,.089+aa,abs(edge-9.5)+n.b*.02);
    float walk=step(10.9,crossPos)*step(crossPos,14.35)*step(.56,fract(edge*.94))*step(edge,9.6);
    float paint=erode*(.56+.31*day-.21*wet);
    asphalt=mix(asphalt,vec3(.84,.52,.11),line*paint);
    asphalt=mix(asphalt,vec3(.61,.62,.605),paint*max(walk*.76,max(dash,outer)*activeStreet));
    // The fallback samples broken patches of sky and facades, without
    // longitudinal colour bands that can read as extra lane markers.
    vec2 env=vec2(.047*lane+.014*water.x+.011*n.r+.4,.17*s+.05*m.x+.042*n.y);
    float lateral=mix(delta.x,delta.y,ax)/max(dist,1.);
    env.x+=(.08+.22*fresnel)*lateral+water.y*.013;
    float ripple=0.;
    if(detail>.5&&air.z>.08&&dist<23.){
      // Single-cell impact rings perturb only nearby reflective patches.
      vec2 drop=p*1.46;
      vec3 seed=texture2D(grain,(floor(drop)+.5)/512.).rgb;
      float life=fract(seed.z+time*1.8);
      float ring=length(fract(drop)-.5-(seed.xy-.5)*.44)-life*.28;
      ripple=(1.-smoothstep(.007,.032,abs(ring)))*(1.-life)*air.z*puddle;
      env.y+=ripple*.18;
    }
    vec3 skyReflection=texture2D(skyProbe,vec2(.5+atan(delta.x,delta.y+.0001)*.159155,1.-fresnel)).rgb;
    vec3 refl=texture2D(city,env).rgb*(.12+.36*night)+skyReflection*.54;
    vec2 jitter=vec2(.006*(n.g+.45*m.g+.22*water.x),.029*(n.r+.38*m.x+.49*water.y));
    jitter*=.56+rough*2.7;
    jitter.y+=.007*ripple;
    if(mirrorMix>.5){
      vec4 clip=reflectionMatrix*vec4(pos.x,mirrorPlane,pos.z,1.);
      vec2 uv=.5+.5*clip.xy/max(.01,clip.w);
      float onScreen=1.-smoothstep(.46,.505,max(abs(uv.x-.5),abs(uv.y-.5)));
      float k=onScreen*(1.-smoothstep(.25,1.15,abs(pos.y-mirrorPlane)));
      uv+=jitter;
      vec2 blur=vec2(.0025,.025)*rough;
      vec3 reflected=texture2D(mirrorTex,uv).rgb*.48;
      reflected+=.26*(texture2D(mirrorTex,uv+blur).rgb+texture2D(mirrorTex,uv-blur).rgb);
      refl=mix(refl,reflected,k);
    }
    float film=wet*(.22+.40*puddle+.075*tyre);
    float reflectivity=film*(.41+.72*fresnel*fresnel)*(.78+.24*seam-.24*graininess);
    vec3 color=asphalt*(1.-.52*reflectivity)+refl*reflectivity;
    color+=fogTint*wet*(.06*fresnel+.32*ripple);
    float glint=sunDot*sunDot;glint*=glint;glint*=glint;
    color+=vec3(.47,.225,.089)*dusk*glint*glint*(.19+rough)*fresnel;
    float streetlight=1.-smoothstep(0.,14.,abs(mod(s+9.,33.)-16.5));
    color+=vec3(.021,.028,.039)*streetlight*(.6+.38*graininess)*night;
    float lamp=1.-smoothstep(.06,.73,abs(edge-6.92+n.g*.84+m.r*.49));
    color+=vec3(.33,.50,.66)*lamp*lamp*streetlight*wet*(.42+.5*n.b)*(.92-.49*mirrorMix)*night;
    // Distorted shop-front colours across irregular wet patches.
    float neon=night*wet*streetlight*(.12+.88*puddle)*smoothstep(1.,7.,edge);
    float strip=abs(edge-5.2+.96*(n.r-.5)+.74*(m.g-.5));
    color+=mix(vec3(.026,.31,.42),vec3(.44,.034,.135),smoothstep(-.85,.81,sin(s*.121)))*
      neon*(.21+.63*exp(-strip*2.5))*(.28+.8*graininess);
    if(abs(p.x)<11.8&&p.y>9.&&p.y<123.){
      // The warm bulbs above Neon Row are suspended at 30 and 52 metres.
      float festoon=exp(-.033*pow(min(abs(p.y-30.),abs(p.y-52.)),2.));
      float spill=exp(-.039*pow(min(abs(p.y-78.),abs(p.y-36.)),2.))*smoothstep(6.,11.,abs(p.x));
      color+=vec3(.09,.047,.016)*night*(.54*festoon+spill)*(.59+.4*puddle+.26*graininess);
    }
    // Distinct lighting under the deck and through the amber portals.
    if(p.x>1300.&&p.x<2132.&&p.y< -3940.&&p.y> -4510.){
      vec2 local=abs(p-vec2(1716.,-4092.));
      float deck=(1.-smoothstep(7.4,12.,local.y))*(1.-smoothstep(337.,365.,local.x));
      float tunnel=(1.-smoothstep(8.8,9.6,local.x))*(1.-smoothstep(46.,52.,local.y));
      color*=1.-.62*max(deck,tunnel);
      float portals=(1.-smoothstep(0.,3.,abs(mod(local.y,6.)-3.)))*smoothstep(10.,17.,local.y);
      color+=vec3(.49,.145,.022)*tunnel*portals*(.15+.13*n.g+.68*smoothstep(5.5,8.,local.x));
      // Packed aggregate and dark parallel tyre ruts at Gantry Works.
      vec2 margin=abs(p-vec2(1447.5,-4291.5));
      float dirt=(1.-smoothstep(3.7,4.6,margin.x+n.r*.26))*(1.-smoothstep(42.,44.,margin.y+n.g));
      float rut=1.-smoothstep(.06,.39,abs(abs(p.x-1449.+.17*sin(p.y*.22))-.84));
      color=mix(color,vec3(.18,.094,.049)*(.84+n.r*.36+m.r*.62+water.y*.46-rut*.34)*(.63+climate.x),dirt);
    }
    vec2 ds=p-driver.xy;
    float head=dot(ds,driver.zw),x=dot(ds,vec2(driver.w,-driver.z));
    float pool=(1.-smoothstep(.78,2.8+max(0.,head)*.26,abs(x)))*smoothstep(1.,4.,head)*(1.-smoothstep(6.,26.,head));
    float headlights=1.-smoothstep(.14,.88,abs(abs(x)-.76-head*.076)+n.r*.18);
    color+=vec3(.08,.108,.134)*(.03+1.14*night)*pool*(1.+n.z*.52+headlights*wet*.86);
    float tail=(1.-smoothstep(.08,.67,abs(abs(x)-.69)+.15*n.r))*smoothstep(2.,2.6,-head)*(1.-smoothstep(2.6,6.9,-head));
    color+=vec3(.185,.004,.007)*tail*wet;
    float signal=1.-smoothstep(.09,.47,abs(edge-3.39+.14*n.b));
    float signalPool=(1.-smoothstep(.4,6.,abs(crossPos-12.39)))*signal*step(extent,396.);
    vec2 node=(p-o)/132.;
    float phase=mod(time+dot(node,vec2(8.,-9.))+ax*16.,32.);
    vec3 lampColor=phase<13.2?vec3(.016,.64,.32):phase<15.25?vec3(1.,.36,.016):vec3(.72,.018,.027);
    color+=lampColor*signalPool*.23*wet;
    // Directional soft shadow of the moving chassis, including its
    // offset above the road. Parked cars keep their world-space contact.
    vec2 sunRay=-sun.xz;
    float elevation=vehicle.z-pos.y;
    vec2 projectedBody=ds-sunRay*(clamp(elevation,0.,9.)+.63)/max(.24,sun.y);
    vec2 chassis=abs(vec2(dot(projectedBody,driver.zw),dot(projectedBody,vec2(driver.w,-driver.z))));
    vec2 limit=chassis-vehicle.xy;
    float softness=.22+.17*max(0.,elevation);
    float shade=1.-smoothstep(-softness,softness,length(max(limit+.24,0.))-.24);
    color*=1.-shade*direct*(day+.56*dusk)*.47*vehicle.w;
    color+=flash*vec3(.021,.029,.04);
    float curb=smoothstep(9.7,10.75,edge);
    color*=1.-.45*curb;
    float fog=max(1.-exp(-dist*dist*dimmer),smoothstep(.83,.99,dist/reach));
    gl_FragColor=vec4(mix(color,fogTint,fog),1.);
    #include <colorspace_fragment>
  }`})
 return {...uniforms,update:rollingRoad(mat,scene)}
}
function marina(scene,road){
 let uniforms={time:road.time,city:road.city,sky:{value:scene.fog.color},grain:road.grain,climate:road.climate}
 let mat=new T.ShaderMaterial({uniforms,vertexShader:`
   varying vec3 wp;
   void main(){wp=position;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}
  `,fragmentShader:`
    uniform float time;uniform vec3 sky,climate;uniform sampler2D grain,city;varying vec3 wp;
    void main(){
      vec2 p=wp.xz;
      float d=distance(cameraPosition,wp);
      vec2 m=texture2D(grain,p*vec2(.0007,.0014)+vec2(time*.00063,0.)).rg-.5;
      vec2 n=texture2D(grain,p*vec2(.005,.008)+vec2(0.,time*.002)).rg-.5;
      float ripples=.5+dot(m,vec2(.51,.33))+dot(n,vec2(.17,.21));
      float grazing=1.-clamp((cameraPosition.y-wp.y)/max(1.,d)*2.,0.,1.);
      vec3 col=mix(vec3(.003,.031,.059),vec3(.006,.19,.22),climate.x);
      vec3 reflected=sky*(.39+.67*ripples);
      col=mix(col,reflected,.16+grazing*.59)+ripples*vec3(.003,.039,.052);
      vec2 dir=(p-cameraPosition.xz)/max(1.,d);
      float glare=clamp(dot(dir,vec2(-.928,-.371))+m.x*.079,0.,1.);
      float glints=smoothstep(.69,.97,ripples)*pow(glare,14.);
      col+=vec3(.97,.85,.62)*glints*(.53+climate.x+climate.y);
      // The same skyline strip used for puddles is stretched along the
      // water at low angles. Cross-waves break the reflected shopfronts.
      vec2 uv=vec2(.009*(p.x+p.y)+.17*(dir.x-dir.y),.022*(p.x-p.y));
      uv+=m*vec2(.017,.105)+n*vec2(.009,.067);
      vec3 buildings=texture2D(city,uv).rgb;
      float ribbon=smoothstep(.1,.88,ripples);
      col+=buildings*(.13+.37*grazing)*ribbon*(1.-.92*climate.x);
      col+=vec3(1.,.32,.09)*glare*glare*glare*climate.y*(.065+.28*ribbon);
      vec2 local=abs(mod(p+66.,132.)-66.);
      float pierShade=.54+.46*smoothstep(10.6,16.,min(local.x,local.y));
      col*=pierShade;
      gl_FragColor=vec4(mix(col,sky,smoothstep(40.,280.,d)),1.);
      #include <colorspace_fragment>
    }`})
 const ocean=new T.Mesh(new T.PlaneGeometry(LIMIT*2+1056,LIMIT*2+1056,32,32).rotateX(-PI*.5).translate(0,-1.6,0),mat)
 ocean.userData.horizon=true;ocean.userData.skipMirror=true;ocean.renderOrder=3;scene.add(ocean)
 return uniforms
}
export function buildCity(scene,surfaces){
 const r=seeded(9472)
 const {map,patches}=scene?makeAtlas():{map:null,patches:{}}
 if(scene)petals(map,patches)
 const opaque=new T.MeshBasicMaterial({map,vertexColors:true,side:T.DoubleSide,alphaTest:.4})
 const glow=new T.MeshBasicMaterial({map,alphaTest:.006,vertexColors:true,side:T.DoubleSide,transparent:true,blending:T.AdditiveBlending,depthWrite:false,opacity:.58})
 glow.forceSinglePass=true
 const chunks=[],signals=[]
 function kit(draw,variant){
   let o=new Sheet(patches),g=new Sheet(patches)
   draw(o,g,variant,r)
   const block=new T.Group()
   block.add(o.make(opaque))
   if(g.v.length)block.add(g.make(glow))
   return block
 }
 function place(model,x,z,a,range){
   const b=model.clone()
   b.position.set(x,0,z);b.rotation.y=a
   if(facades.indexOf(model)>=0){
     const vertical=abs(sin(a))<.5
     signals.push({vertical,x:x+3.39*cos(a)-12.39*sin(a),z:z-3.39*sin(a)-12.39*cos(a)})
   }
   chunks.push({object:b,x:x-sin(a)*pitch*.5,z:z-cos(a)*pitch*.5,range})
   return b
 }
 const facades=Array.from({length:6},(_,i)=>kit(frontage,i))

 const highrise=Array.from({length:7},(_,i)=>kit((o,g)=>{
  tower(o,-13,-13,r,12,12,r()*67+30,i,i%2===1)
  tower(o,14,13,r,14,11,r()*103+44,i+1,true)
  tower(o,16,-14,r,9,10,r()*40+23,i+2,i%2===0)
 }))
 // Outlying districts share the street kit, then substitute a second
 // frontage and skyline batch. No per-cell textures or collision meshes.
 function district(o,g,id,r){
   const floor=id===0?0x313b32:id===1?0x353d50:0x277365
   o.quad(V(10.8,.155,-11),V(68,.155,-11),V(68,.155,-121),V(10.8,.155,-121),floor)
   for(let j=0;j<5;j++){
     const s=18+j*23
     if(j%2===0)lights(o,g,s,-1,id)
     if(id!==1)palm(o,g,street,s,1,r)
     if(id===0){
      for(let k=0;k<3;k++){
       const h=9+r()*26,x=27+k*14,z=-s+r()*3
       const b=(n,y,r)=>V(x+cos(n)*r,y,z+sin(n)*r)
       const palette=[0x703c32,0xc56d47,0xb15a34,0x723d2c,0x915137,0x99452d,0xbf774c,0x9a533e]
       for(let n=0;n<8;n++){
        for(let j=0;j<7;j++){
          const pt=(a,l)=>b(a*TAU/7,h*l/8+Math.sin(a*TAU/7+l*.8)*Math.min(l,.64),11.83-l*.78+Math.sin(a*TAU/7+l*3.21)*.93)
          o.quad(pt(j,n),pt(j+1,n),pt(j+1,n+1),pt(j,n+1),palette[(j*3+n)%8])
        }
       }
      }
     }else if(id===1){
       for(let k=0;k<2+j%3;k++){
         const x=17+.46*k,y=k*3.35,c=[0x993b28,0x156989,0xe29441,0x387780][(j+k)%4]
         o.quad(V(x,y,-s+6),V(x,y,-s-8),V(x,y+3.3,-s-8),V(x,y+3.3,-s+6),c)
         for(let m=0;m<28;m++)o.quad(V(x-.05,y,-s+6-m*.5),V(x-.05,y,-s+5.89-m*.5),V(x-.05,y+3.3,-s+5.89-m*.5),V(x-.05,y+3.3,-s+6-m*.5),0x272c34)
       }
       if(j===2){
         o.quad(V(27,0,-s),V(27,0,-s-3),V(27,38,-s-3),V(27,38,-s),0xee7623)
         o.quad(V(27,34,-s+24),V(27,34,-s-34),V(27,37,-s-34),V(27,37,-s+24),0xf5a029)
         o.quad(V(27,16,-s-30),V(27,16,-s-30.2),V(27,34,-s-30.2),V(27,34,-s-30),0x122136)
       }
     }else{
       tower(o,27,-s,r,8,9,6+j%2*3,j,false)
       if(j%2)blossom(o,g,s+9)
     }
   }
 }
 const districts=[kit(district,0),kit(district,1),kit(district,2)]
 const city=new Sheet(patches)
 for(let i=-3;i<3;i++)for(let j=-3;j<3;j++){
  const x=i*pitch,z=j*pitch
  const a=(i+3)*6+j+3
  const region=i===-3&&j<0?districts[0]:i<0&&j===2?districts[1]:i>0&&j>0?districts[2]:null
  // Keep the shop door clear on the east side of an address.
  const setback=addressLot(i,j)?6:0
  place(region||facades[(a*5+3)%6],x+setback,z+pitch,0,64)
  if(setback)city.quad(V(x+10.8,.148,z+11),V(x+17,.148,z+11),V(x+17,.148,z+121),V(x+10.8,.148,z+121),0x354259)
  place(region||facades[(a*3+i+6)%6],x+pitch,z,PI,64)
  place(region||facades[(a+j+6)%6],x,z,-PI*.5,64)
  place(region||facades[(a*5+1)%6],x+pitch,z+pitch,PI*.5,64)
  if(region)continue
  const t=highrise[a%7].clone()
  t.position.set(x+66,0,z+66)
  chunks.push({object:t,x:x+66,z:z+66,range:65})
  // Fill recessed corners so no seams are visible at intersections.
  for(let xx of [16,116])for(let zz of [16,116]){
    let u=x+xx,v=z+zz
    let h=9+(a%4)*2
    tower(city,u,v,r,2.35,2.35,h,a,false)
  }
 }
 const ferris=kit(wheel)
 place(ferris,198,-span-16,.02,116)
 place(ferris,span+16,198,-PI*.5,142)
 // Elevated light rail viaduct and sunken terminal with ruby illuminated edges.
 for(let x=-span;x<=span;x+=pitch){
  const z=pitch
  for(let y of [8.1,9.5]){
    city.quad(V(x-66,y,z+3),V(x+66,y,z+3),V(x+66,y,z-3),V(x-66,y,z-3),0x172237)
  }
  for(let sign of [-1,1]){
    const p=(d,y)=>V(x+d,y,z+3*sign)
    city.quad(p(-66,8.1),p(66,8.1),p(66,9.5),p(-66,9.5),0x35415e)
    city.quad(p(-66,8.2),p(66,8.2),p(66,8.32),p(-66,8.32),0xff8529)
    for(let m of [-42,-15,13,42]){
      city.quad(p(m,8.05),p(m+.5,8.05),V(x+m+.5,8.05,z),V(x+m,8.05,z),0xc7faff)
    }
  }
 }
 const fixed=city.make(opaque)
 if(surfaces){
   surfaces.addCore(fixed.geometry)
   for(const {object} of chunks)surfaces.addCore(object.children[0].geometry,object.position.x,object.position.z,object.rotation.y)
 }
 if(!scene){opaque.dispose();glow.dispose();return null}
 scene.add(fixed)
 const night=new T.Color(0x253360),gold=new T.Color(0xf4a072),blue=new T.Color(0xb0cbe6)
 const storm=new T.Color(0x394561),fogDay=new T.Color(0xbcc5ca),fogNight=new T.Color(0x405570)
 const probe=atmosphereProbe(),weather={value:new T.Vector3(),sun:probe.sun,air:probe.air}
 streetLight(opaque,weather)
 const road=pavement(scene,probe),water=marina(scene,road),exterior=buildExterior(scene,map,surfaces,weather)
 scene.userData.street=road
 const skyMat=skyMaterial(road,weather)
 const sky=new T.Mesh(new T.SphereGeometry(372,22,14),skyMat)
 sky.userData.horizon=true;sky.frustumCulled=false;sky.renderOrder=4;scene.add(sky)
 const bulbs=new T.InstancedMesh(new T.SphereGeometry(.212,7,5),new T.MeshBasicMaterial(),signals.length)
 const signalMatrix=new T.Matrix4(),signalColor=new T.Color()
 bulbs.frustumCulled=false;scene.add(bulbs)
 bulbs.setColorAt(0,signalColor)
 const signalPoint=new T.Vector3(),signalBounds=new T.Sphere(signalPoint,1.15)
 function trafficLights(g,range){
   bulbs.count=0
   for(let i=0;i<signals.length;i++){
    const signal=signals[i]
    if((signal.x-g.x)**2+(signal.z-g.z)**2>range*range)continue
    signalPoint.set(signal.x,6.57,signal.z)
    if(!frustum.intersectsSphere(signalBounds))continue
    const on=lampState(g.shared?.time??g.time,signal.vertical,signal.x,signal.z)
    bulbs.setMatrixAt(bulbs.count,signalMatrix.makeTranslation(signal.x,on===2?5.98:on?6.57:7.16,signal.z))
    bulbs.setColorAt(bulbs.count++,signalColor.setHex(on===2?0x38ffac:on?0xffad15:0xff192a))
   }
   bulbs.instanceMatrix.needsUpdate=bulbs.instanceColor.needsUpdate=true
 }
 // Each street section is part of a shared instance batch. Test bounding
 // spheres for the sectors before they consume any vertex work on the GPU.
 const batches=[],groups=new Map(),frustum=new T.Frustum(),clip=new T.Matrix4()
 for(const chunk of chunks){
   chunk.object.updateMatrixWorld()
   for(const child of chunk.object.children){
     let group=groups.get(child.geometry)
     if(!group){group={material:child.material,geo:child.geometry,sectors:[]};groups.set(child.geometry,group)}
     const bounds=child.geometry.boundingSphere.clone().applyMatrix4(child.matrixWorld)
     if(!child.geometry.boundingBox)child.geometry.computeBoundingBox()
     const box=child.geometry.boundingBox.clone().applyMatrix4(child.matrixWorld)
     group.sectors.push({bounds,box,mat:child.matrixWorld})
   }
 }
 for(const batch of groups.values()){
    const mesh=new T.InstancedMesh(batch.geo,batch.material,batch.sectors.length)
    mesh.frustumCulled=false;mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    batch.mesh=mesh;scene.add(mesh);batches.push(batch)
 }
 return function update(g,camera,q){
   sky.position.copy(camera.position);sky.scale.setScalar(camera.far>900?2.86:1)
   const damp=g.wetness??g.rain
   scene.fog.color.copy(night).lerp(blue,g.day).lerp(gold,g.sunset).lerp(storm,.67*g.rain)
   scene.fog.color.lerp(fogNight,g.mist*(1.-g.day)*.56).lerp(fogDay,g.mist*g.day*.87).addScalar(g.lightning*.12)
   probe.refresh(g,g.shared?.time??g.climate?.time??g.time,scene.fog.color,!q.level)
   road.flash.value=g.lightning
   weather.value.set(g.day,g.sunset,damp)
   road.climate.value.copy(weather.value)
   glow.opacity=(.047+.433*g.lampGain)*(q.level?.98:.72)
   opaque.color.setRGB(1+g.day*.31+g.sunset*.36,1+g.day*.4-g.sunset*.14,1+g.day*.3-g.sunset*.28)
   const vd=q.level===0?174:q.level===1?232:285
   scene.fog.density=(camera.far>900?.00156+.00064*g.rain:(1.22+.49*g.rain)/vd)+.0115*g.mist**3
   const car=g.walking?g.park:g
   const bike=g.vehicle?.shape==='bike'
   road.vehicle.value.set(bike?1.02:2.13,bike?.32:.96,g.vehicleY||0,g.walking||!g.garage?1:0)
   road.driver.value.set(car.x,car.z,sin(car.a),-cos(car.a));road.dimmer.value=scene.fog.density**2
   road.time.value=g.shared?.time??g.time;road.update(camera,q)
   frustum.setFromProjectionMatrix(clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
   let total=exterior(g,camera,q,vd,frustum)
   const downtown=abs(camera.position.x)<vd+span+80&&abs(camera.position.z)<vd+span+80
   for(let i=0;i<batches.length;i++){
     const batch=batches[i],mesh=batch.mesh,sectors=batch.sectors
     mesh.count=0
     if(!downtown){mesh.visible=false;continue}
     const limit=batch.material===glow?vd*.73:vd
     for(let j=0;j<sectors.length;j++){
        const s=sectors[j],b=s.bounds
        if(b.center.distanceToSquared(camera.position)<(limit+b.radius)**2&&frustum.intersectsSphere(b)&&frustum.intersectsBox(s.box))mesh.setMatrixAt(mesh.count++,s.mat)
     }
     mesh.visible=mesh.count>0
     if(mesh.visible){uploadPrefix(mesh.instanceMatrix,mesh.count);total+=mesh.count}
   }
   trafficLights(g,Math.min(vd,140));q.instances=total+bulbs.count
 }
}


// One park kit, with four simultaneous lots at most in a 7×7 road cell
// window. The spillway, pool and lawn share a draw. Only the near tier
// submits small flowers and spray. Nothing is constructed on cell swaps.
import {brushUniforms,updateBrush,brushGLSL} from './foliage-response.js'
import * as T from 'three'
import {gardenLot,ROAD} from './districts.js'
import {cutwayCell,parkLaneMask} from './cutways.js'
const {PI,sin,cos,abs,sqrt,floor}=Math
const tau=2*PI
function randomSource(seed){
 return ()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)>>>8)/16777216
}
// Grain, soft random fields and leaf masks share an uncompressed 64 KiB tile.
export function gardenLeaves(scene){return scene.userData.gardenLeaves??=gardenTile()}
function gardenTile(){
 const random=randomSource(701),a=new Uint8Array(128*128*4)
 for(let i=0;i<a.length;i+=4){a[i]=random()*255;a[i+1]=random()*255;a[i+2]=0;a[i+3]=255}
 for(let i=0;i<1160;i++){
   const angle=random()*tau,r=sqrt(random())*54
   const x=64+cos(angle)*r,y=64+sin(angle)*r,rx=1.5+random()*5,ry=rx*(.23+.49*random())
   const tone=80+random()*175
   for(let v=floor(y-ry);v<y+ry;v++)for(let u=floor(x-rx);u<x+rx;u++){
     if((u-x)**2/rx**2+(v-y)**2/ry**2<1)a[(v*128+u)*4+2]=tone
   }
 }
 // Smooth the low frequency channel, including the two wrapping seams.
 for(let pass=0;pass<3;pass++)for(let i=1;i<a.length;i+=4){
   const j=i>>2,x=j&127,y=j>>7
   a[i]=(a[i]*2+a[(((x+1)&127)+y*128)*4+1]+a[(((x-1)&127)+y*128)*4+1]+a[(i+512)&65535]+a[(i-512)&65535])/6
 }
 const grain=new T.DataTexture(a,128,128)
 grain.wrapS=grain.wrapT=T.RepeatWrapping
 grain.magFilter=T.LinearFilter;grain.minFilter=T.LinearMipMapLinearFilter
 grain.generateMipmaps=true;grain.needsUpdate=true
 return grain
}
const vertexShader=`
 ${brushGLSL}
 attribute vec3 paint,detail;
 attribute float laneBit;
 uniform float clock;
 varying vec3 tint,localP,info;
 varying float depth;
 void main(){
   vec3 p=position;
   float slot=instanceMatrix[3].x*.01+instanceMatrix[3].z*.023;
   if(detail.z>4.5){
     if(laneBit>0.&&mod(floor(floor(detail.z/8.)/laneBit),2.)>0.5){
       gl_Position=vec4(2.,0.,0.,1.);
       return;
     }
     float wind=sin(p.x*.57+p.z*.38+clock*1.82+slot);
     p.x+=detail.y*wind*.097;
     p.y+=detail.y*sin(clock*2.7+p.z+slot)*.05;
   }
   localP=p;
   info=vec3(detail.xy,mod(detail.z,8.));
   tint=paint*paint;
   if(info.z>4.5){
     // Stable seasonal palette per garden. Leaves share the existing alpha atlas.
     float season=fract(sin(floor(slot*22.))*843.68);
     float year=fract(sin(floor(slot*22.)+floor(p.x*.11)+floor(p.z*.16))*54.71);
     float rose=step(tint.g,tint.r);
     vec3 bloom=season<.21?vec3(.58,.395,.118):season<.4?vec3(.52,.49,.73):season<.63?vec3(.103,.28,.084):vec3(.86,.184,.328);
     vec3 shade=season<.42?vec3(.119,.214,.028):vec3(.024,.131,.077);
     tint=mix(mix(tint,shade,.36+.38*year),mix(tint,bloom,.79),rose);
     if(info.z<5.5){
       p.y*=.89+.21*year;
       p.x+=.34*(season-.5)*p.y;
       p.z+=.41*(year-.5)*p.y;
     }
   }
   if(info.z>4.5&&p.y<3.6)p+=foldLeaves(p+instanceMatrix[3].xyz,max(0.,p.y-.14));
   vec4 mv=modelViewMatrix*instanceMatrix*vec4(p,1.);
   depth=-mv.z;
   gl_Position=projectionMatrix*mv;
 }`
const fragmentShader=`
 uniform float clock,fogRate;
 uniform vec3 climate,haze;
 uniform sampler2D grain;
 varying vec3 tint,localP,info;
 varying float depth;
 float repeatLine(float x,float span){return abs(mod(x+span*.5,span)-span*.5);}
 void main(){
   float day=climate.x,sunset=climate.y,wet=climate.z;
   vec3 light=vec3(.23,.31,.54)+day*vec3(.88,.91,.68)+sunset*vec3(.99,.425,.113);
   vec2 p=localP.xz;
   vec3 c=tint*light;
   float k=info.z;
   if(k<.5){
     vec2 uv=vec2(localP.x*.08+p.y*.039,localP.y*.066+p.y*.033);
     vec2 g=texture2D(grain,uv).rg;
     c*=.52+g.y*.65+g.x*.24;
   }else if(k<1.5){
     // Elliptical promenade, orthogonal stone paths and inlaid brass lines.
     float edge=length((p-vec2(81.,65.))*vec2(1.,1.25))-20.;
     float straight=min(abs(p.x-65.),abs(p.y-65.));
     float d=min(straight-3.55,abs(edge-3.55)-3.12);
     vec2 noise=texture2D(grain,p*.091).rg;
     vec2 field=texture2D(grain,p*.0097).rg;
     vec3 turf=mix(vec3(.012,.093,.065),vec3(.104,.275,.071),field.y);
     turf*=.4+noise.x*.4+.79*noise.y;
     float tile=repeatLine(p.y,.92);
     float seam=min(tile,repeatLine(p.x+floor(p.y/.92)*.72,1.44));
     vec3 stone=mix(vec3(.15,.142,.137),vec3(.237,.24,.271),field.y+noise.x*.43);
     stone*=.75+.25*smoothstep(.009,.043,seam);
     stone*=1.-wet*.23;
     float rim=1.-smoothstep(.029,.073,abs(d+.27));
     float lantern=length(vec2(repeatLine(p.x-18.,9.),abs(p.y-65.)-4.4));
     float beam=max(0.,1.-lantern*.201);
     float glint=max(0.,1.-abs(edge)*.161);
     float canopy=1.-smoothstep(1.,5.9,length(vec2(repeatLine(p.x-18.,9.),abs(p.y-65.)-9.)));
     float post=1.-smoothstep(.16,.85,lantern);
     float shadow=1.-smoothstep(.3,1.8,length(vec2(repeatLine(p.x-18.,9.),abs(p.y-65.)-9.)));
     c=mix(turf,stone,1.-smoothstep(-.06,.06,d))*light*(1.-canopy*.56)*(1.-post*.65)*(1.-shadow*.73);
     c+=(vec3(.633,.226,.037)*beam*beam+glint*glint*vec3(.007,.158,.182))*(1.-.71*day);
     c+=vec3(.421,.181,.037)*rim;
   }else if(k<2.5){
     // Flow outwards from the impact below the falls. A stretched reflection
     // breaks into bright flecks as each wavefront crosses the sight line.
     vec2 v=p-vec2(90.,65.);
     float r=length(v*vec2(1.15,.57));
     float shore=length((p-vec2(81.,65.))*vec2(1.,1.25));
     vec2 f=texture2D(grain,p*vec2(.065,.023)+vec2(clock*.075,.023*clock)).rg;
     vec2 w=texture2D(grain,p*vec2(.017,.039)-vec2(.053*clock,.009*clock)).rg;
     float ripple=.5+.5*sin(5.3*r-clock*9.5+f.y*6.+w.x*2.);
     float stripe=1.-smoothstep(.1,.69,abs(.064*v.y+(f.x+w.y-1.)*.39));
     float boil=1.-smoothstep(0.,8.,r+2.81*(f.x-.5));
     float shoreFoam=smoothstep(19.12,19.98,shore+f.y-.5);
     c=mix(vec3(.004,.044,.086),vec3(.007,.359,.332),f.y*.46+w.y*.23+stripe*.24);
     c+=vec3(.064,.41,.53)*stripe*(.128+f.x*.36+ripple*.33);
     c+=vec3(.6,.98,1.)*(boil*(ripple*.35+.31*f.x+.32)+shoreFoam*.48+smoothstep(.93,1.,ripple)*.35*f.x);
     c+=day*vec3(.036,.12,.104)+sunset*vec3(.197,.076,.035)*stripe;
   }else if(k<3.5){
     vec2 uv=info.xy;
     float y=localP.y;
     float t=clock*(1.+.17*wet);
     float x=p.y+.069*sin(y*1.4+t);
     vec2 streak=texture2D(grain,vec2(x*.066,y*.008+t*.126)).rg;
     vec2 fine=texture2D(grain,vec2(x*.155,y*.017+t*.227)).rg;
     float stream=texture2D(grain,vec2(x*.025,.5)).r;
     float fringe=abs(uv.x*2.-1.);
     if(fringe>.89+.13*streak.g+.052*stream)discard;
     float lace=.068+.39*streak.x+.31*fine.y+.207*stream+.136*sin(22.*x+uv.y*3.);
     float crest=pow(abs(uv.y*2.-1.),5.);
     c=mix(vec3(.006,.147,.224),tint,clamp(lace,0.,1.));
     c+=vec3(.12,.32,.39)*(crest+.36*fine.x);
     c+=day*vec3(.17,.095,.037);
   }else if(k<4.5){
     c=tint*(1.79-.67*day);
   }else if(k<5.5){
     vec3 sampleLeaf=texture2D(grain,info.xy).rgb;
     vec2 branch=texture2D(grain,info.xy*3.75+localP.xz*.031).rg;
     float leaf=sampleLeaf.b;
     float edge=length(info.xy-.5)*2.;
     if(leaf<.125+branch.y*.19+smoothstep(.63,.95,edge)*.233)discard;
     float crown=(.23+leaf*.94)*(.49+branch.x*.41+sampleLeaf.g*.59);
     crown*=.59+.52*info.y+.26*max(0.,info.x+info.y-1.);
     crown*=1.-.2*wet;
     vec3 key=light+vec3(.141,.026,.071)*max(0.,1.-abs(p.y-65.)*.067);
     c=tint*crown*(.38+.76*info.y)*key;
   }else{
     vec2 rib=texture2D(grain,localP.xz*.113+localP.y*vec2(.076,.24)).rg;
     c*=.26+info.y*.64+rib.x*.23+rib.y*.48;
   }
   float fog=1.-exp(-depth*depth*fogRate);
   gl_FragColor=vec4(mix(c,haze,fog),1.);
   #include <colorspace_fragment>
 }`
export function parkKit(){
 const props=[],random=randomSource(7262)
 const data=new Float32Array(56000*9)
 let ptr=0
 function vertex(p,tint,lum,k,u,v){
   data[ptr++]=p[0];data[ptr++]=p[1];data[ptr++]=p[2]
   data[ptr++]=(tint>>16)*lum/255;data[ptr++]=((tint>>8)&255)*lum/255;data[ptr++]=(tint&255)*lum/255
   data[ptr++]=u;data[ptr++]=v;data[ptr++]=k
 }
 function quad(a,b,c,d,tint,lum=1,k=0,y0=0,y1=1){
   vertex(a,tint,lum,k,0,y0);vertex(b,tint,lum,k,1,y0);vertex(c,tint,lum,k,1,y1)
   vertex(a,tint,lum,k,0,y0);vertex(c,tint,lum,k,1,y1);vertex(d,tint,lum,k,0,y1)
 }
 function face(a,b,c,tint,lum,k=0){
   vertex(a,tint,lum,k,0,0);vertex(b,tint,lum,k,1,0);vertex(c,tint,lum,k,.5,1)
 }
 // Tapered, faceted columns for basalt, trunks and lantern housings.
 function column(x,y,z,w,d,h,tint,k=0,n=6,top=.79,rough=.12,leanX=0,leanZ=0){
   const angle=random(),first=[x+leanX,y+h,z+leanZ]
   let low,high,a,b
   for(let i=0;i<=n;i++){
     const u=angle+tau*i/n,s=sin(u),c=cos(u)
     if(i<n){
       const f=1+rough*(random()-.5)
       a=[x+w*s*f,y,z+d*c*f];b=[x+leanX+w*s*top*f,y+h*(1+rough*(random()-.5)),z+leanZ+d*c*top*f]
     }else{a=start;b=end}
     if(i){
       const L=k===4?1:.65+.17*cos(u)+.16*sin(-u)+.065*random()
       quad(low,a,b,high,tint,L,k)
       face(high,b,first,tint,k===4?1:.97,k)
     }else{var start=a,end=b}
     low=a;high=b
   }
 }
 function sprayLeaf(x,y,z,w,h,angle,tint){
   const dx=cos(angle)*w,dz=sin(angle)*w
   quad([x-dx,y,z-dz],[x+dx,y,z+dz],[x+dx,y+h,z+dz],[x-dx,y+h,z-dz],tint,1,5)
 }
 function grove(x,z,scale,rose=false){
   props.push({x,z,y:.12,r:.323*scale,h:4*scale,type:'wood'})
   const h=scale*(4.1+random()*1.65)
   column(x,.12,z,.35*scale,.34*scale,h,0x6b4754,0,6,.52,.04,.45,.21)
   for(let i=0;i<7;i++){
     const a=i*2.4,u=1.4+random()*1.3,r=scale*u
     const dx=r*sin(a),dz=r*cos(a),y=h+scale*(.29+random()*1.32+(2.7-u)*1.4)
     column(x+.19,h*.57,z+.11,.19*scale,.16*scale,y-h*.57,0x59404e,0,4,.35,.04,dx,dz)
     const tint=rose?(i%2?0xf77ea9:0xffadc4):i%2?0x52b781:0x7aaf58
     for(let j=0;j<2;j++)sprayLeaf(x+dx,y-1.82*scale,z+dz,(2.45+random())*scale,scale*5.2,a+j*PI*.5,tint)
   }
 }
 function fern(x,y,z,size){
   for(let i=0;i<9;i++){
     const a=i*2.4,r=size*(.54+.68*random()),s=sin(a),c=cos(a)
     const base=[x,y,z],u=[x+r*(s*.46-c*.14),y+r*.63,z+r*(c*.46+s*.14)]
     const v=[x+r*(s*.46+c*.14),y+r*.57,z+r*(c*.46-s*.14)],tip=[x+s*r,y+r*(.43+random()*.47),z+c*r]
     face(base,u,tip,0x66bd6b,.71+random()*.15,6)
     face(base,v,tip,0x4baf65,.91,6)
   }
 }
 function lantern(x,z){
   props.push({x,z,y:.16,r:.28,h:1.62,type:'stone'})
   column(x,.16,z,.28,.28,.79,0x8e7564,0,6,.78,0)
   column(x,.91,z,.37,.37,.119,0xc98756,0,6,.94,0)
   column(x,1.02,z,.231,.231,.44,0xffc173,4,6,1,0)
   column(x,1.46,z,.379,.379,.27,0x8a624a,0,6,.16,0)
 }
 function cascade(x,z,w,top,bottom,drop,tint){
   // Outward velocity is approximately constant, height falls quadratically.
   for(let i=0;i<9;i++){
     const a=i/9,b=(i+1)/9,px=x-drop*a,qx=x-drop*b
     const py=top+(bottom-top)*a*a,qy=top+(bottom-top)*b*b
     const r=w*(1+a*.17),s=w*(1+b*.17)
     quad([px,py,z-r],[px,py,z+r],[qx,qy,z+s],[qx,qy,z-s],tint,1,3,a,b)
   }
 }
 quad([11,.154,11],[121,.154,11],[121,.154,121],[11,.154,121],0xffffff,1,1)
 for(let i=0;i<80;i++){
   const a=i*tau/80,b=(i+1)*tau/80
   face([81,.178,65],[81+20*sin(a),.178,65+16*cos(a)],[81+20*sin(b),.178,65+16*cos(b)],0xffffff,1,2)
 }
 // Basalt amphitheatre. Keep hard scenery within the water collision zone.
 for(let i=0;i<26;i++){
   const z=51+i*1.12,h=6+9.4*sin(PI*i/26)+random()*5
   column(105+random()*3,.12,z,3.3,2.64,h,0x867881,0,7,.71,.146)
   column(104+random()*2,h*.83,z,2.1,2.5,h*.16,0x65935d,0,6,.76,.25)
   column(99+random()*3,.12,z,3.7,2.1,h*.55,0x697183,0,6,.66,.09)
 }
 for(let i=0;i<16;i++){
   const z=51+i*1.85,h=1+random()*2.7
   column(92.7+random()*4,.12,z,3.05,2.56,h,0x5d5560,0,6,.69,.25)
 }
 column(102,.12,65,5,7,12.7,0x8c8193,0,7,.94,.025)
 column(98.1,.12,65,3.65,7.4,5.81,0x82707b,0,7,1,.022)
 cascade(99,65,5.63,13.27,5.74,5.57,0x9af9ff)
 cascade(94.65,65,6.5,6.24,.04,5.28,0x96f5ef)
 for(let j=-1;j<=1;j+=2){
   cascade(100,65+j*9.6,1.64,8.35,.1,6.84,0x64dfff)
   column(102.5,.1,65+j*9.6,4.6,3,8.11,0x7f747e,0,7,.97,.02)
   for(let i=0;i<5;i++){
     const x=18+i*9
     lantern(x,65+j*4.42)
     grove(x,65+j*9,1+(i%2)*.17,i%2===0)
   }
   for(let i=0;i<8;i++){
     const z=65+j*(15+i*5.75)
     if(i%2)lantern(60.58,z)
     else lantern(69.42,z)
   }
   for(let i=0;i<9;i++){
     const x=17+i*11.9,z=65+j*(40+random()*7)
     if(i!==4)grove(x,z,1.49+random()*.45,i%3===1)
   }
   for(let i=0;i<4;i++)grove(107-2*i,65+j*(20+4*i),1.03+random()*.28)
 }
 // Tall blades, broken shore, low rock planters, reflected amber lights.
 for(let i=0;i<48;i++){
   const a=tau*i/48
   if(sin(a)>.42)continue
   const x=81+19.89*sin(a),z=65+15.78*cos(a)
   column(x,.12,z,.96+random()*.71,.87+random()*.6,.18+.48*random(),0x676775,0,5,.59,.28)
   if(i%7===0)lantern(x+1.3*sin(a),z+1.3*cos(a))
 }
 const coarse=ptr
 function verge(start,x,z,margin){
   const mask=parkLaneMask(x,z,margin)
   props.push({x,z,y:.148,r:margin*.78,h:margin,type:'brush',mask})
   if(mask)for(let i=start+8;i<ptr;i+=9)data[i]+=8*mask
 }
 for(let j=-1;j<=1;j+=2){
   for(let i=0;i<44;i++){
     const start=ptr,x=15+i*.92,z=65+j*(5.68+random()*.59)
     fern(x,.148,z,.81+random()*.63)
     const tint=i%8<4?0xf65386:0xffbc53
     sprayLeaf(x,.32,z,.86,.84+random()*.45,1.2+i*.37,tint)
     sprayLeaf(x,.32,z,.86,.83+random()*.46,2.77+i*.37,tint)
     verge(start,x,z,1.1)
   }
   for(let i=0;i<50;i++){
     const x=17+random()*96,z=65+j*(21+random()*31)
     if(abs(x-65)<5)continue
     const start=ptr
     fern(x,.15,z,1.24+random()*2.46)
     sprayLeaf(x,.18,z,1.79,2.3,i*2.4,0x5eaf73)
     verge(start,x,z,2.3)
   }
   for(let i=0;i<12;i++){
     const z=65+j*(7+i*.72)
     fern(93+random()*3,1.9,z,3.45)
     fern(101+random()*2,7.28,z,2.85)
   }
 }
 if(ptr>data.length)throw RangeError('Garden vertex budget exceeded')
 const geometry=new T.BufferGeometry()
 geometry.userData.props=props
 const packed=new T.InterleavedBuffer(data.slice(0,ptr),9)
 geometry.setAttribute('position',new T.InterleavedBufferAttribute(packed,3,0))
 geometry.setAttribute('paint',new T.InterleavedBufferAttribute(packed,3,3))
 geometry.setAttribute('detail',new T.InterleavedBufferAttribute(packed,3,6))
 return {geometry,coarse:coarse/9,full:ptr/9}
}
// View-facing mist, lit droplets and petals each have a lifetime determined
// by a fixed vertex seed. No particle position uploads or simulated emitters.
function atmosphere(){
 const random=randomSource(228),v=new Float32Array(310*6*3)
 let count=0
 for(let i=0;i<310;i++){
   const idx=i+random()
   for(let j=0;j<6;j++){
     v[count++]=j===0||j===3||j===5?-1:1
     v[count++]=j===0||j===1||j===3?-1:1
     v[count++]=idx
   }
 }
 return new T.BufferGeometry().setAttribute('position',new T.BufferAttribute(v,3))
}
const vaporVertex=`
 uniform float clock;
 varying vec2 offset;
 varying vec4 tone;
 void main(){
   float id=position.z,s=fract(id),k=fract(id*.317),j=fract(id*.7386);
   float t=fract(clock*(id<36.? .44 : 1.18)+s);
   float radius=id<36.?1.8+2.4*t:.027+.072*k;
   vec3 p=vec3(89.-t*5.*k,.26+4.*t*(1.-t)*(.37+j*1.85),65.+15.*(j-.5));
   if(mod(floor(id),3.)<.5)p+=vec3(4.,6.,0.);
   tone=vec4(.39,.91,1.,(id<36.? .076:.72)*sin(t*3.14159));
   if(id>214.){
     t=fract(clock*.168+s);
     p=vec3(15.+39.*k+cos(clock+id)*1.2,.25+(1.-t)*7.,65.+(j-.5)*23.+sin(2.*clock+id));
     tone=vec4(1.,.239,.46,.77*sin(3.14159*t));radius=.043+.082*k;
   }
   if(id>300.){
     p=vec3(18.+mod(floor(id),5.)*9.,1.24,65.+(id<305.?-4.42:4.42));
     tone=vec4(1.,.342,.073,.33);
     radius=1.4;
   }
   offset=position.xy;
   vec4 mv=modelViewMatrix*instanceMatrix*vec4(p,1.);
   mv.xy+=radius*offset;
   if(id>300.)mv.z+=.32;
   gl_Position=projectionMatrix*mv;
 }`
const vaporFragment=`
 varying vec2 offset;
 varying vec4 tone;
 void main(){
   float q=max(0.,1.-dot(offset,offset));
   gl_FragColor=vec4(tone.rgb,q*q*tone.a);
   #include <colorspace_fragment>
 }`
export function gardens(scene,surfaces){
 const kit=parkKit(),grain=gardenLeaves(scene)
 const laneBit=new T.InstancedBufferAttribute(new Float32Array(5),1)
 kit.geometry.setAttribute('laneBit',laneBit)
 surfaces?.register('park',0,kit.geometry)
 const uniforms={...brushUniforms(),clock:{value:0},fogRate:{value:0},climate:{value:new T.Vector3()},haze:{value:scene.fog?.color||new T.Color(0x263867)},grain:{value:grain}}
 const material=new T.ShaderMaterial({uniforms,vertexShader,fragmentShader,side:T.DoubleSide})
 const mist=new T.ShaderMaterial({uniforms,vertexShader:vaporVertex,fragmentShader:vaporFragment,transparent:true,depthWrite:false,blending:T.AdditiveBlending})
 const solid=new T.InstancedMesh(kit.geometry,material,5),spray=new T.InstancedMesh(atmosphere(),mist,5)
 solid.name='Botanical gardens';spray.name='Spillway mist'
 solid.frustumCulled=spray.frustumCulled=solid.visible=spray.visible=false
 solid.count=spray.count=0
 scene.add(solid,spray)
 const frustum=new T.Frustum(),transform=new T.Matrix4(),sphere=new T.Sphere(new T.Vector3(),80)
 let closed=false
 function update(g,camera,q){
   if(closed)return
   const quality=g.cpuPressure>1?0:q.level
   const x=camera.position.x,z=camera.position.z
   const cx=floor(x/ROAD),cz=floor(z/ROAD)
   const limit=quality===0?233:quality===1?291:342
   let leaves=false
   solid.count=spray.count=0
   frustum.setFromProjectionMatrix(transform.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
   for(let i=cx-3;i<=cx+3;i++)for(let j=cz-3;j<=cz+3;j++){
     if(!gardenLot(i,j))continue
     const ax=i*ROAD,az=j*ROAD
     sphere.center.set(ax+66,8,az+66)
     const d=sphere.center.distanceToSquared(camera.position)
     if(d>limit*limit||!frustum.intersectsSphere(sphere))continue
     transform.makeTranslation(ax,0,az)
     const lane=cutwayCell(i,j)
     laneBit.setX(solid.count,lane?1<<lane.k:0)
     solid.setMatrixAt(solid.count++,transform)
     if(d<(quality===0?73:132)**2){
       leaves=true
       if(quality!==0)spray.setMatrixAt(spray.count++,transform)
     }
   }
   solid.visible=solid.count>0;spray.visible=spray.count>0
   if(!solid.visible)return
   updateBrush(uniforms,g)
   uniforms.clock.value=g.time
   laneBit.needsUpdate=true
   uniforms.climate.value.set(g.day,g.sunset,g.rain)
   uniforms.fogRate.value=(scene.fog?.density||.006)**2
   solid.instanceMatrix.needsUpdate=true
   kit.geometry.setDrawRange(0,leaves?kit.full:kit.coarse)
   if(spray.visible){
     spray.instanceMatrix.needsUpdate=true
     spray.geometry.setDrawRange(0,quality===1?720:1860)
   }
   q.instances+=solid.count+spray.count
 }
 function dispose(){
   if(closed)return
   closed=true
   scene.remove(solid,spray)
   solid.dispose();spray.dispose()
   material.dispose();mist.dispose();grain.dispose();delete scene.userData.gardenLeaves
   solid.geometry.dispose();spray.geometry.dispose()
 }
 return {update,dispose}
}

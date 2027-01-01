import {complexionGLSL} from './complexion.js'
import {inflateSync} from 'three/addons/libs/fflate.module.js'
import {garmentGLSL} from './garment.js'
import * as T from 'three'
import {poseWalker} from './gait.js'
import {meshData,colors} from './drivers-asset.js'
// Decode once, independent of the active wardrobe or the number of actors.
export function decodeCast(asset){
 const raw=atob(asset),stream=new Uint8Array(raw.length)
 for(let i=0;i<raw.length;i++)stream[i]=raw.charCodeAt(i)
 const block=inflateSync(stream)
 const header=new DataView(block.buffer,block.byteOffset,block.length)
 const n=header.getUint32(0,true),m=3*header.getUint32(4,true),start=8+n*16
 if(!n||n>=65536||block.length!==start+m*2)throw Error('Bad cast buffer')
 const bytes=new Uint8Array(block.length)
 bytes.set(block.subarray(0,8))
 let p=8
 for(let j=0;j<16;j++){
   let sum=0
   for(let k=8+j;k<start;k+=16)bytes[k]=sum+=block[p++]
 }
 const idx=new Uint16Array(bytes.buffer,start,m)
 let sum=0
 for(let i=0;i<m;i++)idx[i]=sum=(sum+block[start+i]+(block[start+m+i]<<8))&65535
 return bytes
}
let shared
// All instances share a vertex store and a single element store. Each view
// selects a contiguous index range. Hidden clothes never enter the shader.
function geometry(){
 if(shared)return shared
 const bytes=decodeCast(meshData)
 const n=new Uint32Array(bytes.buffer,0,2),count=n[0],offset=8+count*16
 const packed16=new T.InterleavedBuffer(new Int16Array(bytes.buffer,8,count*8),8)
 const packed8=new T.InterleavedBuffer(new Int8Array(bytes.buffer,8,count*16),16)
 const pos=new T.InterleavedBufferAttribute(packed16,3,0,true),normal=new T.InterleavedBufferAttribute(packed8,3,6,true)
 const part=new T.InterleavedBufferAttribute(packed8,3,9,false),detail=new T.InterleavedBufferAttribute(packed8,4,12,false)
 const indices=new Uint16Array(bytes.buffer,offset,n[1]*3),buckets=Array.from({length:13},()=>[])
 for(let i=0;i<indices.length;i+=3){
   const off=8+indices[i]*16
   // Keep the three-dimensional iris islands for Blender. In game use
   // an analytic cornea so the pupil cannot slide outside the lid.
   const ink=bytes[off+10]
   if(bytes[off+9]===1&&(ink>=22||(ink===7&&bytes[off+15]===129)))continue
   buckets[bytes[off+11]].push(indices[i],indices[i+1],indices[i+2])
 }
 const pieces=[]
 let total=0
 for(let outfit=0;outfit<3;outfit++)for(let groom=0;groom<5;groom++){
   const parts=[buckets[0],buckets[10+outfit],buckets[groom===4?1:groom+2]]
   if(groom===1)parts.push(buckets[6])
   for(const list of parts)total+=list.length
   pieces.push(parts)
 }
 const index=new T.BufferAttribute(new Uint16Array(total),1)
 let cursor=0
 shared=pieces.map(parts=>{
   const start=cursor
   // Material ranges share all packed vertex data and one index allocation.
   const ranges=[[],[],[]]
   for(const list of parts)for(let j=0;j<list.length;j+=3){
     const ink=bytes[8+16*list[j]+10]
     ranges[ink===1||ink===19||ink===10?1:ink===2||ink===17||ink===18?2:0].push(list[j],list[j+1],list[j+2])
   }
   const geo=new T.BufferGeometry()
   geo.setAttribute('position',pos);geo.setAttribute('normal',normal)
   geo.setAttribute('part',part);geo.setAttribute('traits',detail)
   ranges.forEach((list,i)=>{
     if(list.length)geo.addGroup(cursor,list.length,i)
     index.array.set(list,cursor);cursor+=list.length
   })
   geo.setIndex(index);geo.setDrawRange(start,cursor-start)
   geo.boundingSphere=new T.Sphere(new T.Vector3(0,.9,0),1.45)
   return geo
 })
 return shared
}
const vertexShader=`
 attribute vec3 part;
 attribute vec4 traits;
 uniform mat4 bones[13];
 uniform vec3 palette[25];
 uniform vec4 motion,condition;
 uniform vec4 shape;
 varying vec3 albedo,vN,vEye;
 varying vec4 surface;
 varying vec4 region;
 uniform float visor;
 void main(){
  mat4 joint=bones[int(part.x)];
  vec3 p=position*1.02396875;
  float ink=part.y;
  float ao=traits.x/96.;
  float skin=float(ink==1.||ink==19.||ink==10.);
  float strands=float(ink==2.||ink==17.||ink==18.);
  float spec=ink==24.?1.:(ink==12.?.53:ink==22.||ink==23.?.43:.06);
  albedo=palette[int(ink)];
  float fat=condition.x-.42,muscle=condition.y-.25;
  if(part.x==0.||part.x==12.){
    float chest=smoothstep(.09,.36,p.y);
    p.x*=1.+fat*(.38-.21*chest)+muscle*(.06+.24*chest);
    p.z*=1.+fat*(.49-.25*chest)+muscle*.17;
    p.x+=motion.w*.0025*chest;
    float hem=(1.-smoothstep(.04,.24,p.y))*(1.-skin);
    p.z+=hem*.008*motion.w*sin(p.x*27.+shape.y);
    p.y+=hem*.004*abs(motion.w)*cos(22.*p.x);
  }else if(part.x>=2.&&part.x<=9.){
    float bulge=sin(3.14159*clamp(abs(p.y)/((part.x<6.)?.33:.44),0.,1.));
    p.xz*=1.+.14*fat+muscle*(.08+.33*bulge);
  }else if(part.x==1.){
    p.x*=1.+.115*fat;
    p.x+=strands*motion.w*.009*smoothstep(.023,.098,p.y);
    p.y-=.000043*condition.z*traits.y;
  }
  region=vec4(p,part.x);
  if(part.x==1.){
   if(traits.w<0.)p.x+=motion.y;
   p.y+=traits.y*motion.x*.0001;
   p.z-=traits.y*motion.x*.000022;
   p.x+=traits.z*motion.w*.00018;
   p.y+=max(0.,traits.w)*motion.z*.00004;
   float jawOpen=motion.z*smoothstep(.062,.089,-p.y);
   p.y-=jawOpen*.0038;
   if(ink==19.)p.y-=motion.z*.0037;
   float arch=1.-smoothstep(.006,.021,abs(p.y-.015));
   p.y+=arch*(.0013*shape.x+.00048*sign(p.x)*shape.y+.0009*motion.z);
   if(ink==1.&&p.y>.004&&p.z<-.042)p.y+=arch*.0005*shape.x;
   p.z+=.005*shape.x*(1.-smoothstep(.006,.033,abs(p.y+.034)))*(1.-smoothstep(.004,.027,abs(p.x)));
   p.x*=1.+.047*shape.z*(1.-smoothstep(.012,.04,abs(p.y+.059)));
   p.x*=1.+.028*(1.-smoothstep(.01,.042,abs(p.y+.024)));
   p.y-=.0023*(1.-shape.x)*smoothstep(.055,.076,-p.y);
   float jaw=smoothstep(.018,.115,-p.y);
   p.x*=1.+jaw*(.055-.16*shape.x)+shape.z*.043;
   p.x*=1.05;p.y*=1.035-shape.x*.045;
   p.z*=1.-shape.x*.034+shape.y*.054;
   if(p.z<-.024&&ink==1.){
     float cheek=smoothstep(.012,.049,abs(p.x))*(1.-smoothstep(.004,.035,abs(p.y+.032)));
     albedo*=vec3(1.+cheek*.08,1.-cheek*.096,1.-cheek*.075);
     float beard=smoothstep(.046,.103,-p.y+abs(p.x)*.41)*shape.w;
     albedo*=1.-.19*beard;
     float temple=smoothstep(.047,.074,abs(p.x));
     float eye=length((vec2(abs(p.x),p.y)-vec2(.033,.005))*vec2(36.,44.));
     float socket=1.-smoothstep(.35,1.1,eye);
     float nose=smoothstep(.093,.123,-p.z);
     albedo*=1.-.25*socket-.09*temple;
     p.y+=.00165*motion.z*cheek+.0008*motion.x*socket;
     p.y-=.0026*condition.z*arch*temple;
     albedo*=vec3(1.+nose*.042,1.-nose*.06,1.-nose*.065);
     ao*=1.-(.14+.36*visor)*smoothstep(-.03,.05,p.y);
     ao*=1.-.34*smoothstep(.081,.126,-p.y);
     // Stable in bone space, so short beard and cheek grain follow the jaw.
     region.w=1.+beard*.49;
   }
  }
  if(part.x==2.||part.x==3.){
    float shoulder=smoothstep(-.22,.003,p.y);
    p.x*=1.-.12*shoulder;
    p.y-=.021*shoulder;
    p.x+=(part.x==2.?1.:-1.)*(.012+.006*shape.x)*shoulder;
    ao*=.76+.24*smoothstep(-.042,.043,(part.x==2.?-1.:1.)*p.x);
  }
  if(part.x==0.){
    if(ink==1.)ao*=.42+.32*smoothstep(.44,.58,p.y);
    float arm=smoothstep(.14,.19,abs(p.x))*(1.-smoothstep(.34,.43,p.y));
    ao*=1.-.25*arm-.19*smoothstep(.32,.48,p.y)*(1.-smoothstep(.03,.16,abs(p.x)));
  }
  if(part.x==0.)ao*=.72+.28*smoothstep(.025,.23,p.y);
  if(part.x>=6.&&part.x<10.)ao*=.68+.32*smoothstep(.0,.06,abs(p.x));
  vec4 at=modelViewMatrix*joint*vec4(p,1.);
  gl_Position=projectionMatrix*at;
  // World-space light is stable as the camera orbits.
  vN=(normalMatrix*mat3(joint)*normal)*mat3(viewMatrix);
  vEye=-at.xyz*mat3(viewMatrix);albedo*=ao;
  surface=vec4(skin,strands,spec,ink);
 }`
const fragmentShader=`
 varying vec3 albedo,vN,vEye;
 varying vec4 surface,region;
 uniform float daylight;
 uniform vec4 condition;
 float sat(float x){return clamp(x,0.,1.);}
 float grain(vec3 p){
   p=fract(floor(p)*vec3(.1031,.11369,.13787));
   p+=dot(p,p.yzx+19.19);
   return fract((p.x+p.y)*p.z);
 }
 ${garmentGLSL}
 ${complexionGLSL}
 void main(){
  vec3 n=normalize(vN),eye=normalize(vEye);
  float portrait=1.-smoothstep(1.5,4.5,dot(vEye,vEye));
  vec3 keyVec=normalize(vec3(-.52,.76,-.45));
  vec3 fill=normalize(vec3(-.47,.57,1.12)*mat3(viewMatrix));
  vec3 light=normalize(mix(keyVec,fill,.85*portrait)),halfway=normalize(eye+light);
  float NdotL=dot(n,light),NdotV=sat(dot(n,eye)),NdotH=sat(dot(n,halfway));
  float rim=1.-NdotV;rim*=rim;
  float key=sat(.89*NdotL+.11),sky=n.y*.5+.5;
  float range2=dot(vEye,vEye),nearDetail=1.-smoothstep(8.,42.,range2);
  float pixel=length(fwidth(region.xyz));
  vec3 base=albedo;
  float sheen=.004,sharpness=18.;
  vec3 keyColor=mix(vec3(.77,.565,.41),vec3(1.12,.98,.84),daylight);
  vec3 upper=mix(vec3(.23,.31,.47),vec3(.48,.59,.73),daylight);
  vec3 lower=mix(vec3(.089,.063,.09),vec3(.19,.133,.116),daylight);
  vec3 diffuse=mix(lower,upper,sky);
  diffuse+=vec3(.132,.144,.17)*portrait;
  keyColor+=vec3(.18,.22,.26)*portrait;
  float edge=sat(dot(n,vec3(.62,.47,.63)));edge*=edge;
  vec3 rimLight=mix(vec3(.135,.32,.49),vec3(.22,.29,.38),daylight)*edge;
  if(abs(region.w-1.)<.01&&abs(surface.w-16.)<.1){
    gl_FragColor=vec4(cornea(region.xyz,eye,diffuse+keyColor*key),1.);
    #include <colorspace_fragment>
    return;
  }
  if(surface.x>.5){
    // Wrapped red light at the terminator approximates skin scattering.
    float soft=sat((NdotL+.42)/1.42);
    diffuse+=keyColor*mix(vec3(key),vec3(soft),vec3(.85,.62,.46));
    sheen=surface.w==19.||surface.w==10.?.071:.033;
    sharpness=surface.w==19.?38.:21.;
    if(nearDetail>.01&&region.w>.9&&region.w<1.5){
      complexion(base,sheen,sharpness,region.xyz,pixel*1000.,surface.w,(region.w-1.)*2.);
    }
  
    if(region.w<.01){
      base*=.46+.54*smoothstep(.12,.39,abs(region.x)*3.+region.y-.32);
    }
    if(region.w>.95&&region.w<1.5){
      float jaw=smoothstep(.069,.113,-region.y);
      float capShadow=(1.-smoothstep(-.04,.07,-region.y))*visor;
      float hairShadow=smoothstep(.013,.067,region.y);
      diffuse*=1.-.28*jaw-.29*capShadow-.30*hairShadow;
      diffuse+=vec3(.039,.082,.119)*max(0.,dot(n,vec3(.81,.35,-.45)));
      rimLight+=vec3(.25,.092,.061)*sat(dot(n,vec3(-.87,.08,.42)));
      sheen*=1.-.8*capShadow-.7*jaw;
    }
    if(nearDetail>.01 && region.w>=4. && region.w<=5.)handFinish(base,sheen,region,nearDetail,pixel);
    if(region.w>.95&&region.w<1.5){
      vec2 q=(vec2(abs(region.x),region.y)-vec2(.035,-.013))*vec2(42.,106.);
      base*=1.-condition.z*(.05+.37*exp(-dot(q,q))*step(region.z,-.025));
      sheen+=condition.w*.128;
      sharpness+=condition.w*26.;
    }
    rimLight*=.42;
    if(region.w>=.95&&region.w<=1.5)diffuse+=vec3(.065,.064,.067)*portrait;
  }else if(surface.y>.5){
    // Satin highlight along the locks, much dimmer on brows.
    float lock=smoothstep(.018,.077,region.y)+smoothstep(.04,.085,region.z);
    float gloss=sat(lock);
    float fiber=region.x*1600.-region.z*582.+region.y*271.;
    float tuft=sin(37.*region.z+region.x*51.+region.y*19.);
    float filament=.8+(.17*sin(fiber+tuft*15.)+.09*sin(2.68*fiber+tuft*8.))*(1.-smoothstep(.001,.005,pixel));
    float glint=sat(1.-4.*abs(halfway.y*.56-.44*n.y+tuft*.05));
    base*=1.+tuft*.14;
    base+=gloss*glint*glint*filament*vec3(.011,.01,.009);
    diffuse+=keyColor*(.21+.71*key);
    sheen=.003+.044*gloss*filament;
    sharpness=31.;
    rimLight*=.19+.62*gloss;
    base*=1.+(filament-.84)*nearDetail;
  }else if(surface.z>.4||surface.w==16.){
    diffuse+=keyColor*key;
    sheen=surface.z>.51?.16:.05;
    sharpness=surface.z>.5?72.:46.;
    if(surface.w>=16.)diffuse*=.68;
  }else{
    diffuse+=keyColor*key;
    float fabric=float(surface.w<7.||surface.w==14.||surface.w==15.);
    if(nearDetail>.01)tailor(base,sheen,sharpness,region,surface.w,nearDetail,pixel);
    sheen+=.012*fabric;
    rimLight*=.27;
  }
  vec3 c=base*diffuse+rimLight*(.12*rim+.23*base);
  c+=keyColor*(pow(NdotH,sharpness)*sheen*(.26+.74*key));
  c+=base*rim*(.075+.12*sky);
  float backlight=pow(sat(1.-NdotV),3.)*sat(dot(n,vec3(.71,.51,.37)*mat3(viewMatrix)));
  c+=vec3(.11,.196,.26)*portrait*backlight;
  if(surface.z>.91)c+=vec3(.64);
  gl_FragColor=vec4(c,1.);
  #include <colorspace_fragment>
 }`
const down=new T.Vector3(0,-1,0)
export function dressedModel(scene,hero=false){
 const matrices=new Float32Array(13*16),palette=colors.map(c=>new T.Color(c)),look=new T.Vector4(),motion=new T.Vector4(),views=geometry()
 const u={condition:{value:new T.Vector4(.42,.25,0,0)},visor:{value:0},bones:{value:matrices},palette:{value:palette},motion:{value:motion},shape:{value:look},daylight:{value:0}}
 const mat=new T.ShaderMaterial({uniforms:u,vertexShader,fragmentShader})
 const materials=hero?[mat,...[1,2].map(stencilRef=>new T.ShaderMaterial({uniforms:u,vertexShader,fragmentShader,
   stencilWrite:true,stencilRef,stencilFunc:T.AlwaysStencilFunc,stencilZPass:T.ReplaceStencilOp}))]:mat
 const mesh=new T.Mesh(views[0],materials)
 function lifestyle(b,rain=0){if(b)u.condition.value.set(b.weight,b.muscle,b.fatigue,Math.max(b.sweat,rain||0))}
 mesh.frustumCulled=false;mesh.visible=false;scene.add(mesh)
 const tmp=new T.Matrix4(),rot=new T.Quaternion(),vec=new T.Vector3(),scale=new T.Vector3(),euler=new T.Euler()
 function local(id,x,y,z,pitch=0,yaw=0,roll=0,width=1){
   rot.setFromEuler(euler.set(pitch,yaw,roll,'YXZ'))
   tmp.compose(vec.set(x,y,z),rot,scale.set(width,1,1)).toArray(matrices,16*id)
 }
 function link(id,start,end,length){
   vec.subVectors(end,start)
   const h=vec.length()/length
   rot.setFromUnitVectors(down,vec.normalize())
   tmp.compose(start,rot,scale.set(1,h,1)).toArray(matrices,id*16)
 }
 let styleId=0,groom=0,seed=0
 function style(haircut,style,id){groom=haircut;styleId=style;seed=id}
 function express(t,id,gaze,talking,wind){
  const cycle=(t+id*2.131+.73)%(3.21+id%5*.315)
  const blink=Math.max(0,1-Math.abs(cycle-.077)*12.5)
  const tick=t*1.16+id,slot=Math.floor(tick),phase=Math.min(1,(tick-slot)*14)
  const saccade=(Math.sin((slot-1)*34.521)*(1-phase)+Math.sin(slot*34.521)*phase)*.00077
  motion.set(blink,Math.max(-.0021,Math.min(.0021,gaze*.003+saccade)),talking?.48+.29*Math.sin(t*18)+.18*Math.sin(t*31):.045+.035*Math.cos(.93*t+id),Math.sin(t*2.8+id)*(.14+wind*.58))
 }
 function show(x,y,z,angle,slim,cap,suit,skin,hair,day,stature=1){
   mesh.visible=true;mesh.position.set(x,y,z);mesh.rotation.y=-angle
   const k=(slim?.968:1.033)*stature
   mesh.scale.set(slim?k*.933:k,k,k)
   mesh.geometry=views[styleId*5+(cap?4:groom)]
   look.set(+slim,Math.sin(seed*5.3),Math.sin(seed*2.37),slim?0:seed%3===0?.89:.3)
   palette[17].setHex(hair).multiplyScalar(1.65)
   palette[18].setHex(hair).multiplyScalar(.67)
   palette[22].setHex(seed%3===0?0x49675d:seed%3===1?0x593723:0x4f382f)
   palette[0].setHex(suit);palette[1].setHex(skin);palette[2].setHex(hair)
   u.daylight.value=day||0;u.visor.value=cap?1:0
 }
 return {mesh,lifestyle,local,show,link,matrices,express,style}
}
export function nearCrowd(scene){
 const rigs=Array.from({length:6},()=>dressedModel(scene)),p=new T.Vector3()
 const list=new Int16Array(6),scores=new Float32Array(6)
 let count=0,last=null,budget=0
 function reset(camera,g,q){
   for(let i=0;i<count;i++)rigs[i].mesh.visible=false
   count=0;budget=q.level===0?1:q.level===1?3:6
   if(g.cpuPressure>=2)budget=1
   list.fill(-1);scores.fill(q.level===0?80:220)
   for(let i=0;i<g.walkers;i++){
     const actor=g.crowd[i]
     p.set(actor.x,.95+(actor.floor??0),actor.z)
     const d=p.distanceToSquared(camera.position)
     if(d>scores[budget-1])continue
     p.project(camera)
     if(Math.abs(p.x)>1.12||Math.abs(p.y)>1.5||p.z>=1)continue
     let j=budget-1
     while(j>0&&scores[j-1]>d){list[j]=list[j-1];scores[j]=scores[j-1];j--}
     scores[j]=d;list[j]=i
   }
 }
 function pose(camera,level,actor,id,y,suit,day,now){
  last=null
  if(count>=budget||list.indexOf(id)<0)return false
  const model=rigs[count++],slim=actor.slim??(id&1)
  model.style(actor.haircut??(id*3+(id/4|0))%4,actor.style??(id%2?1:2),actor.actorId??id)
  model.show(actor.x,y,actor.z,actor.angle,slim,actor.hat??false,suit,actor.skin??0xc58461,actor.hair??0x2e1c17,day,actor.stature||1)
  poseWalker(model,actor,actor.actorId??id,now||0);last=model.matrices
  return true
 }
 return {pose,reset,get matrices(){return last}}
}

export function disposeDriverViews(){if(shared)for(const view of shared)view.dispose()}

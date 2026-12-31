import {packed,variants} from './gpu-packing.js'
// A single fleet of rivals. Livery and suspension state are instance attributes.
// The nearest level uses the actual open-wheel chassis, medium and distant cars
// use purpose-built lighter geometry with the same wheelbase and silhouettes.
import * as T from 'three'
import {makeCar} from './car.js'
import {L,pointTo,yaw,pitch,roll,colors,wrap} from './track.js'

const names=['','VESPER','VECTOR','APEX','COLT','AFTERGLOW','VESPER','HORIZON']
const numbers=[0,21,32,18,1,14,99,44]
const palette=colors.map(x=>new T.Color(x))
const paintKey=0xff00ff
const TAU=Math.PI*2
function sponsorSheet(){
 const image=document.createElement('canvas')
 image.width=image.height=1024
 const c=image.getContext('2d')
 for(let j=1;j<=7;j++){
  let col='#'+palette[j].getHexString()
  c.save()
  c.translate(((j-1)%2)*512,Math.floor((j-1)/2)*256)
  c.fillStyle='#0a0f1c';c.fillRect(0,0,512,80)
  c.fillStyle=col;c.fillRect(0,0,512,5);c.fillRect(0,76,512,4)
  const label=(text,x,y,width,height,color)=>{
   c.save();c.font='900 80px Arial, sans-serif';c.textBaseline='alphabetic'
   c.translate(x,y);c.transform(1,0,-.24,1,0,0)
   c.scale(width/c.measureText(text).width,height/58)
   c.fillStyle=c.strokeStyle=color;c.lineWidth=2
   c.strokeText(text,0,0);c.fillText(text,0,0);c.restore()
  }
  c.save();c.transform(1,0,-.24,1,18,0);c.fillStyle=col
  for(let k=0;k<3;k++)c.fillRect(8+k*17,14,11,52)
  c.restore()
  label(names[j],79,65,410,51,'#fff')
  c.fillStyle='#f3faff';c.fillRect(0,82,128,82)
  label(String(numbers[j]).padStart(2,'0'),12,152,94,59,'#030911')
  label('V E S P E R',143,151,341,57,'#f6ffff')
  label(names[j],52,233,422,60,'#f3fbff')
  c.restore()
 }
 const t=new T.CanvasTexture(image)
 t.colorSpace=T.SRGBColorSpace;t.anisotropy=2
 return t
}
const vertexShader=`
 attribute vec4 carPaint;
 attribute vec4 status;
 attribute vec4 rotorHeat;
 attribute vec4 groupID;
 attribute vec4 albedo;
 uniform float tier;
 varying vec3 lit;
 varying vec3 uvKind;
 #include <fog_pars_vertex>
 void main(){
   vec3 p=position;
   vec3 n=normal;
   float kind=groupID.w;

   if(kind==2.){
     // Wheel coordinates remain in axle space, with one steering angle per car.
     float co=status.x,si=status.y;
     mat2 spin=mat2(co,si,-si,co);
     p.yz=spin*p.yz;n.yz=spin*n.yz;
     if(groupID.z<0.){
       float ca=status.z,sa=status.w;
       mat2 steer=mat2(ca,-sa,sa,ca);
       p.xz=steer*p.xz;n.xz=steer*n.xz;
     }
     p+=groupID.xyz;
   }
   vec3 paint=albedo.a>0.?carPaint.rgb*albedo.a:albedo.rgb;
   vec4 ws=instanceMatrix*vec4(p,1.);
   vec4 mvPosition=modelViewMatrix*ws;
   vec3 eye=normalize(-mvPosition.xyz);
   vec3 normalView=normalMatrix*mat3(instanceMatrix)*n;
   if(dot(normalView,eye)<0.)normalView=-normalView;
   float up=clamp(n.y,0.,1.);
   float dark=float(tier<=8.);
   vec3 side=vec3(.37,.48,.52)+vec3(.61,.74,.92)*up;
   vec3 highlight=normalize(vec3(.22,.92,.37));
   vec3 sideLight=normalize(vec3(-.64,.69,-.25));
   float ref=pow(max(dot(normalView,normalize(eye+highlight)),0.),38.);
   float edge=pow(max(dot(normalView,normalize(eye+sideLight)),0.),24.);
   float raised=1.-abs(clamp(dot(normalView,eye),-1.,1.));raised*=raised;raised*=raised;
   float polished=tier<=11.?1.:0.;
   vec3 shine=vec3(.43,.62,.9)*ref+vec3(.36,.52,.8)*edge+raised*vec3(.04,.07,.105);
   lit=paint*(tier>=16.?vec3(1.):(side+vec3(.27)+albedo.a*.15*dark));
   lit+=shine*polished;
   uvKind=vec3(uv,0.);
   if(kind==2.){
    lit=tier<=14.?side+vec3(.32):vec3(.021,.023,.034)*(side+.38);
    if(tier<=14.)uvKind.z=1.;
    lit+=shine*polished*.48;
   }
   if(kind==3.){
    vec2 cell=vec2(mod(floor(carPaint.a),2.),3.-floor(carPaint.a*.5));
    uvKind=vec3((cell+uv)*vec2(.5,.25),2.);
    lit=vec3(1.);
   }
   if(kind==4.)lit=vec3(1.,.007+.26*fract(carPaint.a),.003);
   #ifdef VESPER_BRAKE_GLOW
   if(kind==5.){
    float heat=p.z<0.?(p.x<0.?rotorHeat.x:rotorHeat.y):(p.x<0.?rotorHeat.z:rotorHeat.w);
    lit=paint*(tier==1.?(.18+heat*1.56):.018);
   }
   #endif
   gl_Position=projectionMatrix*mvPosition;
   if(kind==3.)gl_Position.z-=.000025*gl_Position.w;
   #include <fog_vertex>
 }`
const fragmentShader=`
 varying vec3 lit;
 varying vec3 uvKind;
 uniform sampler2D sponsors;
 uniform sampler2D tyres;
 #include <fog_pars_fragment>
 void main(){
  vec3 c=lit;
  vec2 dx=dFdx(uvKind.xy),dy=dFdy(uvKind.xy);
  if(uvKind.z>1.5){
    vec4 tex=textureGrad(sponsors,uvKind.xy,dx,dy);
    if(tex.a<.19)discard;
    c=tex.rgb;
  }else if(uvKind.z>.5){
    c=textureGrad(tyres,uvKind.xy,dx,dy).rgb*lit+max(vec3(0.),lit-vec3(1.55))*.23;
  }
  gl_FragColor=vec4(c,1.);
  #include <colorspace_fragment>
  #include <fog_fragment>
 }`

// A built-in shader sees ordinary position/normal/UV and three custom attributes.
// Keeping the texture atlas shared also avoids rebinding the tyres at each pass.
class FleetShape{
 constructor(){
  this.p=[];this.n=[];this.a=[];this.id=[];this.uv=[];this.idx=[]
 }
 add(geo,kind=0,offset=null,color=null,uvBox=null){
  let start=this.p.length/3
  const {position:p,normal:n,color:co,uv}=geo.attributes
  for(let i=0;i<p.count;i++){
   this.p.push(p.getX(i),p.getY(i),p.getZ(i))
   this.n.push(n.getX(i),n.getY(i),n.getZ(i))
   const red=color?color.r:co.getX(i),green=color?color.g:co.getY(i),blue=color?color.b:co.getZ(i)
   this.a.push(red,green,blue,red>.25&&green<.001&&Math.abs(red-blue)<.001?red:0)
   this.id.push(offset?offset.x:0,offset?offset.y:0,offset?offset.z:0,kind)
   if(uvBox)this.uv.push(uvBox[0]+uv.getX(i)*(uvBox[2]-uvBox[0]),uvBox[1]+uv.getY(i)*(uvBox[3]-uvBox[1]))
   else this.uv.push(uv?uv.getX(i):0,uv?uv.getY(i):0)
  }
  if(geo.index)for(let v of geo.index.array)this.idx.push(v+start)
  else for(let i=0;i<p.count;i++)this.idx.push(i+start)
 }
 finish(){
  const geo=new T.BufferGeometry()
  for(const [key,b,n] of [['position',this.p,3],['normal',this.n,3],['uv',this.uv,2],['albedo',this.a,4],['groupID',this.id,4]]){
   geo.setAttribute(key,packed(key,b,n))
  }
  geo.setIndex(this.idx)
  for(let id of ['carPaint','status','rotorHeat'])geo.setAttribute(id,new T.InstancedBufferAttribute(new Float32Array(7*4),4).setUsage(T.DynamicDrawUsage))
  return geo
 }
}

// Extract from a single template without cloning or changing any of the
// original car geometry. A paint key distinguishes tinted and carbon panels.
function detailed(stage,shared){
 let template=makeCar({color:paintKey,accent:0xffffff,stage,hero:false,brand:'VESPER'})
 let result=new FleetShape()
 template.traverse(obj=>{
  if(!obj.isMesh)return
  const m=obj.material
  if(obj.parent!==template){
   if(obj.parent.parent===template){
    result.add(obj.geometry,2,obj.parent.position)
    if(m.map)shared.tyres.value=m.map
   }
  }else if(m.map)result.add(obj.geometry,3)
  else if(m.isMeshBasicMaterial&&stage<16){
   const kind=m.side===T.DoubleSide?5:4
   result.add(obj.geometry,kind)
  }else result.add(obj.geometry,0)
 })
 return result.finish()
}

function silhouette(stage,far){
 const body=new FleetShape()
 const tyre=0x171b25, carbon=0x090e19, paint=paintKey, metal=0x424a53
 function box(c,x,y,z,w,h,d,rx=0,kind=0){
  let b=new T.BoxGeometry(w,h,d).rotateX(rx).translate(x,y,z)
  body.add(b,kind,null,new T.Color(c));b.dispose()
 }
 box(paint,0,.364,.24,1.23,.382,2.27)
 box(paint,0,.62,.76,.38,.60,1.39,.15)
 box(paint,0,.28,-1.41,.36,.314,2.19,-.12)
 box(carbon,0,.227,-2.46,1.98,.138,.51,-.11)
 box(carbon,0,.18,1.50,1.09,.203,1.8)
 box(carbon,0,.60,2.28,.09,.72,.189)
 box(paint,0,.94,2.34,1.37,.234,.38)
 if(!far){
  box(carbon,0,.108,.25,1.59,.105,2.18)
  box(carbon,0,.516,1.70,.412,.374,1.135,.22)
  box(0xf4f4f2,0,.705,-.05,.34,.331,.34)
  box(carbon,0,.685,-.219,.34,.11,.08)
  for(let side of [-1,1]){
   box(paint,.676*side,.836,2.35,.05,.44,.45)
   box(paint,.963*side,.218,-2.39,.055,.249,.544)
   box(carbon,.47*side,.35,-1.77,.68,.091,.186)
   box(metal,.53*side,.355,1.71,.59,.088,.133)
   box(carbon,.32*side,.20,2.3,.041,.326,.43)
   if(stage===1){
    const disc=new T.CylinderGeometry(.199,.199,.066,10).rotateZ(Math.PI/2).translate(.56*side,.365,1.74)
    body.add(disc,5,null,new T.Color(0xff470b));disc.dispose()
   }
  }
 }
 for(let side of [-1,1])for(let end of [-1,1]){
  let x=(end>0?.811:.85)*side,z=end>0?1.74:-1.77,w=end>0?.426:.35
  if(far)box(tyre,x,.365,z,w,.714,.702)
  else{
   let tyreShape=new T.CylinderGeometry(.365,.365,w,10).rotateZ(PI/2)
   const uv=tyreShape.attributes.uv,pt=tyreShape.attributes.position
   for(let j=0;j<uv.count;j++){
    let y=pt.getY(j),z=pt.getZ(j),d=pt.getX(j)
    if(j<22)uv.setXY(j,uv.getX(j),.24+.46*d/w)
    else uv.setXY(j,.25-Math.sign(d)*.665*z,.75+.665*y)
   }
   body.add(tyreShape,2,new T.Vector3(x,.365,z),new T.Color(0xffffff))
   tyreShape.dispose()
  }
 }
 if(stage<=12){
  const sticker=new T.PlaneGeometry(1.294,.219).translate(0,.943,2.534)
  body.add(sticker,3,null,new T.Color(0xffffff),[.003,.688,.997,.996]);sticker.dispose()
  box(0xff2a09,0,.292,2.56,.14,.198,.025,0,4)
 }
 return body.finish()
}
const PI=Math.PI
function lightLayer(){
 const geo=new T.InstancedBufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute([-.5,-.5,0,.5,-.5,0,.5,.5,0,-.5,.5,0],3))
 geo.setIndex([0,1,2,0,2,3])
 geo.setAttribute('source',new T.InstancedBufferAttribute(new Float32Array(7*4),4).setUsage(T.DynamicDrawUsage))
 geo.instanceCount=0
 const mat=new T.ShaderMaterial({
  depthWrite:false,transparent:true,blending:T.AdditiveBlending,toneMapped:false,
  vertexShader:`
   attribute vec4 source;
   varying vec2 p;varying float gain;
   void main(){
    vec4 q=modelViewMatrix*vec4(source.xyz,1.);
    p=position.xy*2.;
    gain=source.w*(1.-smoothstep(65.,156.,-q.z));
    q.xy+=position.xy*vec2(1.6,1.1);q.z+=.08;
    gl_Position=projectionMatrix*q;
   }`,
  fragmentShader:`
   varying vec2 p;varying float gain;
   void main(){
    float f=max(1.-length(p),0.);
    float band=max(0.,1.-abs(p.y)*6.)*max(0.,1.-abs(p.x));
    gl_FragColor=vec4(1.,.08,.012,gain*(f*f*f+band*.47));
   }`
 })
 const obj=new T.Mesh(geo,mat);obj.frustumCulled=false;obj.renderOrder=2
 return obj
}
export function createField(scene){
 const uniforms=T.UniformsUtils.clone(T.UniformsLib.fog)
 uniforms.tier={value:1};uniforms.sponsors={value:sponsorSheet()};uniforms.tyres={value:null}
 const mat=new T.ShaderMaterial({defines:variants.rival,vertexShader,fragmentShader,uniforms,fog:true,side:T.DoubleSide})
 const lamps=lightLayer();scene.add(lamps)
 function pool(geo){
  let obj=new T.InstancedMesh(geo,mat,7)
  obj.frustumCulled=false
  obj.instanceMatrix.setUsage(T.DynamicDrawUsage)
  obj.count=0;obj.visible=false
  scene.add(obj)
  return obj
 }
 const fine=pool(detailed(1,uniforms)),near=pool(silhouette(1,false)),distant=pool(silhouette(1,true))
 let faceted=null,aero=null,lite=null,simple=null
 const transform=new T.Matrix4(),pos=new T.Vector3(),attitude=new T.Euler()
 const flare=lamps.geometry.attributes.source
 const gaps=new Float32Array(8),priority=new Float32Array(8),order=new Uint8Array(8),wasNear=new Uint8Array(8)
 let previous=null,previousMid=null,previousFar=null
 function retire(mesh){
  if(!mesh)return
  mesh.visible=false;mesh.count=0
  mesh.dispose();mesh.geometry.dispose()
 }
 const frustum=new T.Frustum(),clip=new T.Matrix4(),bounds=new T.Sphere(pos,4.4)
 function update(grid,stage,s,time,detail=1,menu=false,behind=false,camera=null){
  if(camera)frustum.setFromProjectionMatrix(clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
  let highest=fine,middle=near,far=distant
  if(stage>12){
   if(!lite){lite=pool(silhouette(13,false));simple=pool(silhouette(13,true))}
   if(stage>=14)highest=faceted??=pool(detailed(14,uniforms))
   else highest=aero??=pool(detailed(13,uniforms))
   middle=lite;far=simple
  }
  if(previous!==highest){
   retire(previous)
   if(previousMid!==middle)retire(previousMid)
   if(previousFar!==far)retire(previousFar)
   previous=highest;previousMid=middle;previousFar=far
  }
  highest.count=middle.count=far.count=0
  uniforms.tier.value=stage
  let lampCount=0
  const nearLimit=detail===0?12:detail===1?21:34
  const mediumLimit=detail===0?42:detail===1?75:105
  const max=detail===0?102:detail===1?143:180
  const half=L*.5
  // Process close rivals first, regardless of their start slot. A small
  // hysteresis stops two adjacent cars exchanging LOD every frame.
  let count=0
  for(let j=1;j<8;j++){
   const dist=wrap(grid[j].s-s+half,L)-half,abs=Math.abs(dist)
   if(abs>max||(!menu&&(behind?dist>42:dist< -52))){wasNear[j]=0;continue}
   if(camera&&abs>8){
    pointTo(pos,grid[j].s,grid[j].x,.62)
    if(!frustum.intersectsSphere(bounds)){wasNear[j]=0;continue}
   }
   gaps[j]=dist
   priority[j]=abs+(menu?0:(behind?dist>5:dist< -5)?nearLimit:0)-wasNear[j]*1.8
   let slot=count++
   while(slot>0&&priority[order[slot-1]]>priority[j]){
    order[slot]=order[slot-1]
    --slot
   }
   order[slot]=j
  }
  for(let k=0;k<count;k++){
   const j=order[k],rival=grid[j],dist=gaps[j],abs=Math.abs(dist)
   const mesh=priority[j]<nearLimit&&k<detail+1?highest:abs<mediumLimit?middle:far
   wasNear[j]=mesh===highest?1:0
   const i=mesh.count++,attributes=mesh.geometry.attributes
   let a=yaw(rival.s)-(rival.turn||0)*.06
   pointTo(pos,rival.s,rival.x,.015)
   transform.makeRotationFromEuler(attitude.set(pitch(rival.s),a,roll(rival.s),'YXZ'));transform.setPosition(pos)
   mesh.setMatrixAt(i,transform)
   const tint=palette[j]
   attributes.carPaint.setXYZW(i,tint.r,tint.g,tint.b,j-1+(rival.brake||0)*.5)
   let blink=Math.sin(time*10+numbers[j])>.15||rival.brake>.15?1:.59
   const heat=rival.rotorTemp
   if(heat)attributes.rotorHeat.setXYZW(i,heat[0],heat[1],heat[2],heat[3])
   else attributes.rotorHeat.setXYZW(i,.5,.5,.5,.5)
   const spin=-rival.s/.365%TAU,steer=-(rival.turn||0)*.35
   attributes.status.setXYZW(i,Math.cos(spin),Math.sin(spin),Math.cos(steer),Math.sin(steer))
   if(stage<=8&&dist>-.25){
    const e=transform.elements
    flare.setXYZW(lampCount++,pos.x+e[8]*2.609+e[4]*.289,pos.y+e[9]*2.609+e[5]*.289,pos.z+e[10]*2.609+e[6]*.289,(.86+.58*(rival.brake||0))*blink)
   }
  }
  flush(highest);flush(middle);flush(far)
  lamps.geometry.instanceCount=lampCount;lamps.visible=lampCount>0
  if(lampCount)flare.needsUpdate=true
 }
 function flush(mesh){
  mesh.visible=mesh.count>0
  if(mesh.visible){
   mesh.instanceMatrix.needsUpdate=true
   mesh.geometry.attributes.carPaint.needsUpdate=true
   mesh.geometry.attributes.status.needsUpdate=true
   mesh.geometry.attributes.rotorHeat.needsUpdate=true
  }
 }
 return update
}

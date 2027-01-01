import {staticView} from './river-visibility.js'
import {uploadBatch} from './instance-range.js'
import {gardenLeaves} from './gardens.js'
import {brushUniforms,updateBrush,brushGLSL} from './foliage-response.js'
import {riverPlanting,shrubs} from './river-planting.js'
// One contiguous road mesh per local window. Road paint uses physical metres
// in the same frame as wheel contact, dash spacing and AI stop distances.
import * as T from 'three'
import {palmModel} from './river-towers.js'
import {outskirtsHeight} from './outskirts.js'
import {nearRiverRoad,riverTowers,inRiver} from './river-plan.js'
import {riverRoads,riverSample,riverSignal,riverJunctions} from './river-plan.js'
const {sin,cos,hypot,abs,min,max}=Math
const vertexShader=`
attribute vec4 route;
varying vec4 road;
varying vec3 world;
void main(){
 road=route;world=position;
 gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
}`
const fragmentShader=`
uniform vec3 fogColor,weather,sun;uniform vec4 air;uniform sampler2D skyProbe;
uniform vec4 car;
uniform sampler2D grain,city;
uniform float fogRate,mirrorMix,mirrorPlane;
uniform vec3 rainFilm;uniform float texBias;
uniform mat4 reflectionMatrix;
uniform sampler2D mirrorTex;
varying vec4 road;
varying vec3 world;
float paint(float d,float w){
 float aa=min(.5,max(.008,fwidth(d)*.58));
 return 1.-smoothstep(w-aa,w+aa,abs(d));
}
void main(){
 vec3 V=cameraPosition-world;
 float dist=length(V);
 V/=max(.001,dist);
 float lane=abs(road.x),s=road.y,r=road.z,edge=r-lane,j=abs(road.w);
 float day=weather.x,dusk=weather.y,wet=.045+.89*weather.z;
 vec2 uv=world.xz;
 // Occlusion march into the close aggregate. Retain the original UV
 // outside the fade and keep all lane markings on surveyed coordinates.
 float fade=1.-smoothstep(9.,24.,dist);
 if(rainFilm.z>.5&&fade>0.){
   vec2 walk=-V.xz*(.022*fade/6.)/max(.23,V.y);
   float depth=0.;
   for(int k=0;k<6;k++){
     float layer=1.-texture2D(grain,uv*.095).r;
     if(depth>=layer)break;
     uv+=walk;depth+=.16667;
   }
 }
 vec3 grit=texture2D(grain,uv*.095,texBias).rgb;
 float stain=texture2D(grain,uv*.009).g;
 float pools=smoothstep(.25,.75,stain+.27*grit.b-.14);
 float rough=mix(.81,.115,wet*(.38+.62*pools));
 vec2 rip=vec2(0.);
 if(rainFilm.y>.015&&dist<38.&&rainFilm.z>.5){
   vec2 tile=uv*2.4,cell=floor(tile);
   float seed=fract(sin(dot(mod(cell,193.),vec2(17.23,37.61)))*927.4);
   vec2 off=fract(tile)-.5+(vec2(seed,fract(3.67*seed))-.5)*.25;
   float age=fract(rainFilm.x*(1.2+seed)+seed*4.);
   float radius=length(off);
   float ring=sin((radius-age*.42)*54.)*exp(-abs(radius-age*.42)*23.)*(1.-age);
   rip=off*ring*rainFilm.y*pools*(1.-smoothstep(15.,38.,dist));
 }
 vec3 albedo=vec3(.063,.073,.092)*(.55+.55*grit.r+.31*stain);
 float joint=paint(mod(s+6.,12.)-6.,.023);
 float centre=paint(lane-.155,.067);
 float track=abs(mod(lane,r*.5)-r*.25);
 albedo*=1.-.32*exp(-pow(abs(track-.79)*2.2,2.))-.32*joint;
 vec3 warm=vec3(1.,.596,.084);
 vec3 white=vec3(.84,.89,.89);
 float broken=paint(lane-r*.5,.083)*paint(mod(s,9.)-4.5,1.82);
 float fogline=paint(edge-.32,.092);
 float zebra=paint(j-12.8,1.45)*paint(mod(lane+.48,.96)-.48,.275);
 float stop=paint(j-16.,.21)*step(0.,-road.x*road.w);
 float paintZone=smoothstep(13.6,15.6,j),wear=.58+.38*grit.b;
 albedo=mix(albedo,warm,centre*paintZone*wear);
 albedo=mix(albedo,white,wear*max(max(stop,zebra),max(fogline,broken)*paintZone));
 if(edge<0.){
   float seam=max(paint(mod(s,1.5)-.75,.018),paint(edge+1.2,.022));
   albedo=mix(vec3(.23,.224,.225),vec3(.08,.097,.115),seam*.83)*(.77+.32*grit.g);
   if(edge>-.19)albedo=vec3(.73,.64,.49);
 }
 vec3 lighting=mix(vec3(.22,.32,.57),vec3(1.35,1.37,1.45),day);
 lighting=mix(lighting,vec3(.98,.68,.67),dusk);
 float lamp=mod(s+18.,36.)-18.;
 float cone=exp(-.020*(lamp*lamp+edge*edge*.84));
 lighting*=1.-.24*air.x;
 lighting+=air.w*cone*vec3(1.94,1.17,.66);
 vec2 d=world.xz-car.xy;
 float front=dot(d,car.zw),side=abs(d.x*car.w-d.y*car.z);
 float spot=exp(-.012*pow(abs(front-8.),2.)-.26*pow(abs(side-1.),2.));
 lighting+=vec3(1.43,1.71,1.98)*spot*step(1.,front)*air.w;
 float shadow=1.-smoothstep(.62,1.14,length(vec2(side*.9,front*.429)));
 vec3 col=albedo*lighting*(.76+.29*rough);
 float fresnel=pow(1.-abs(V.y),4.);
 vec2 ray=vec2(atan(V.z,V.x)*.15915+.5,.04+.56*abs(V.y))+vec2(.015,.16)*(grit.rg-.5)*rough+rip*.13;
 vec3 glass=texture2D(city,ray).rgb;
 vec3 reflectSky=mix(texture2D(skyProbe,vec2(atan(-V.x,-V.z+.00001)*.159155+.5,abs(V.y))).rgb,glass,.21+.35*air.w);
 float glitter=pow(max(0.,dot(sun,vec3(-V.x,V.y,-V.z))),120.);
 if(mirrorMix>.01&&edge>0.){
   vec4 rPos=reflectionMatrix*vec4(world.x,mirrorPlane,world.z,1.);
   vec2 screen=.5+.5*rPos.xy/rPos.w;
   screen+=vec2(.005,.026)*(grit.rg-.5)*rough+rip*.035;
   float mask=smoothstep(.0,.09,min(min(screen.x,screen.y),min(1.-screen.x,1.-screen.y)));
   mask*=1.-smoothstep(.15,1.9,abs(world.y-mirrorPlane));
   reflectSky=mix(reflectSky,texture2D(mirrorTex,screen).rgb*1.83,mirrorMix*mask);
 }
 col+=length(rip)*vec3(.18,.28,.36);
 col+=wet*fresnel*(.19+.64*pools)*reflectSky;
 // Carriageway studs, recessed edge guides and the broken light trails
 // left by both sides of the bridge on rain-soaked asphalt.
 float rimLight=air.w*paintZone;
 vec3 rail=mix(vec3(.036,.7,1.),vec3(1.,.074,.31),smoothstep(-1.,1.,road.x));
 float stud=paint(mod(s,4.)-2.,.067)*max(paint(lane-.42,.058),paint(edge-.63,.06));
 col+=rimLight*(vec3(1.,.63,.24)*stud+rail*paint(edge+.112,.042)*.71);
 float smear=abs(edge-r*.46+(grit.r-.5)*1.26+(stain-.5)*.98);
 float highlight=.46*exp(-2.15*smear)+.11*exp(-.55*smear);
 col+=rail*wet*air.w*(.09+.91*pools)*(.19+.81*grit.g)*highlight*(.43+.57*cone);
 col+=rail*rimLight*.091*exp(-abs(edge)*1.25);
 col+=vec3(1.,.44,.156)*dusk*(.065+.37*wet)*glitter*(.4+grit.g);
 col+=vec3(.48,.022,.009)*exp(-2.5*pow(abs(side-.72),2.)-.79*pow(abs(front+2.),2.))*wet;
 float tail=abs(side-.73+.42*(grit.g-.5));
 col+=vec3(.93,.012,.004)*wet*air.w*exp(-tail*3.9)*smoothstep(1.7,2.35,-front)*exp(-.42*abs(front+2.6))*(.2+pools);
 col*=1.-.73*shadow;
 float haze=max(1.-exp(-dist*dist*fogRate),smoothstep(530.,730.,dist));
 gl_FragColor=vec4(mix(col,fogColor,haze),1.);
 #include <colorspace_fragment>
}`
function strip(r,from,to,links,pos,route,idx,refine){
 const pts=r.points,w=r.width*.5
 const offsets=refine?[-w-2.2,-w,-w,-w*.66,-w*.33,0,w*.33,w*.66,w,w,w+2.2]:[-w-2.2,-w,-w,w,w,w+2.2]
 const stride=offsets.length
 for(let n=from;n<=to;n++){
   const p=pts[n],prev=pts[max(0,n-1)],next=pts[min(n+1,pts.length-1)]
   const dx=next.x-prev.x,dz=next.z-prev.z,d=hypot(dx,dz)
   let j=1000
   for(const stop of links)if(abs(p.s-stop)<abs(j))j=p.s-stop
   for(let a=0;a<stride;a++){
     const u=offsets[a],deck=a>=2&&a<stride-2
     const crown=refine&&deck&&abs(j)>24&&n!==from&&n!==to?.016*(1-u*u/(w*w)):0
     const h=deck||abs(j)<17?crown:.135
     const k=pos.length/3
     pos.push(p.x-dz*u/d,p.y+h+(r.along?0:.022),p.z+dx*u/d)
     route.push(u,p.s,w,max(-80,min(80,j)))
     if(n>from&&a>0)idx.push(k-stride-1,k-stride,k,k-stride-1,k,k-1)
   }
 }
}
// Rotate tapered leaf sprays around each root. Eighteen quads keep the
// original 36 triangles per plant and share the garden's mipmapped tile.
function riverBush(){
 const xyz=[],uv=[],tone=[],ids=[]
 for(let i=0;i<18;i++){
   const angle=i*2.3999632,dx=cos(angle),dz=sin(angle)
   const inner=i>=12,r=inner?.15:.52,h=inner?1.23:.79+.13*sin(i*4)
   const width=inner?.81:.68,lean=inner?.24:.54
   for(const y of [0,1])for(const u of [-1,1]){
     const radius=r+lean*(y-.5)
     xyz.push(dx*radius-dz*width*u,h*y-.39,dz*radius+dx*width*u)
     uv.push(.5+.39*u,.11+.78*y)
     const k=(inner?.87:.61)+.18*cos(angle)+.13*sin(i*9)
     tone.push(k*(.35+.93*y),k*(.42+.78*y),k*(.44+.57*y))
   }
   const v=i*4;ids.push(v,v+1,v+2,v+2,v+1,v+3)
 }
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
 geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 geo.setAttribute('color',new T.Float32BufferAttribute(tone,3))
 geo.setIndex(ids)
 return geo
}
function alpineFir(){
 const xyz=[],rgb=[],c=new T.Color()
 for(let layer=-1;layer<5;layer++)for(let k=0;k<9;k++){
   const root=layer<0,r=root?.17:1.86-layer*.284,h=root?-.65:1.46+layer*1.18
   const at=(j,y,w)=>[Math.cos(j*.698132+layer)*w,y,Math.sin(j*.698132+layer)*w]
   const a=at(k,h,r),b=at(k+1,h,r),apex=at(k,root?6.4:h+2.84,root?r:.018)
   xyz.push(...a,...b,...apex)
   c.setHex(root?0x755136:layer>2?0x84acac:0x397669).multiplyScalar(.83+.24*Math.cos(k*.69))
   for(let n=0;n<3;n++)rgb.push(c.r,c.g,c.b)
   if(root){
     xyz.push(...b,...at(k+1,6.4,r),...apex)
     for(let n=0;n<3;n++)rgb.push(c.r,c.g,c.b)
   }
 }
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
 geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3));return geo
}
export function riverScene(scene){
 const light=scene.userData.street
 const mat=new T.ShaderMaterial({side:T.DoubleSide,vertexShader,fragmentShader,uniforms:{
   reflectionMatrix:light.reflectionMatrix,mirrorMix:light.mirrorMix,mirrorPlane:light.mirrorPlane,mirrorTex:light.mirrorTex,
   grain:light.grain,city:light.city,car:light.driver,weather:light.climate,sun:light.sun,air:light.air,skyProbe:light.skyProbe,
   texBias:{value:0},rainFilm:{value:new T.Vector3()},fogColor:{value:scene.fog.color},fogRate:light.dimmer
 }})
 const asphalt=new T.Mesh(new T.BufferGeometry(),mat)
 asphalt.frustumCulled=false;asphalt.userData.skipMirror=true
 const steel=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshBasicMaterial({color:0xb8c9da}),3500)
 const lights=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshBasicMaterial(),720)
 const bulbs=new T.InstancedMesh(new T.SphereGeometry(1,8,6),new T.MeshBasicMaterial(),180)
 for(const obj of [steel,lights,bulbs]){
   obj.frustumCulled=false;obj.count=0
 }
 const palms=new T.InstancedMesh(palmModel(),new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}),96)
 const firs=new T.InstancedMesh(alpineFir(),palms.material,96)
 const plants=new T.InstancedMesh(riverBush(),new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}),720)
 const view=staticView([[steel,6],[lights,6],[plants,4],[palms,14],[firs,14]])
 const bend=brushUniforms()
 plants.material.onBeforeCompile=shader=>{
   Object.assign(shader.uniforms,bend,{leafTile:{value:gardenLeaves(scene)}})
   shader.fragmentShader='uniform sampler2D leafTile; varying vec2 sprayUV;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
     #include <color_fragment>
     vec3 blade=texture2D(leafTile,sprayUV).rgb;
     float edge=length(sprayUV-.5);
     float cover=smoothstep(.018,.19,length(fwidth(sprayUV)));
     if(blade.b<.145+smoothstep(.25,.52,edge)*.34-.14*cover)discard;
     diffuseColor.rgb*=.35+1.39*blade.b+.46*blade.g;
   `)
   shader.vertexShader='varying vec2 sprayUV;\n'+brushGLSL+shader.vertexShader.replace('#include <begin_vertex>',`
     #include <begin_vertex>
     sprayUV=uv;
     vec3 delta=foldLeaves((instanceMatrix*vec4(position,1.)).xyz,position.y+.41);
     mat3 root=mat3(instanceMatrix);
     transformed+=vec3(dot(root[0],delta)/dot(root[0],root[0]),dot(root[1],delta)/dot(root[1],root[1]),dot(root[2],delta)/dot(root[2],root[2]));
   `)
 }
 for(const b of [palms,plants,firs]){
   b.count=0;b.frustumCulled=false;b.layers.enable(2)
 }
 // Subpixel ground cover and post housings are unnecessary in the
 // half-resolution reflection. Their lamps still light the wet pavement.
 plants.userData.skipMirror=steel.userData.skipMirror=true
 const group=new T.Group()
 group.add(asphalt,steel,lights,bulbs,palms,plants,firs);scene.add(group)
 const marks=[],color=new T.Color(),m=new T.Matrix4(),q=new T.Quaternion(),Y=new T.Vector3(0,1,0),pos=new T.Vector3(),size=new T.Vector3()
 let X=-1,Z=-1,low=false,tess=-1,lod=-1
 const roads=riverRoads()
 const links=roads.map(r=>riverJunctions().filter(j=>j.road===r.id||j.cross===r.id).map(j=>r.along?j.s:j.t))
 function box(obj,p,u,v,y,w,h,d,tint){
   if(obj.count>=obj.instanceMatrix.count)return
   const x=p.x+u*cos(p.a)+v*sin(p.a),z=p.z+u*sin(p.a)-v*cos(p.a)
   obj.setMatrixAt(obj.count,m.compose(pos.set(x,p.y+y,z),q.setFromAxisAngle(Y,-p.a),size.set(w,h,d)))
   obj.setColorAt(obj.count++,color.set(tint))
 }
 function post(p,side,stop=null,along=false){
   const h=stop?6.6:8.5,metal=0x526377
   box(steel,p,0,0,h/2,.125,h,.125,metal)
   box(steel,p,0,0,.44,.29,.86,.29,0x263242)
   box(steel,p,0,0,1.1,.17,.22,.17,0xffb250)
   if(stop){
     box(steel,p,-side*3.1,0,h,6.5,.136,.14,metal)
     for(const u of [-5.7,-1.6]){
       box(steel,p,side*u,0,h-.64,.62,1.53,.38,0x0b1423)
       box(steel,p,side*u,0,h-.66,.69,1.67,.21,0xf89628)
       for(let k=0;k<3;k++){
         marks.push({stop,along,k})
         box(bulbs,p,side*u,-side*.212,h-.19-k*.45,.177,.177,.117,0x0b100f)
       }
     }
   }else{
     box(steel,p,-1.22*side,0,h,2.57,.1,.12,metal)
     box(steel,p,-2.25*side,0,h-.08,1.54,.14,.46,0x334050)
     box(lights,p,-2.25*side,0,h-.177,1.43,.086,.42,0xffe1ae)
     box(lights,p,0,0,2.5,.147,.76,.147,side>0?0x55edff:0xff815a)
   }
 }
 function plant(x,z,y,f,a,j){
   if(plants.count>=plants.instanceMatrix.count)return
   plants.setMatrixAt(plants.count,m.compose(pos.set(x,y+.24,z),q.setFromAxisAngle(Y,a),size.set(f*1.26,f*.72,f)))
   plants.setColorAt(plants.count++,color.set(j%3===0?0x447538:j%3===1?0x659038:0x2d6140))
 }
 function landscape(){
   firs.count=palms.count=plants.count=0
   for(const p of riverPlanting(X,Z,264)){
     const tree=p.x>9470&&p.z< -2980?firs:palms
     if(p.f&&tree.count<96)
       tree.setMatrixAt(tree.count++,m.compose(pos.set(p.x,p.h,p.z),q.setFromAxisAngle(Y,p.s),size.set(p.f,p.f,p.f)))
     shrubs(p,lod===0?1:lod===1||low&&p.d>144**2?3:6,plant)
   }
 }
 function load(){
   const vertices=[],attributes=[],indices=[]
   steel.count=lights.count=bulbs.count=marks.length=0
   for(const r of roads){
     const pts=r.points
     for(let i=0;i<pts.length-1;i+=23){
       const last=min(i+23,pts.length-1),p=pts[(i+last)>>1]
       if((p.x-X)**2+(p.z-Z)**2>889**2)continue
       strip(r,i,last,links[r.id],vertices,attributes,indices,!low&&tess>0&&(p.x-X)**2+(p.z-Z)**2<(tess===2?255:108)**2)
       for(let s=Math.ceil(pts[i].s/36)*36;s<pts[last].s;s+=36){
         if(links[r.id].some(v=>abs(v-s)<21))continue
         for(const side of [-1,1]){
           const p=riverSample(r,s,side*(r.width*.5+.6))
           if((p.x-X)**2+(p.z-Z)**2<(low?315:422)**2)post(p,side)
         }
       }
     }
   }
   for(const j of riverJunctions()){
     if((j.x-X)**2+(j.z-Z)**2>375**2)continue
     for(const along of [true,false])for(const side of [-1,1]){
       const r=roads[along?j.road:j.cross]
       post(riverSample(r,(along?j.s:j.t)-side*15.5,side*(r.width*.5+1.3)),side,j,along)
     }
   }
   landscape()
   view.capture()
   uploadBatch(bulbs)
   const geo=new T.BufferGeometry()
   geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
   geo.setAttribute('route',new T.Float32BufferAttribute(attributes,4))
   geo.setIndex(indices)
   asphalt.geometry.dispose();asphalt.geometry=geo;asphalt.visible=!!indices.length
 }
 return (g,camera,quality)=>{
   group.visible=g.x>5970&&g.x<21300&&abs(g.z)<6940
   if(!group.visible)return
   const opt=quality.options||{},fine=opt.tessellation??2
   const coarsen=!quality.level||opt.stream===false&&g.v>28
   const foliage=opt.grass??2
   mat.uniforms.texBias.value=2-(opt.textures??2)
   mat.uniforms.rainFilm.value.set(g.shared?.time??g.time,g.rain*(opt.water??2)*.5,quality.level)
   for(const tex of [light.grain.value,light.city.value])if(tex?.isTexture&&tex.anisotropy!==opt.af&&opt.af){
     tex.anisotropy=opt.af;tex.needsUpdate=true
   }
   updateBrush(bend,g)
   if((g.x-X)**2+(g.z-Z)**2>112**2||low!==coarsen||fine!==tess||lod!==foliage){X=g.x;Z=g.z;low=coarsen;tess=fine;lod=foliage;load()}
   view.draw(camera,g.x<=6950)
   const t=g.shared?.time??g.time
   let changed=false
   for(let i=0;i<marks.length;i++){
     const a=marks[i]
     const on=riverSignal(a.stop,t,a.along)===a.k
     if(a.on===on)continue
     a.on=on;changed=true
     color.set([0xff2511,0xffbe19,0x23ffa1][a.k]).multiplyScalar(on?2.1:.027)
     bulbs.setColorAt(i,color)
   }
   if(changed&&bulbs.instanceColor)bulbs.instanceColor.needsUpdate=true
   lights.material.color.setScalar(.18+.82*(g.lampGain??(1-g.day)))
   const strength=.4+g.day*.55+g.sunset*.29
   palms.material.color.setScalar(strength);plants.material.color.setScalar(strength)
   quality.instances+=firs.count+palms.count+plants.count+steel.count+lights.count+bulbs.count
 }
}

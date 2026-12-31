// Two distant LODs in two indexed draws, independent of the instance budget.
// One fixed mountain mesh beyond the playable grid and one moving buffer of
// simplified building silhouettes. The near world owns all physical contacts.
import * as T from 'three'
import {hash,blockType} from './exterior-grid.js'
import {addressLot,ROAD} from './districts.js'
import {towerWidth} from './courtyards.js'
import {seeded} from './circuit.js'
const {abs,min,max,cos,sin,floor,PI}=Math
const core=[[56,146,61],[64,99,48],[74,122,31],[45,62,59],[70,59,50],[56,102,32],[66,116,36]]
// The same seeded template order, dimensions and floor heights as exterior-kit.
const levels=[0,1,2].map(style=>{
 const r=seeded(9128+style*789+1300),heights=[]
 for(let i=0;i<3;i++)for(let j=0;j<3;j++)heights[i+3*j]=20+r()*65+(i*j===1?74:0)
 return heights
})
const volume=2600
function cityMesh(){
 const geo=new T.BufferGeometry()
 const positions=new T.BufferAttribute(new Float32Array(volume*24),3).setUsage(T.DynamicDrawUsage)
 const shape=new T.BufferAttribute(new Float32Array(volume*32),4).setUsage(T.DynamicDrawUsage)
 const indices=new Uint16Array(volume*30)
 // Bottom and top rings. No undersides are visible from the street.
 for(let n=0;n<volume;n++){
   let u=n*30
   const quad=(a,b,c,d)=>{
     const k=8*n
     for(const i of [a,b,c,a,c,d])indices[u++]=k+i
   }
   for(let i=0;i<4;i++)quad(i,i+4,4+(i+1)%4,(i+1)%4)
   quad(4,7,6,5)
 }
 geo.setAttribute('position',positions);geo.setAttribute('form',shape)
 geo.setIndex(new T.BufferAttribute(indices,1));geo.setDrawRange(0,0)
 let count=0,ix,iz
 function box(x,z,w,d,h,style,base=-4,taper=1,slope=0){
   if(count>=volume)return
   for(let k=0;k<8;k++){
     const a=((k+1)&2)?1:-1,b=(k&2)?1:-1,t=k<4?1:taper
     positions.setXYZ(count*8+k,x+a*w*t,k<4?base:h+slope*a,z+b*d*t)
     shape.setXYZW(count*8+k,a*w,b*d,h,style)
   }
   count++
 }
 function tower(x,z,w,d,h,seed,main){
   const i=seed%701
   box(x,z,w,d,h,i)
   if(!main)return
   const type=seed%7
   // Clockwise bevels, pitched crowns, setback lanterns and aerials.
   const rise=type<3?8:4
   box(x,z,w*.74,d*.74,h+rise,i,h-.35,type===0?.31:.84,type===1?5:0)
   if(type===2||type===3)box(x,z,w*.39,d*.39,h+rise+6,i,h+rise-.48,.67)
   if(type%2===0)box(x,z,.67,.67,h+17,-1,h+2,.61)
 }
 function block(i,j,range2){
   const kind=blockType(i,j),seed=hash(i,j),x=i*ROAD+66,z=j*ROAD+66
   if(kind==='core'){
     if(i===-3&&j<0||i<0&&j===2||i>0&&j>0)return
     const h=core[((i+3)*6+j+3)%7]
     tower(x-13,z-13,12,12,h[0],seed,false)
     tower(x+14,z+13,14,11,h[1],seed+1,true)
     tower(x+16,z-14,9,10,h[2],seed+2,false)
   }else if(kind==='downtown'){
     const style=(seed>>>7)%3
     for(let k=0;k<9;k++){
       if(k!==4&&(range2>63||!(k&1)&&range2>28))continue
       const w=towerWidth(k,style)
       tower(x+(k%3-1)*32,z+(floor(k/3)-1)*32,w,w,levels[style][k],seed+k,k===4)
     }
   }else if(kind==='deco'){
     for(const u of [-18,43])for(let n=-1;n<=1;n++)
       box(x+u,z+n*34,8,13,23+((j+n)&1)*4,seed%298)
   }else if(kind==='industrial'||kind==='port'){
     // Rotate the crane and chimney footprints with the actual pier.
     const q=addressLot(i,j)?0:(seed>>>12)&3,c=Math.round(cos(q*PI/2)),s=Math.round(sin(q*PI/2))
     if(kind==='industrial'){
       for(const u of [-21,17])box(x+u*c+34*s,z+34*c-u*s,1.84,1.84,52,-2)
       box(x,z,c?32:21,c?21:32,14,seed%229)
     }else if(range2<81){
       for(const u of [-27,26]){
         box(x+u*c-19*s,z-19*c-u*s,3.1,3.1,41,-1,-1,.56)
         box(x+u*c-12*s,z-12*c-u*s,c?2:40,c?40:2,29,-2,26)
       }
     }
   }else if((kind==='coast'||kind==='beach')&&seed%5===3){
     box(x+2,z+5,4.4,4.4,24,-2,0,.56)
     box(x+2,z+5,2.7,2.7,25.8,-1,21,.12)
   }
 }
 function refresh(x,z){
   const a=floor(x/ROAD),b=floor(z/ROAD)
   if(a===ix&&b===iz)return
   ix=a;iz=b;count=0
   for(let j=max(-50,b-12);j<=min(49,b+12);j++)
    for(let i=max(-50,a-12);i<=min(49,a+12);i++){
      const d=(i-a)**2+(j-b)**2
      if(d<151)block(i,j,d)
    }
   geo.setDrawRange(0,count*30)
   for(const attr of [positions,shape]){
     attr.clearUpdateRanges()
     if(count)attr.addUpdateRange(0,count*8*attr.itemSize)
     attr.needsUpdate=true
   }
   geo.userData.shapes=count
 }
 return {geo,refresh}
}
function mountains(){
 const geo=new T.BufferGeometry(),positions=[],levels=[],indices=[]
 // Three fixed, irregular coast ranges. Higher western escarpments give way
 // to lower, broken islands to the east. Successive ridges move in parallax.
 const r=seeded(2479),steps=576,bands=4
 for(let chain=0;chain<3;chain++){
   const start=positions.length/3
   for(let i=0;i<steps;i++){
     const a=i*2*PI/steps,u=sin(a),v=cos(a)
     const amp=1-.38*u-.19*v
     const ridge=.89+.145*sin(a*7+chain*19)+.13*cos(a*15-chain*8)+.077*sin(a*43+chain)+.034*sin(a*83+chain)+.071*r()
     const radius=10400+chain*3150+430*cos(6*a+chain)+233*sin(15*a)+r()*219
     const h=(490+chain*573)*amp*ridge
     for(let b=0;b<=bands;b++){
       const t=b/bands
       const d=radius+1320*t+342*r(),w=(1-t)*(.35+r())*212
       positions.push(u*d+w*v,t===0?-450:h*t*(.92+.09*r()),v*d-w*u)
       levels.push(t,chain)
       if(b===0)continue
       const k=start+i*(bands+1)+b,j=start+(i+1)%steps*(bands+1)+b
       indices.push(k-1,k,j,j,j-1,k-1)
     }
   }
 }
 geo.setAttribute('position',new T.Float32BufferAttribute(positions,3))
 geo.setAttribute('layer',new T.Float32BufferAttribute(levels,2))
 geo.setIndex(indices)
 return geo
}
const common=`
 uniform vec3 fogTint,climate,sun;
 uniform vec4 air;
 uniform float time,flash,visibility;
 varying vec3 world;
 vec3 faceLight(){
   vec3 n=normalize(cross(dFdx(world),dFdy(world)));
   float direct=max(0.,dot(n,sun))*(1.-.76*air.x);
   vec3 key=mix(vec3(.33,.29,.24)*climate.x,vec3(.82,.29,.086),climate.y);
   return vec3(.018,.025,.046)+vec3(.13,.192,.31)*climate.x+
          vec3(.12,.061,.115)*climate.y+key*direct+flash*.22;
 }
`
const mountainVertex=`
 attribute vec2 layer;
 varying vec2 ridges;
 varying vec3 world;
 uniform float depth;
 void main(){
   world=position;ridges=layer;
   // Keep the skyline safely below the zenith even from the outer coast.
   float d=length(world.xz-cameraPosition.xz);
   float cap=d*(.162+.061*layer.y);
   world.y=world.y*inversesqrt(1.+pow(max(0.,world.y)/cap,2.));
   vec4 clip=projectionMatrix*viewMatrix*vec4(world,1.);
   clip.z=clip.w*(1.-.0000018+.00000055*layer.y);
   gl_Position=clip;
 }`
const mountainFragment=common+`
 varying vec2 ridges;
 uniform sampler2D grain;
 void main(){
   vec3 dir=normalize(world-cameraPosition);
   float alt=max(dir.y,0.);
   float layer=ridges.y;
   vec2 p=vec2(world.x+world.z,world.y*.63);
   vec2 rock=texture2D(grain,p*.00031).rg;
   float shade=.48+.43*ridges.x+rock.r*.16;
   float snow=smoothstep(1850.,2400.,world.y+rock.g*330.);
   vec3 ridge=faceLight()*mix(vec3(.33,.42,.52),vec3(.83,.81,.87),snow)*shade;
   float sunward=pow(max(0.,dot(dir,sun)),5.);
   float mist=smoothstep(.0,.092,alt)*(.81-.154*layer);
   vec3 tint=fogTint*mix(vec3(1.),vec3(.65,.65,.86),smoothstep(0.,.17,alt));
   tint+=vec3(.18,.089,.058)*climate.y*sunward;
   vec3 col=mix(fogTint,mix(tint,ridge,mist),visibility);
   gl_FragColor=vec4(col,1.);
   #include <colorspace_fragment>
 }`
const cityVertex=`
 attribute vec4 form;
 varying vec4 data;
 varying vec3 world;
 uniform float depth;
 void main(){
   data=form;world=position;
   vec4 p=viewMatrix*vec4(world,1.);
   // Remap only camera-space depth after the close-detail range. Screen
   // position and perspective stay exact, with no far-clip change for the city.
   float nearEdge=depth*.72,span=depth*.243,d=max(0.,-p.z-nearEdge);
   vec4 clip=projectionMatrix*p;
   if(d>0.){
     float z=nearEdge+span*d/(d+span);
     clip.z=clip.w*(-projectionMatrix[2][2]+projectionMatrix[3][2]/z);
   }
   gl_Position=clip;
 }`
const cityFragment=common+`
 varying vec4 data;
 uniform float localRange;
 float noise21(vec2 p){
   vec3 q=fract(p.xyx*vec3(.113,.119,.101));
   q+=dot(q,q.zxy+19.19);
   return fract((q.x+q.y)*q.z);
 }
 void main(){
   float d=distance(world.xz,cameraPosition.xz);
   float reveal=smoothstep(localRange-28.,localRange+109.,d);
   float sky=1.-smoothstep(895.,1440.,d);
   float alpha=visibility*reveal*sky;
   if(alpha<.01)discard;
   vec3 n=normalize(cross(dFdx(world),dFdy(world)));
   float side=abs(n.x);
   float width=mix(data.x,data.y,side);
   float key=data.w,top=data.z-world.y;
   vec3 col=faceLight()*(.42+.14*fract(key*.381));
   if(key>=0.){
     vec2 p=vec2(width/2.56,world.y/3.6);
     vec2 fq=fract(p);
     float pane=noise21(floor(p)+key);
     float floorBank=noise21(vec2(floor(p.y),key));
     float ledge=1.-smoothstep(.3,1.36,abs(top));
     float trim=smoothstep(.26,.45,abs(fq.y-.5));
     float rib=smoothstep(.35,.47,abs(fq.x-.5));
     float glazing=smoothstep(.12,.47,abs(fract(width*.047+key*.31)-.5));
     float spine=1.-smoothstep(.26,1.,abs(width-5.*sin(key)));
     trim=max(trim,rib*.74);
     vec3 edge=mix(vec3(.11,.77,1.),vec3(1.,.28,.13),step(.4,fract(key*.131)));
     vec3 window=mix(vec3(.66,.81,1.),vec3(1.,.59,.21),floorBank);
     float on=step(.84,pane*.65+floorBank*.56)*(.19+.75*air.w);
     col*=.56+.29*floorBank+.23*glazing;
     col+=.12*glazing*climate.x*vec3(.42,.65,.81);
     col+=spine*air.w*.32*edge*step(.53,fract(key*.239));
     col+=window*on*(.42+.36*pane)*(1.-trim);
     col+=ledge*edge*(.13+.94*air.w);
     col+=vec3(.056,.091,.14)*climate.x*(1.-trim);
   }else{
     col*=mix(vec3(1.54,.41,.17),vec3(1.24),step(.55,fract(world.y/13.)));
     col+=vec3(1.,.075,.03)*step(top,1.47)*(.32+.74*air.w)*smoothstep(.15,.94,sin(time*3.1));
   }
   float a=alpha*(.91-.45*smoothstep(240.,1300.,d))*smoothstep(-3.,25.,world.y);
   gl_FragColor=vec4(mix(fogTint,col,a),alpha);
   #include <colorspace_fragment>
 }`
export function createHorizon(scene){
 const {grain,flash,sun,air,fogTint,climate,time}=scene.userData.street
 const depth={value:420},localRange={value:230},visibility={value:1}
 const uniforms={grain,flash,sun,air,fogTint,climate,time,depth,localRange,visibility}
 const city=cityMesh()
 function add(geo,vertexShader,fragmentShader,buildings){
   const mat=new T.ShaderMaterial({uniforms,vertexShader,fragmentShader,
     side:buildings?T.FrontSide:T.DoubleSide,transparent:buildings})
   const mesh=new T.Mesh(geo,mat)
   mesh.renderOrder=buildings?-10:5;mesh.frustumCulled=false;mesh.userData.horizon=true
   mesh.visible=false;scene.add(mesh)
   return mesh
 }
 const range=add(mountains(),mountainVertex,mountainFragment,false)
 const skyline=add(city.geo,cityVertex,cityFragment,true)
 return function update(g,camera,q){
   const {x,z}=camera.position
   const distance=max(abs(x),abs(z))
   visibility.value=max(0,min(1,(7170-distance)/550))*(1-.94*(g.mist||0)**2)*(1-.59*(g.rain||0))
   range.visible=visibility.value>.012
   skyline.visible=false
   if(!range.visible)return
   depth.value=camera.far
   localRange.value=q.level===0?174:q.level===1?232:285
   city.refresh(x,z)
   skyline.visible=city.geo.drawRange.count>0
 }
}

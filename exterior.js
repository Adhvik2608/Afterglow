// Only visible cells have GPU transforms. The immutable vertex templates are
// shared by all 10,000 blocks, independent of travel distance and route.
import {uploadPrefix,uploadBatch} from './instance-range.js'
import * as T from 'three'
import {exteriorAtlas,kit} from './exterior-kit.js'
import {district,districts,addressLot,LIMIT,ROAD} from './districts.js'
import {wheelSpeed} from './pier-ride.js'
import {landmarkStyles,CABINS} from './landmarks.js'
import {Sheet} from './boulevard.js'
import {streetLight} from './building-finishes.js'
const {abs,max,min,floor,PI}=Math,N=LIMIT/ROAD,R=3,capacity=(R*2+1)**2
import {blockType,hash} from './exterior-grid.js'
export {blockType,streetLight}
function waterfall(scene){
 return new T.ShaderMaterial({side:T.DoubleSide,uniforms:{tick:{value:0},fogTint:{value:scene.fog.color},density:{value:.008},sun:{value:0}},
  vertexShader:`
   varying vec2 sheet;varying float dist;
   void main(){
    sheet=position.xy;
    vec4 p=modelViewMatrix*instanceMatrix*vec4(position,1.);
    dist=-p.z;
    gl_Position=projectionMatrix*p;
   }`,
  fragmentShader:`
   varying vec2 sheet;varying float dist;
   uniform float tick,density,sun;
   uniform vec3 fogTint;
   void main(){
    float y=sheet.y;
    float x=sheet.x+.19*sin(1.2*y+tick*5.+sheet.x*.27);
    float lines=sin(x*7.)*.13+sin(x*2.77)*.2+sin(x*4.76)*.14;
    float surge=.54+.27*sin(1.2*y+tick*11.+lines*6.)+.2*sin(y*.36+tick*5.+x*.57);
    float a=clamp(lines+surge+(1.-smoothstep(0.,3.,y))*.66,0.,1.);
    vec3 water=mix(vec3(.017,.18,.26),vec3(.77,.93,1.),a)*(.56+.44*sun);
    gl_FragColor=vec4(mix(fogTint,water,exp(-dist*dist*density*density)),1.);
    #include <colorspace_fragment>
   }`})
}
function signage(tiles,id){
 const sheet=new Sheet(tiles),v=(x,y,z)=>new T.Vector3(x,y,z)
 sheet.quad(v(10.97,0,17),v(11.14,0,17),v(11.14,8.5,17),v(10.97,8.5,17),0x6c7481)
 sheet.quad(v(3.07,7.78,17),v(11.14,7.78,17),v(11.14,8.1,17),v(3.07,8.1,17),0x535e71)
 sheet.quad(v(3.05,6.74,17.08),v(10.81,6.74,17.08),v(10.81,8.68,17.08),v(3.05,8.68,17.08),0xffffff,'area'+id)
 return [sheet]
}
export function buildExterior(scene,parentMap,surfaces,weather){
 scene.userData.shopWindows={map:parentMap,weather}
 const {map,tiles}=exteriorAtlas(parentMap)
 const solid=new T.MeshBasicMaterial({map,side:T.DoubleSide,alphaTest:.32,vertexColors:true})
 const light=new T.MeshBasicMaterial({map,side:T.DoubleSide,alphaTest:.007,vertexColors:true,transparent:true,blending:T.AdditiveBlending,depthWrite:false})
 streetLight(solid,weather)
 light.forceSinglePass=true
 const falls=waterfall(scene),mats=[solid,solid,falls,light]
 const types={},batches=[],signs=[]
 function batch(sheets){
   const list=[]
   for(let i=0;i<sheets.length;i++){
    if(!sheets[i].v.length)continue
    const mesh=new T.InstancedMesh(sheets[i].make(mats[i]).geometry,mats[i],capacity)
    mesh.count=0;mesh.frustumCulled=false;mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    list.push({mesh,tier:i});batches.push(mesh);scene.add(mesh)
   }
   return list
 }
 for(const [name,count] of Object.entries({ridge:3,dune:3,hills:3,canyon:3,downtown:3,suburban:2,bridge:2,port:2,beach:2,coast:2,industrial:1,garden:1,street:1,rail:1,parkLights:1,end:1,...landmarkStyles})){
   const list=types[name]=[]
   for(let i=0;i<count;i++){
     const parts=batch(kit(tiles,name,i))
     if(parts.length)surfaces?.register(name,i,parts[0].mesh.geometry)
     list.push(parts)
   }
 }
 for(let i=0;i<districts.length;i++)signs.push(batch(signage(tiles,i)))
 const matrix=new T.Matrix4(),box=new T.Box3()
 let near=90,halo=145
 function draw(list,x,z,turn,d2){
  const a=turn*PI*.5,c=Math.round(Math.cos(a)),s=Math.round(Math.sin(a))
  matrix.makeRotationY(a).setPosition(x+66*(1-c-s),0,z+66*(1-c+s))
  for(let i=0;i<list.length;i++){
   const p=list[i]
   if(p.tier===1&&d2>near||p.tier===3&&d2>halo)continue
   const m=p.mesh
   m.setMatrixAt(m.count++,matrix)
  }
 }
 function rotatePier(x,z,time,d2){
  const wheel=types.carousel[0],cars=types.cabin[0][0].mesh,angle=time*wheelSpeed
  matrix.makeRotationZ(angle).setPosition(x+66,31,z+48.5)
  for(let i=0;i<wheel.length;i++){
   const part=wheel[i]
   if(part.tier===3&&d2>halo)continue
   part.mesh.setMatrixAt(part.mesh.count++,matrix)
  }
  for(let i=0;i<CABINS;i++){
   const a=i*2*PI/CABINS+angle
   matrix.makeTranslation(x+66+Math.cos(a)*24.9,31+Math.sin(a)*24.9,z+48.5)
   cars.setMatrixAt(cars.count++,matrix)
  }
 }
 return function update(g,camera,q,vd,frustum){
  const cx=camera.position.x,cz=camera.position.z,ix=floor(cx/ROAD),iz=floor(cz/ROAD)
  const range=vd*vd
  near=(q.level===0?67:122)**2;halo=(vd*.65)**2
  light.opacity=(.04+.42*g.lampGain)*(q.level?1:.74)
  solid.color.setRGB(.86+g.day*.49+g.sunset*.42,.89+g.day*.48-g.sunset*.13,.99+g.day*.36-g.sunset*.27)
  falls.uniforms.sun.value=g.day;falls.uniforms.tick.value=g.time;falls.uniforms.density.value=scene.fog.density
  for(let i=0;i<batches.length;i++)batches[i].count=0
  for(let i=max(-N-1,ix-R);i<=min(N,ix+R);i++)for(let j=max(-N-1,iz-R);j<=min(N,iz+R);j++){
   const x=i*ROAD,z=j*ROAD,xd=max(0,abs(cx-x-66)-66),zd=max(0,abs(cz-z-66)-66),d2=xd*xd+zd*zd
   if(d2>range)continue
   const name=blockType(i,j)
   if(name==='core')continue
   box.min.set(x,-2,z);box.max.set(x+ROAD,220,z+ROAD)
   if(!frustum.intersectsBox(box))continue
   if(name==='end'){
    if((i===N||i===-N-1)&&(j===N||j===-N-1))continue
    // The street now joins a continuous coast.
    continue
   }
   if(name==='ridge'||name==='dune'){
     draw(types[name][hash(i,j)%3],x,z,0,d2)
     continue
   }
   const coastal=name==='pier'||name==='strand'||name==='bridge'||name==='beach'||name==='coast'||name==='port'
   draw(name==='park'||name==='suburban'||name==='downtown'?types.parkLights[0]:coastal?types.rail[0]:types.street[0],x,z,0,d2)
   const h=hash(i,j)
   if(!(i>=10&&i<16&&j>=-33&&j<=-31)&&name!=='suburban'&&name!=='downtown'&&(h&64)&&d2<near*1.4)draw(signs[district(x+66,z+66)],x,z,(h>>>10)%4,d2)
   if(name==='park')continue
   const list=types[name],address=addressLot(i,j)
   let style=(h>>>7)%list.length
   if(address&&name==='port')style=1
   if(name==='coast'||name==='beach')style=h%5===3?1:0
   if(name==='summit')style=i===-21?0:1
   if(name==='deco')style=j&1
   draw(list[style],x,z,address||name==='suburban'||name==='downtown'||landmarkStyles[name]?0:(h>>>12)%4,d2)
   if(name==='pier')rotatePier(x,z,g.time,d2)
  }
  let count=0
  for(let i=0;i<batches.length;i++){
   const mesh=batches[i]
   if((mesh.visible=mesh.count>0)){uploadPrefix(mesh.instanceMatrix,mesh.count);count+=mesh.count}
  }
  return count
 }
}

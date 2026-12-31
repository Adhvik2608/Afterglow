// Four seamless 128² materials share a 1 MiB GPU budget including mipmaps.
// Texture data is linear. Tiles: tarmac, oxidised steel, brick and concrete.
import * as T from 'three'
import {clamp,seeded} from './circuit.js'
const SIZE=128, MASK=SIZE-1, W=SIZE*2
function upload(data,w,h){
 const t=new T.DataTexture(data,w,h,T.RGBAFormat)
 t.wrapS=t.wrapT=T.RepeatWrapping
 t.generateMipmaps=true;t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter
 t.needsUpdate=true
 return t
}
function packColor(x){return clamp(Math.round(x*255),0,255)}
function tiles(){
 const paint=new Uint8Array(W*W*4),orm=new Uint8Array(paint.length),bump=new Uint8Array(paint.length)
 const h=new Float32Array(SIZE*SIZE),scrapes=new Float32Array(h.length),rnd=seeded(42852)
 const at=(x,y)=>((y&MASK)*SIZE+(x&MASK))
 const index=(x,y,m)=>4*((y+(m>>1)*SIZE)*W+x+(m&1)*SIZE)
 const tau=Math.PI*2/SIZE
 for(let m=0;m<4;m++){
  scrapes.fill(0)
  for(let j=0;j<43;j++){
   const sx=rnd()*SIZE,sy=rnd()*SIZE,dy=rnd()*.33-.18,len=4+rnd()*39,strength=rnd()
   for(let i=0;i<len;i++){
    const dx=m===0?dy:1,dz=m===0?1:dy
    scrapes[at(sx+i*dx,sy+i*dz)]=strength*(1-i/len)
   }
  }
  for(let y=0;y<SIZE;y++)for(let x=0;x<SIZE;x++){
   const a=index(x,y,m),j=at(x,y),f=rnd()-.5,k=scrapes[j]
   const oxide=.5+.23*Math.sin(tau*(2*x+3*y))+.21*Math.cos(tau*(3*x-y))+.1*Math.sin(tau*(7*x+5*y))
   let val=.78+.35*f,r=1,g=1,b=1,ao=1,rough=.7+.24*f,metal=0,e=.3*f
   if(m===0){
    // Chipped aggregate and directional tire wear.
    const aggregate=f>.38?.23:0,wear=.06*Math.cos(tau*7*x)+k*.2
    val+=aggregate-wear;e+=aggregate-wear;rough+=aggregate*.33-wear*.54
    ao=.88+.18*f
   }else if(m===1){
    const rust=clamp((oxide+.34*f-.59)*5,0,1),seam=y%32<2
    const rivet=(x%32-5)**2+(y%32-6)**2<6
    g-=rust*.66;b-=rust*.84
    val+=(rivet?.14:0)+k*.38;ao=seam?.46:.95
    metal=.94-rust*.86;rough=.29+.6*rust+.09*f-k*.18
    e=f*.06+.23*rust+(rivet?.6:0)-(seam?.34:0)-k*.4
   }else if(m===2){
    const bx=(x+16*(y>>4))%32,by=y%16,joint=Math.min(bx,by,32-bx,16-by)<1.25
    if(joint){e=-.46;val=.67;ao=.74}
    else{
     val+=.12*Math.cos((x-bx)*14+(y-by)*8)+oxide*.065;g=.73;b=.6
     e+=Math.min(3,bx,by,32-bx,16-by)*.082
    }
   }else{
    const pit=f<-.46
    e=f*.18-(pit?.39:0)-k*.17;ao=pit?.51:.94
    val+=oxide*.21-k*.19
   }
   h[j]=e
   paint[a]=packColor(r*val);paint[a+1]=packColor(g*val);paint[a+2]=packColor(b*val);paint[a+3]=255
   orm[a]=packColor(ao);orm[a+1]=packColor(rough);orm[a+2]=packColor(metal);orm[a+3]=255
   bump[a+3]=packColor(k)
  }
  for(let y=0;y<SIZE;y++)for(let x=0;x<SIZE;x++){
   const a=index(x,y,m),dx=h[at(x-1,y)]-h[at(x+1,y)],dy=h[at(x,y-1)]-h[at(x,y+1)]
   const k=.5/Math.sqrt(1+dx*dx+dy*dy)
   bump[a]=packColor(.5+dx*k);bump[a+1]=packColor(.5+dy*k);bump[a+2]=packColor(.5+k)
  }
 }
 return {albedoAtlas:{value:upload(paint,W,W)},ormAtlas:{value:upload(orm,W,W)},normalAtlas:{value:upload(bump,W,W)}}
}
// The fallback has no scene render. Bake the cool horizon and long hot cores
// of lamps separately from the live normal-map distortion.
function ribbons(){
 const w=256,h=128,data=new Uint8Array(w*h*4),rnd=seeded(13883)
 const lights=[[.113,.28,.021,1,.35,.07],[.184,.83,.049,.47,.8,1],[.256,.37,.023,1,.58,.14],
 [.32,.76,.014,.11,.45,.93],[.412,.21,.009,.99,.14,.015],[.57,.43,.013,.99,.045,.009],
 [.645,.86,.019,.39,.77,1],[.733,.22,.022,1,.51,.1],[.814,.66,.047,.53,.87,1],[.914,.11,.028,1,.22,.028]]
 for(let y=0;y<h;y++){
  const jitter=(rnd()-.5)*.014
  for(let x=0;x<w;x++){
   const i=(y*w+x)*4,u=x/w+jitter,v=y/h
   let r=.013,g=.025,b=.054
   for(let j=0;j<lights.length;j++){
    const p=lights[j],dx=(u-p[0])/p[2],dy=Math.abs(v-p[1])
    const falloff=1/(1+Math.min(dy,1-dy)**2*53)
    const k=(1.4/(1+5*dx*dx)+.15/(1+.4*dx*dx))*falloff*(.57+rnd()*.95)
    r+=p[3]*k;g+=p[4]*k;b+=p[5]*k
   }
   data[i]=packColor(r);data[i+1]=packColor(g);data[i+2]=packColor(b);data[i+3]=255
  }
 }
 return upload(data,w,h)
}
export const surfaceUniforms='uniform sampler2D albedoAtlas,ormAtlas,normalAtlas;'
export function createSurfaces(){
 const maps=tiles()
 const uniforms={...maps,streaks:{value:ribbons()}}
 // Keep static walls in their existing batches. Their positions and vertex
 // paint supply the texture projection and tint, with no new vertex attributes.
 function walls(scene,urban,stage){
  const used=new Set()
  scene.traverse(o=>{
   const mat=o.material
   if(!mat?.isMeshBasicMaterial||used.has(mat))return
   if(mat.userData.surface!=='barrier'&&!(urban&&mat.vertexColors&&!mat.map&&!mat.transparent&&!o.isInstancedMesh))return
   used.add(mat)
   mat.customProgramCacheKey=()=> 'vesper-barrier-v1'
   mat.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,maps,{surfaceStage:stage})
    shader.vertexShader='varying vec3 surfacePoint;\n'+shader.vertexShader.replace('#include <project_vertex>',
     '#include <project_vertex>\n surfacePoint=(modelMatrix*vec4(transformed,1.)).xyz;')
    shader.fragmentShader=surfaceUniforms+'uniform float surfaceStage; varying vec3 surfacePoint;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
     #include <color_fragment>
     vec3 eyeVector=cameraPosition-surfacePoint;
     float proximity=1.-smoothstep(32.,82.,length(eyeVector));
     vec3 face=normalize(cross(dFdx(surfacePoint),dFdy(surfacePoint)));
     vec3 wx=dFdx(surfacePoint),wy=dFdy(surfacePoint);
     if(surfaceStage<=14. && proximity>.001){
      vec2 planar=vec2(abs(face.z)>abs(face.x)?surfacePoint.x:surfacePoint.z,surfacePoint.y);
      if(abs(face.y)>.7)planar=surfacePoint.xz;
      vec2 tileUV=planar*vec2(.38,.49);
      // Alternate courses of brick, concrete sill and rubbed metal lip.
      float side=mod(floor((surfacePoint.x+surfacePoint.z)*.047),3.);
      vec2 tile=side<1.?vec2(0.,.5):side<2.?vec2(.5,.5):vec2(.5,0.);
      if(abs(face.y)>.7)tile=vec2(.5,0.);
      vec2 uvAtlas=tile+.007+fract(tileUV)*.486;
      vec2 gx=(abs(face.y)>.7?wx.xz:abs(face.z)>abs(face.x)?wx.xy:wx.zy)*vec2(.18468,.23814);
      vec2 gy=(abs(face.y)>.7?wy.xz:abs(face.z)>abs(face.x)?wy.xy:wy.zy)*vec2(.18468,.23814);
      vec3 albedo=textureGrad(albedoAtlas,uvAtlas,gx,gy).rgb;
      vec3 orm=textureGrad(ormAtlas,uvAtlas,gx,gy).rgb;
      vec4 relief=textureGrad(normalAtlas,uvAtlas,gx,gy);
      vec3 eye=normalize(eyeVector);
      float grazing=1.-abs(dot(eye,face));
      float lightness=clamp(.93+(relief.y-.5)*.84+.13*relief.a,.51,1.31);
      float wet=step(surfaceStage,5.);
      float gloss=(1.-orm.g)*(.28+.72*orm.b)*(.16+.84*grazing*grazing);
      vec3 base=diffuseColor.rgb*albedo*orm.r*lightness*1.31;
      base+=mix(vec3(.17,.21,.29),albedo*.37,orm.b)*gloss*(.25+.73*wet);
      diffuseColor.rgb=mix(diffuseColor.rgb,base,.79*proximity);
     }`)
   }
  })
 }
 // The road material also holds every texture via uniforms, so releaseTree
 // handles disposal exactly once when the active circuit is replaced.
 return {uniforms,walls}
}

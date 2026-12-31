import {glassRain} from './climate-view.js'
import {packed,variants,wakes,bursts,sprayCount} from './gpu-packing.js'
// Shared billboards. One instanced mesh per blend mode, persistent GPU attributes.
import * as T from 'three'
import {active,pointTo,yaw,pitch,roll,V,seeded,wrap,L,clamp} from './circuit.js'
import {tex,radial} from './world.js'
export function createEffects(scene){
 const rand=seeded(989)
 const root=new T.Group();scene.add(root)
 const tmp=V(),tmp2=V(),plane=new T.PlaneGeometry(1,1),m=new T.Matrix4(),rot=new T.Quaternion(),size=V(),attitude=new T.Euler(),rx=V(1,0,0),ground=new T.Quaternion().setFromAxisAngle(rx,-Math.PI/2)
 const sprayMap=tex(192,192,(c,w,h)=>{
  c.scale(2,2)
  for(let i=0;i<310;i++){
   let a=rand()*6.28,d=rand()*38,x=48+Math.sin(a)*d,y=48+Math.cos(a)*d,r=rand()*9+1
   let q=c.createRadialGradient(x,y,0,x,y,r)
   q.addColorStop(0,'rgba(192,220,255,.105)');q.addColorStop(1,'rgba(174,205,238,0)')
   c.fillStyle=q;c.fillRect(x-r,y-r,2*r,2*r)
  }
  // Fine grains and short entrained streaks break up the broad water plume.
  c.lineWidth=.46
  for(let j=0;j<1150;j++){
   const theta=rand()*6.28,d=rand()*43,x=48+Math.sin(theta)*d,y=48+Math.cos(theta)*d
   c.strokeStyle='rgba(193,228,253,'+(rand()*(1-d/45)*.85)+')'
   c.beginPath();c.moveTo(x,y);c.lineTo(x+(x-48)*rand()*.1,y-rand()*2.25);c.stroke()
  }
 })
 function inst(cap,mat){
  mat.alphaTest=.004;let o=new T.InstancedMesh(plane,mat,cap);o.instanceMatrix.setUsage(T.DynamicDrawUsage);o.frustumCulled=false;root.add(o);return o
 }
 let shade=inst(8,new T.MeshBasicMaterial({color:0x01020b,transparent:true,map:radial('#ffffff',.67),depthWrite:false,opacity:.98}))
 let trails=inst(24,new T.MeshBasicMaterial({map:radial('#ffffff',1.58),transparent:true,blending:T.AdditiveBlending,opacity:.9,depthWrite:false}))
 const mist=inst(96,new T.MeshBasicMaterial({map:sprayMap,transparent:true,opacity:.43,depthWrite:false}))
 // Keep droplets attached to the road plane at the base. Opacity tracks
 // the age of each wake and fades continuously at the end of its life.
 mist.material.defines={...mist.material.defines,...variants.plume}
 mist.material.customProgramCacheKey=()=> 'vesper-spray-age'
 mist.material.onBeforeCompile=shader=>{
  shader.vertexShader='varying float weight;varying float altitude;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
    #include <begin_vertex>
    weight=instanceMatrix[2][0];
    altitude=instanceMatrix[2][1]+position.y*instanceMatrix[1][1];
  `)
  shader.fragmentShader='varying float weight;varying float altitude;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
    #ifdef VESPER_SPRAY
    diffuseColor.a*=weight*smoothstep(0.,.26,altitude);
    if(diffuseColor.a<.006)discard;
    #endif
    #include <opaque_fragment>
  `)
 }
 const haze=inst(24,new T.MeshBasicMaterial({map:radial('#ffffff',3),blending:T.AdditiveBlending,transparent:true,depthWrite:false}))
 const paint=new T.Color()
 for(let i=0;i<24;i++){trails.setColorAt(i,paint.set(0xff2507));haze.setColorAt(i,paint.set(0x99caff))}
 function stamp(o,pos,ang,at,x,y,color=null){
  rot.setFromEuler(attitude.set(pitch(at),ang,roll(at),'YXZ')).multiply(ground);size.set(x,y,1)
  o.setMatrixAt(o.count,m.compose(pos,rot,size));if(color!==null)o.setColorAt(o.count,paint.set(color));o.count++
 }
 function billboard(o,x,y,z,w,h,cam,weight=1,altitude=0){
  size.set(w,h,1);tmp2.set(x,y,z)
  m.compose(tmp2,cam.quaternion,size)
  // Every vertex has local z=0. Store plume parameters in the unused third
  // basis column, preserving the affine last row and all projected positions.
  if(o===mist){m.elements[8]=weight;m.elements[9]=altitude}
  o.setMatrixAt(o.count++,m)
 }
 const frustum=new T.Frustum(),pv=new T.Matrix4(),bounds=new T.Sphere(tmp,12)
 const layers=[shade,trails,haze,mist]
 const usage={spray:0,peak:0,capacity:96}
 function update(g,grid,s,time,cam,q,menu,cockpit){
  const cap=Math.min(wakes[q.level]??96,q.sprayCap??96)
  frustum.setFromProjectionMatrix(pv.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse))
  shade.count=trails.count=haze.count=mist.count=0
  for(let i=0;i<8&&i<grid.length&&g.p<=15;i++){
   const car=grid[i],at=car.s,x=car.x,ds=wrap(at-s+L*.5,L)-L*.5
   if(Math.abs(ds)>135)continue
   pointTo(tmp,at,x,.026)
   if(i&&!frustum.intersectsSphere(bounds))continue
   const ang=yaw(at)-car.turn*.071
   let shadeOffset=g.p===9?1.5:g.p<=15&&g.p>10?.37:0
   tmp.x+=shadeOffset
   stamp(shade,tmp,ang,at,3.46+shadeOffset,7.4+shadeOffset)
   if(g.p>5)continue
   const boost=g.p===1&&!menu&&g.finishTime==null&&car.boosting&&Math.abs(ds)<65
   if(i||!cockpit){
    pointTo(tmp,at-3.36,x,.033)
    stamp(trails,tmp,ang,at-3.36,car.brake?1.06:.78,5.2,car.brake?0xff3406:0xff1902)
    if(!q.level||g.p===1){
     pointTo(tmp,at-2.22,x,.035)
     stamp(trails,tmp,ang,at-2.22,1.77,1.84,car.brake?0x9d1501:0x671203)
    }
    // A cold reflection under the diffuser lets the player read an opponent's
    // boost commitment even in spray. Share the taillight and mist batches.
    if(boost){
     const jet=.68+Math.min(1,car.v/85)*.55
     pointTo(tmp,at-3.72,x,.037)
     stamp(trails,tmp,ang,at-3.72,1.15,5.65*jet,0x00b6ff)
     pointTo(tmp,at-2.52,x,.22)
     billboard(haze,tmp.x,tmp.y,tmp.z,2.4,.76*jet,cam)
     haze.setColorAt(haze.count-1,paint.set(0x30ddff))
    }
   }
   if(i&&Math.abs(ds)<63&&q.level>0){
    pointTo(tmp,at-2.52,x,.33);billboard(haze,tmp.x,tmp.y,tmp.z,1.9,.81,cam);haze.setColorAt(haze.count-1,paint.set(0xff2407))
   }
   if((!i&&cockpit)||g.p>4||Math.abs(ds)>65)continue
   const power=menu?(i?.82:.18):g.finishTime!=null&&!i?.55:Math.min(1,car.v/80)
   if(power<.08)continue
   const n=sprayCount(q,cap-mist.count,Math.abs(ds),power)
   const volume=Math.sqrt(power)*(g.p===1?1:.78)
   for(let k=0;k<n;k++){
    let t=(time*(menu?.42:1.44)+k*.414+i*.367)%1
    let side=k%2?1:-1
    let len=t*(i?7.6:4.1)*power
    // Keep individual droplets off the near clip plane when drafting.
    const depth=Math.abs(ds-2-len)
    if(cockpit&&depth<1.25)continue
    const jiggle=.17*Math.sin(k*31+t*4.5)
    const altitude=.105+t*power*(i?1.58:.98)+t*jiggle
    pointTo(tmp,at-2.07-len,x+side*(.81+t*power*(i?1.15:1.04)+jiggle*t),altitude)
    // Tighten billboards near the lens to bound alpha fill while drafting.
    const limit=Math.min(1,Math.max(0,cam.position.distanceTo(tmp)-.55)*.34)
    const scale=cockpit?Math.min(limit,(depth-1.25)*.22):limit
    if(scale<.06)continue
    let swell=(.77+t*(i?5.9:4.1))*volume*scale
    billboard(mist,tmp.x,tmp.y,tmp.z,swell,swell*.71,cam,(1-t*t)*(1-t*.42),altitude)
   }
  }
  usage.spray=mist.count;usage.peak=Math.max(usage.peak,mist.count)
  for(let j=0;j<layers.length;j++){
   const layer=layers[j]
   layer.visible=layer.count>0
   if(layer.visible){
    layer.instanceMatrix.needsUpdate=true
    if(layer.instanceColor)layer.instanceColor.needsUpdate=true
   }
  }
  mist.material.opacity=q.level===0?.78:.66
 }
 return {update,root,usage}
}
// Rain, peripheral velocity streaks and sparks share one line buffer. All three
// are rendered behind the cockpit. The active rain count grows backwards.
export function precipitation(){
 const group=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,0,5)
 const rainCount=768,rayCap=44,sparkStart=rainCount+rayCap,sparkCount=56,total=sparkStart+sparkCount
 const pos=new Float32Array(4*total),rgb=new Float32Array(6*total),seed=new Float32Array(4*total),rand=seeded(327)
 const geometry=new T.BufferGeometry(),aPos=new T.BufferAttribute(pos,2).setUsage(T.DynamicDrawUsage)
 geometry.setAttribute('position',aPos);geometry.boundingSphere=new T.Sphere(new T.Vector3(),3)
 // Preprojected streaks bypass world/view matrices, fog and scene lighting.
 const mat=new T.ShaderMaterial({defines:variants.weather,transparent:true,vertexColors:true,blending:T.AdditiveBlending,depthTest:false,depthWrite:false,
  vertexShader:`varying mediump vec3 tint;
    void main(){
      tint=color;
      #ifdef VESPER_RAIN_STREAKS
       gl_Position=vec4(position.xy,0.,1.);
      #else
       gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      #endif
    }`,
  fragmentShader:`varying mediump vec3 tint;
    void main(){
      gl_FragColor=vec4(tint,.83);
      #include <colorspace_fragment>
    }`
 })
 const mesh=new T.LineSegments(geometry,mat);mesh.frustumCulled=false;group.add(mesh)
 for(let i=0;i<total;i++){
  for(let k=0;k<4;k++)seed[i*4+k]=rand()
  let k=i*6,v=.008+Math.pow(seed[i*4+2],2)*.056
  if(i<rainCount){rgb[k]=.0002;rgb[k+1]=.0004;rgb[k+2]=.001;rgb[k+3]=v*.61;rgb[k+4]=v*.85;rgb[k+5]=v}
  else if(i<sparkStart){
   // Fade from the distant tail to a fine ice-blue tip.
   const light=.064+seed[i*4+3]*.32
   rgb[k+3]=light*.06;rgb[k+4]=light*.72;rgb[k+5]=light
  }else{rgb[k]=.28;rgb[k+1]=.03;rgb[k+2]=.001;rgb[k+3]=1;rgb[k+4]=.31+rand()*.4;rgb[k+5]=.03}
 }
 geometry.setAttribute('color',packed('color',rgb,3))
 let glass=null,prev=0,charge=0,travel=0,burst=0,sparkLife=0,lastSpark=0
 function drawWeather(renderer,g,t,q,menu,cockpit){
  if(g.p>6){charge=lastSpark=0;return}
  const dt=clamp(t-prev,0,.05);prev=t
  const speed=menu?0:g.v/100,at=wrap(g.s,L),cityTunnel=(g.city&&at>1536&&at<1735)||(active.id==='monaco'&&at>=22*L/48&&at<29*L/48)
  const racing=!menu&&g.time>=0&&g.finishTime==null
  const moving=racing&&!g.stable&&g.p<=2
  if(!moving)charge=0
  else charge+=((g.boosting?1:g.slip?.22:0)-charge)*Math.min(1,dt*(g.boosting?14:8))
  const thrust=moving?clamp(charge+Math.max(0,speed-.69)*.84,0,1)*Math.min(1,speed*2.65):0
  const rays=Math.floor(thrust*(q.level===0?18:q.level===1?32:rayCap))
  travel+=dt*(.44+speed*1.76+thrust*.72)
  let num=cityTunnel?0:Math.min(rainCount,Math.max(0,q.drops|0))
  const glassDrops=g.roam?num:0
  if(glassDrops&&!glass)glass=glassRain(group)
  if(glass)glass.draw(renderer,g,t,glassDrops,cockpit)
  if(g.roam)num=0
  let start=rainCount-num,side=g.sparkSide||1
  for(let i=start;i<rainCount;i++){
   let j=i*4,k=i*4,v=1+seed[j+3]*1.6
   let x=(seed[j]*2.3+3.2e3-t*.15*v)%2.3-1.15,y=(seed[j+1]*2.3+5e4-t*v*1.26)%2.3-1.15
   let r=.015+.061*seed[j+2]
   pos[k]=x;pos[k+1]=y;pos[k+2]=x+.061*x*speed-r*.19;pos[k+3]=y+(y-.29)*speed*.096-r*(1-speed*.71)
  }
  // Accelerate streaks away from the vanishing point, alternating sides.
  // Restrict the effect to the outer fifth of the frame on each side.
  const horizon=cockpit?.04:.18
  for(let i=rainCount;i<rainCount+rays;i++){
    const j=i*4,k=i*4,phase=(seed[j]+travel*(.73+seed[j+1]*.74))%1
    const dir=i%2?-1:1,r=.61+phase*phase*.53
    const slope=(seed[j+2]-.48)*1.47
    const end=r+(.056+.185*seed[j+3])*(.25+.75*phase)*Math.min(1,phase*6)*thrust
    pos[k]=r*dir;pos[k+1]=horizon+r*slope
    pos[k+2]=end*dir;pos[k+3]=horizon+end*slope
  }
  num+=rays
  const strike=Math.min(sparkCount,bursts[q.level]??56,Math.max(0,q.sparks??sparkCount))
  if(racing&&g.spark>0&&g.p<=3&&strike){
    // Sparks can come from a short kerb strike or a longer wall scrape.
    // Normalize the burst to its own life so a short strike starts at the tyre.
    if(g.spark>lastSpark||!sparkLife||g.spark===lastSpark&&t-burst>=sparkLife){sparkLife=g.spark;burst=t}
    const age=clamp((t-burst)/sparkLife,0,1)
    // Collapse unused streaks to zero length when both effects share a draw.
    for(let k=(rainCount+rays)*4;k<sparkStart*4;k+=4){
      pos[k]=pos[k+1]=pos[k+2]=pos[k+3]=0
    }
    for(let i=sparkStart;i<sparkStart+strike;i++){
      const j=i*4,k=i*4,v=(seed[j]+.28)*age
      const x=side*((cockpit?.51:.17)+v*.72+seed[j+1]*.18)
      const y=(cockpit?-.14:-.32)+v*(seed[j+2]-.38)*.89-v*v*.56+seed[j+3]*.16
      const len=(.025+.12*seed[j+1])*(1-age*age)
      pos[k]=x;pos[k+1]=y;pos[k+2]=x+side*len;pos[k+3]=y+len*((seed[j+2]-.38)*1.23-1.55*v)
    }
    num+=rayCap-rays+strike
  }
  lastSpark=racing&&g.p<=3?g.spark:0
  if(!num&&!glassDrops)return
  mesh.visible=num>0
  if(num){geometry.setDrawRange(start*2,num*2);aPos.needsUpdate=true}
  renderer.autoClear=false;renderer.render(group,camera);renderer.autoClear=true
 }
 drawWeather.prepare=renderer=>renderer.compile(group,camera)
 drawWeather.dispose=()=>{glass?.dispose();geometry.dispose();mat.dispose()}
 return drawWeather
}

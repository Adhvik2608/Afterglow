import {CONTACT,RAIN,GLOW} from './graph.js'
import {filmTable,shader} from './resolve.js'
import * as T from 'three'
import {makeWorld} from './world.js'
import {makeCar,releasePaint} from './car.js'
import {festival} from './festival.js'
import {neonGates} from './rush-gates.js'
import {createGhost} from './ghost.js'
import {createField} from './field.js'
import {createEffects,precipitation} from './particles.js'
import {broadcastCamera} from './broadcast-camera.js'
import {createCockpit} from './cockpit.js'
import {V,pointTo,yaw,bend,mix,clamp,active,pitch,roll} from './circuit.js'
const up=V(0,1,0),poses=[[0,2.12,7.48,1.03,-4.8,58],[0,3.72,10.4,.7,-6,56],[0,1.2,-.38,1.07,-8.3,72],[0,1.53,-6.8,.89,1.3,58]]
const menuGrid=[0,13,24,31,44,50,58,66].map((d,i)=>({x:[-1.85,1.3,-1.84,1.35,-1.9,1,-2,3][i],s:0,offset:d,turn:0,v:0,brake:i?.24:.78}))
function releaseTree(obj,keepTextures=false){
 const closed=new Set()
 function drop(x){if(x&&!closed.has(x)){closed.add(x);x.dispose?.()}}
 obj.traverse(o=>{
  drop(o.geometry)
  if(o.isInstancedMesh)drop(o)
  const m=o.material
  if(!m)return
  drop(m)
  if(!keepTextures){
   for(const k in m)if(m[k]?.isTexture&&!m[k].isRenderTargetTexture)drop(m[k])
   if(m.uniforms)for(let k in m.uniforms){let t=m.uniforms[k].value;if(t?.isTexture&&!t.isRenderTargetTexture)drop(t)}
  }
 })
}
// The main resolve handles display conversion and optional split toning.
// An emissive prefilter uses a small, depth-free target only when budgeted.
function compositor(renderer,target){
 const scene=new T.Scene(),cam=new T.Camera()
 const glow=new T.WebGLRenderTarget(16,16,{depthBuffer:false})
 const uniforms={incoming:{value:null},handoff:{value:0},film:{value:filmTable()},clarity:{value:0},texel:{value:new T.Vector2()},visor:{value:0},clockTime:{value:0},velocity:{value:0},aspect:{value:1},frame:{value:target.texture},spark:{value:null},light:{value:0},grade:{value:0},pixel:{value:new T.Vector2()},delta:{value:new T.Vector2()},jet:{value:0}}
 const vertexShader='varying vec2 coord;void main(){coord=uv;gl_Position=vec4(position.xy,0.,1.);}'
 const glowMat=new T.ShaderMaterial({uniforms,vertexShader,fragmentShader:`
 varying vec2 coord;uniform sampler2D frame,incoming;uniform vec2 delta;uniform float handoff;
 vec3 bright(vec2 uv){
   vec3 c=texture2D(frame,uv).rgb;
   if(handoff>0.)c=mix(c,texture2D(incoming,uv).rgb,handoff);
   return c*smoothstep(.41,.96,max(c.r,max(c.g,c.b)));
 }
 void main(){
 vec2 alt=vec2(delta.x,-delta.y);
 vec3 c=(bright(coord+delta)+bright(coord-delta)+bright(coord+alt)+bright(coord-alt)+bright(coord))*.2;
 gl_FragColor=vec4(c,1.);
 }`})
 const mat=new T.ShaderMaterial({uniforms,vertexShader,defines:{VESPER_FILM:1,VESPER_VISOR:1,VESPER_SHARP:1,VESPER_BLOOM:1},fragmentShader:shader})
 const lean=new T.ShaderMaterial({uniforms,vertexShader,fragmentShader:shader})
 const screen=new T.Mesh(new T.PlaneGeometry(2,2),mat);screen.frustumCulled=false;scene.add(screen)
 function draw(q,p,jet,cockpit,time,speed,other,transition){
  const u=uniforms
  u.handoff.value=transition
  u.incoming.value=transition?other.texture:null
  u.texel.value.set(1/target.width,1/target.height)
  u.clarity.value=q.sharpen?1:0;u.aspect.value=target.width/target.height
  u.clockTime.value=time;u.velocity.value=Math.min(1,speed/92)
  u.visor.value=cockpit&&p<=2&&q.level>0&&q.options.visor!==false?1:0
  if(u.light.value&&(!q.bloom||p>9)){glow.dispose();u.spark.value=null}
  u.light.value=0;u.grade.value=q.grade&&p<=11?1:0;u.jet.value=jet
  if(q.graph&GLOW){
   const divisor=q.level===2?5:7
   glow.setSize(Math.max(8,Math.ceil(target.width/divisor)),Math.max(8,Math.ceil(target.height/divisor)))
   u.pixel.value.set(1/glow.width,1/glow.height)
   u.delta.value.copy(u.pixel.value).multiplyScalar(.29)
   screen.material=glowMat;renderer.setRenderTarget(glow);renderer.render(scene,cam);renderer.setRenderTarget(null)
   screen.material=mat;u.light.value=1;u.spark.value=glow.texture
  }
  screen.material=q.level>0?mat:lean
  renderer.render(scene,cam)
 }
 function prepare(q){
  screen.material=lean;renderer.compile(scene,cam)
  if(q.level>0){screen.material=mat;renderer.compile(scene,cam);screen.material=glowMat;renderer.compile(scene,cam)}
 }
 return {draw,glow,prepare,dispose(){uniforms.film.value.dispose();mat.dispose();lean.dispose();glowMat.dispose();screen.geometry.dispose()}}
}
export function renderer3D(canvas,context){
 const renderer=new T.WebGLRenderer({canvas,context,antialias:false,powerPreference:'high-performance',alpha:false,stencil:false})
 renderer.info.autoReset=false
 renderer.debug.onShaderError=(gl,program,v,f)=>{throw Error('WebGL shader: '+(gl.getShaderInfoLog(f)||gl.getShaderInfoLog(v)||gl.getProgramInfoLog(program)))}
 const camera=new T.PerspectiveCamera(45,1,.075,290)
 const mirror=new T.WebGLRenderTarget(8,8),target=new T.WebGLRenderTarget(8,8)
 target.texture.colorSpace=mirror.texture.colorSpace=T.SRGBColorSpace
 let scene,world,hero,step=-1,urban=null,prev=0,steerBody=0,kick=0,lift=0,dir=0
 let lightShow,rushMesh,overlay,field,fx,weather,ghost,routeKey=null
 let inclination=0,bank=0,grade=0,crossfall=0,instances=0
 function countInstances(renderer,scene,view,geometry){
   if(view===camera)instances+=this.isInstancedMesh?this.count:geometry.instanceCount
 }
 function observeInstances(o){
   if(o.isInstancedMesh||o.geometry?.isInstancedBufferGeometry)o.onBeforeRender=countInstances
 }
 const sideCamera=broadcastCamera()
 // Use one extra colour buffer only for the trackside broadcast. The
 // main target holds the outgoing view until the handoff has finished.
 let alternate=null,hudCamera=camera
 const previousLens=new T.PerspectiveCamera()
 function releaseBroadcast(){
   alternate?.dispose();alternate=null;sideCamera(null,null)
 }
 const pos=V(),aim=V(),center=V(),resolve=compositor(renderer,target)
 function ensure(city){
  if(urban===city&&routeKey===active.id)return
  if(scene)unload()
  urban=city;routeKey=active.id
  scene=new T.Scene()
  world=makeWorld(scene,mirror,city)
  lightShow=festival(scene);ghost=createGhost(scene);field=createField(scene);fx=createEffects(scene)
  weather=precipitation()
  scene.traverse(observeInstances)
 }
 function change(p){
  const id=p===1?1:p<=5?5:p<=8?8:p<=11?11:p
  world.stage(p)
  if(id===step)return
  if(hero){scene.remove(hero);releaseTree(hero)}
  step=id
  hero=makeCar({hero:true,color:0xff4b0a,number:7,brand:'AFTERGLOW',stage:id});scene.add(hero);hero.traverse(observeInstances)
 }
 function unload(){
  if(!scene)return
  releaseTree(scene);releasePaint()
  for(let i=0;i<world.skies.length;i++)world.skies[i]?.dispose()
  lightShow=rushMesh=null;scene=world=hero=field=fx=ghost=null;urban=routeKey=null;step=-1
  overlay?.dispose?.();overlay=null
  weather.dispose();weather=null
  releaseBroadcast();mirror.dispose();target.dispose();resolve.glow.dispose();resolve.dispose();scale=0
  renderer.renderLists.dispose()
 }
 let pw=0,ph=0,bw=0,bh=0,scale=0
 function resize(w,h,q){
  let outputRatio=Math.min(q.phone?(q.profile==='mp'?1.42:q.profile==='eco'?1.28:1.55):1.25,devicePixelRatio||1,q.phone?Math.sqrt((q.profile==='eco'?515000:q.profile==='mp'?825000:990000)/(w*h)):Infinity,(q.profile==='eco'?1280:q.profile==='showcase'?2048:1600)/w,(q.profile==='eco'?820:1100)/h)
  if(q.profile==='showcase'&&!q.phone&&!q.limited&&!q.memoryPressure)outputRatio=Math.min(devicePixelRatio||1,2,3840/w,2160/h)
  outputRatio=Math.min(outputRatio,(q.options?.outputSize||2160)/h)
  bw=Math.round(outputRatio*w);bh=Math.round(outputRatio*h)
  if(canvas.width!==bw||canvas.height!==bh)renderer.setSize(bw,bh,false)
  scale=0
 }
 function rescale(q,menu){
  const factor=menu?Math.min(q.limited?.7:1,q.scale):q.scale
  // A single planar reflection never exceeds 512 x 288 samples, including
  // portrait, high-DPI and menu views. No target allocation on the strip path.
  const mini=Math.min(q.mirror,menu?.30:1,q.reflectionSize/(Math.max(bw,bh)*factor),q.reflectionSize*.5625/(Math.min(bw,bh)*factor))
  const mw=Math.max(8,Math.round(bw*factor*mini)),mh=Math.max(8,Math.round(bh*factor*mini))
  if(scale===factor&&mirror.width===mw&&mirror.height===mh)return
  pw=Math.round(bw*factor);ph=Math.round(bh*factor);scale=factor
  if(pw!==target.width||ph!==target.height)sideCamera(null,null)
  target.setSize(pw,ph)
  mirror.setSize(mw,mh)
 }
 function local(out,x,y,z){return out.set(x,y+x*crossfall-z*grade,z).applyAxisAngle(up,dir).add(center)}
 function mirrorPass(show){fx.root.visible=show}
 function render(g,time,mode,menu,q){
   const p=g.p,city=g.city,dt=Math.min(.05,Math.max(0,time-prev));prev=time
   const start=urban!==city||routeKey!==active.id
   ensure(city);change(p);rescale(q,menu)
   let factor=bw/bh,z=menu?(city?14:23):g.s,x=menu?-1.85:g.x
   dir=yaw(z);pointTo(center,z,x,0)
   inclination=pitch(z);bank=roll(z)
   grade=Math.tan(inclination);crossfall=Math.tan(bank)
   camera.up.set(-crossfall,1,grade).normalize().applyAxisAngle(up,dir)
   renderer.info.reset();instances=0
   if(camera.view?.enabled)camera.clearViewOffset()
   camera.aspect=factor;camera.far=q.distance+10
   let transition=0,output=target
   if(mode!==4||menu||g.clipTime!=null||g.finishTime!=null)releaseBroadcast()
   const cockpit=mode===2&&!menu&&g.finishTime==null
   if(g.clipTime!=null){
    const t=g.clipTime,side=g.clipSide
    const cut=t<1.55?0:t<4.38?1:2
    const theta=cut===0?.16+t*.12:cut===1?2.84-(t-1.55)*.43:-.2
    const distance=(cut===1?6.8:8.3)*clamp(1.29/factor,1,1.45)
    const dx=clamp(side*Math.sin(theta)*distance,-7-x,7-x)
    local(camera.position,dx,cut===1?1.35+.45*Math.cos(t*2):2.4+Math.sin(t)*.52,Math.cos(theta)*distance)
    camera.lookAt(local(aim,0,.65,cut===1?0:-1))
    camera.fov=clamp(45+Math.max(0,1.52-factor)*32,44,84)
    if(!g.stable)camera.rotateZ(-side*.022*Math.sin(t))
   }else if(g.finishTime!=null){
    let tt=g.finishTime/6,side=x<0?1:-1
    let angle=side*(.24+1.06*(1-Math.cos(tt*Math.PI))*.5),dist=(6.53+.65*Math.sin(tt*4))*Math.max(1,Math.min(1.26,1.42/factor))
    local(camera.position,Math.sin(angle)*dist,1.08+.61*tt+.038*Math.sin(tt*8),Math.cos(angle)*dist)
    camera.lookAt(local(aim,0,.63,0));camera.fov=clamp(39*1.62/factor,36,90)
    camera.setViewOffset(bw,bh,side*.05*bw,0,bw,bh)
    camera.rotateZ(-side*.037*Math.sin(tt*3.14))
   }else if(menu){
    let portrait=factor<1.04,angle=.47,dist=7.04*Math.min(1.51,Math.max(1,1.55/factor))
    local(camera.position,-Math.sin(angle)*dist,1.48+Math.sin(time*.4)*.023,Math.cos(angle)*dist)
    camera.lookAt(local(aim,0,.75,0))
    camera.fov=37*(portrait?clamp(.868/factor,1,1.86):Math.min(1,1.68/factor))
    camera.setViewOffset(bw,bh,-bw*(portrait?.02:.129),-bh*(portrait?.019:.026),bw,bh)
   }else if(mode===4){
    kick=0
    const edit=sideCamera(camera,g,dt,factor,q.options?.height||0)
    if(edit.blend<1){
      transition=edit.blend
      if(!alternate){
        alternate=new T.WebGLRenderTarget(8,8)
        alternate.texture.colorSpace=T.SRGBColorSpace
      }
      const cap=q.memoryPressure||q.limited?960:1920
      const ratio=Math.min(1,cap/Math.max(pw,ph))
      if(!edit.outgoing)alternate.setSize(Math.max(1,Math.round(pw*ratio)),Math.max(1,Math.round(ph*ratio)))
      if(!edit.outgoing)output=alternate
    }
   }else{
    let dynamic=p<=2&&!g.stable,shock=g.shake*(dynamic?.52:.12),sway=dynamic?.61:.15,speed=g.v/90
    let lean=clamp(bend(z+13)*28,-.8,.8)
    if(start||g.time<0){steerBody=kick=lift=0}
    steerBody=mix(steerBody,g.turn*.52+lean*.48,1-Math.exp(-dt*8))
    kick=mix(kick,g.boosting?1:0,1-Math.exp(-dt*6))
    lift=mix(lift,g.brake,1-Math.exp(-dt*7))
    let wobble=dynamic?(Math.sin(time*32)+Math.sin(time*21))*.007*speed:0
    const params=poses[mode],rev=mode===3
    local(camera.position,params[0]+(cockpit?0:(-steerBody*.49+lean*.34)*sway)+Math.sin(31*time)*shock*.091,params[1]+wobble+Math.cos(30*time)*shock*.08,params[2]+(cockpit?0:speed*.35))
    camera.lookAt(local(aim,(rev?-1:1)*(steerBody*.34+lean*.65)*(cockpit?.28:1),params[3]+wobble*.4-lift*.077,params[4]))
    if(dynamic)camera.rotateZ((steerBody*.015+lean*.016)*(rev?-1:1)+wobble*.095+shock*.021*Math.sin(time*28))
    camera.fov=params[5]+kick*5+3*speed+(factor<1.2?13:0)
   }
   camera.updateProjectionMatrix();camera.updateMatrixWorld()
   // Multiplayer name tags follow the dominant image, even on frames
   // when the other lens is updating. Never alternate projected labels.
   hudCamera=camera
   if(g.live){
     const dominant=transition>=.5?alternate:target
     if(output===dominant)previousLens.copy(camera)
     else hudCamera=previousLens
   }
   let grid=menu?menuGrid:g.grid
   if(menu)for(let i=0;i<8;i++)menuGrid[i].s=z+menuGrid[i].offset
   const ride=menu||g.clipTime!=null?null:g.chassis
   pointTo(hero.position,z,x,.012+(ride?.heave||0))
   hero.rotation.set(inclination+(ride?.pitch||0),dir-grid[0].turn*(cockpit?.052:.12)+(ride?.kick||0),bank+(ride?.roll||0),'YXZ')
   hero.userData.update(menu?0:dt*(g.finishTime!=null?.21:1),menu?0:g.v,grid[0].turn,menu?1:grid[0].brake,time,menu?null:g.rotorTemp,menu?false:g.drs,menu?0:g.hit,ride)
   field(grid,p,z,time,menu?2:q.level,menu,mode===3,camera)
   fx.root.visible=!!(q.graph&CONTACT)
   if(fx.root.visible)fx.update(g,grid,z,time,camera,q,menu,cockpit)
   q.sprayPeak=fx.usage.peak
   if(g.rush&&!rushMesh)rushMesh=neonGates(scene)
   rushMesh?.(g)
   lightShow(g,camera,dt,q,menu)
   ghost(g,menu)
   world.draw(renderer,camera,time,q,z,mirrorPass,menu,output)
   resolve.draw(q,p,kick,cockpit,time,g.v,alternate,transition)
   if(q.graph&RAIN)weather(renderer,g,time,q,menu,cockpit)
   if(cockpit){
    if(!overlay)overlay=createCockpit()
    overlay.draw(renderer,g,time,factor)
   }
   q.instances=instances
   q.info(renderer)
   if(q.calls>q.tier.draws)throw Error("Tier exceeded draw-call budget")
 }
 function prepare(g,q){
   ensure(g.city);change(Math.min(g.p,16))
   renderer.compile(scene,camera)
   weather.prepare?.(renderer)
   resolve.prepare(q)
   // Poll the pinned Three program readiness API from the main scheduler.
   // Polling stops immediately on a cancelled job, timeout or context loss.
 }
 function ready(){
   const list=renderer.info.programs
   for(let i=0;i<list.length;i++)if(!list[i].isReady())return false
   return true
 }
 return {resize,render,unload,prepare,ready,renderer,get camera(){return hudCamera},get width(){return pw},get height(){return ph}}
}

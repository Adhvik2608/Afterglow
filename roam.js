import {living} from './lifestyle.js'
import {action} from './sandbox.js'
import {districtLight} from './district-light.js'
import {cityLayer} from './city-chart.js'
import {locate,bearing} from './geography.js'
import {radarInk} from './radar-ink.js'
import {jumpShot} from './jump-camera.js'
import {locateNames} from './convoy-labels.js'
import {projectScene,projectMarker,resetProjection} from './city-projection.js'
import {skyShow} from './sky-show.js'
import {createHorizon} from './horizon.js'
import {cutwayScene} from './cutway-render.js'
import {contactFX} from './street-contact-fx.js'
import {wheelView} from './pier-ride.js'
import {temporalResolve} from './aurora-resolve.js'
import {screenPass} from './city-resolve.js'
import {cityLighting} from './city-lighting.js'
import {footCamera} from './foot-camera.js'
import {buildInfrastructure} from './infrastructure.js'
import {buildOutskirts} from './outskirts.js'
import {castSolids} from './solid-contact.js'
import {streetCanvas,dropStreetCanvas} from './city-canvas.js'
import {gardens} from './gardens.js'
import {createAtlas} from './atlas.js'
import {disposeDriverViews} from './driver-model.js'
import {district,districts} from "./districts.js"
import {heightAt,terrainAt} from './terrain.js'
import {gesture} from './character-state.js'
import {driverRig} from './character-rig.js'
import {interactions} from './character-wheel.js'
import {cityHud,cityMap} from './city-director.js'
import {streetAtmosphere} from './street-atmosphere.js'
import {streetFX} from './city-fx.js'
import {streetStream} from './stream.js'
import {garage} from './garage.js'
import {pedestrians} from './traffic-people.js'
import {meetWorld} from './net-meet.js'
import * as T from 'three'
import {createDrive,pitch,span,offset,center,TAU,PI,sin,cos,abs,mod,clamp,streetNames,avenueNames} from './roam-drive.js'
import {buildCity} from './roam-city.js'
import {fleet} from './roam-cars.js'
import {createCockpit} from './cockpit.js'
import {precipitation} from './particles.js'

const cyan='#69f6ff',lime='#80ffbb',pink='#ff526b',amber='#ff6c2d',gray='#b6c8e1',paper='#ffffff',ink='rgba(4,10,25,.84)'
function disposeScenes(a,b){
 const free=new Set()
 function release(x){if(x&&!free.has(x)){free.add(x);x.dispose?.()}}
 function dispose(o){
   if(o.isInstancedMesh)release(o)
   release(o.geometry)
   if(!o.material)return
   if(Array.isArray(o.material)){o.material.forEach(release);return}
   release(o.material.map)
   const u=o.material.uniforms
   if(u)for(const k in u)if(u[k].value?.isTexture&&!u[k].value.isRenderTargetTexture&&!u[k].value.isDepthTexture)release(u[k].value)
   release(o.material)
 }
 a.traverse(dispose);b.traverse(dispose)
 a.clear();b.clear()
}

import {inRiver,reachIndex,reachDistricts} from './river-plan.js'
import {auroraLights} from './aurora-scene.js'
import {riverScene} from './river-scene.js'
import {riverBridgeScene} from './river-bridges.js'
import {riverTowersScene} from './river-towers.js'
import {streetScene} from './street-scene.js'
import {advanceClimate,weatherName,clockHour} from './climate.js'
import {handset} from './handset.js'
import {serviceBays} from './service-bays.js'
import {trafficLayer,indoorRadar} from './vector-map.js'
import {passageRadar} from './passage-radar.js'
import {walkInput} from './walk-input.js'
import {physical} from './settings-schema.js'
export function createRoam(renderer,q,level,settings,initial,mouseSteering){
 const {g,step:advance}=createDrive(level,settings)
 q.reconstruct=!!renderer
 g.flat=!renderer
 let jumpHeld=false
 function step(dt,keys,event){
   if(!g.garage)g.cityTime+=dt
   g.shared?.step(dt)
   movement.tick(dt);living(g,dt)
   const hide=g.room||g.walking||!inRiver(g.x,g.z)
   if(runsButton.hidden!==!!hide)runsButton.hidden=!!hide
   if(g.room){advanceClimate(g,dt);atlas.step(dt,keys);return}
   const jump=keys.has('Space')
   if(g.walking&&jump&&!jumpHeld)gesture(g,'jump')
   if(jump||jumpHeld)g.character.fastClimb=jump
   jumpHeld=jump
   if(g.walking&&g.flat)g.character.yaw=0
   advance(dt,keys,event)
 }
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(48,1,.085,420)
 scene.fog=new T.FogExp2(0x263867,.006);scene.background=new T.Color(0x263867)
 const coast=renderer&&buildOutskirts(scene,true)
 const city=buildCity(renderer?scene:null,g.surfaces),weather=renderer&&precipitation(),cockpit=renderer&&createCockpit()
 const streets=renderer&&streetScene(scene),towers=renderer&&riverTowersScene(scene)
 const reach=renderer&&riverScene(scene),bridges=renderer&&riverBridgeScene(scene)
 buildInfrastructure(renderer?scene:null,g.surfaces)
 const stream=renderer&&streetStream(scene),meet=meetWorld(renderer?scene:null,g),shop=garage(g,initial),cars=renderer&&fleet(scene,g),people=renderer&&pedestrians(scene,g)
 const parks=renderer&&gardens(scene,g.surfaces),atlas=g.atlas=createAtlas(renderer?scene:null,g,shop)
 const ambience=renderer&&streetAtmosphere(scene),contact=renderer&&contactFX(scene,g)
 const climate=Object.create(q),street=renderer&&streetFX(scene,g),rig=renderer&&driverRig(scene,g),surface={domElement:renderer?.domElement||document.getElementById('surface')},wheel=interactions(g,shop,surface,settings)
 const bays=renderer&&serviceBays(scene),phone=g.phone=handset(g,wheel,settings)
 const movement=walkInput(g,atlas,surface,settings,mouseSteering)
 const runsButton=document.querySelector('#hubOpen [data-key=night]')
 const shells=renderer&&skyShow(scene),neon=renderer&&auroraLights(scene)
 const horizon=renderer&&createHorizon(scene),links=renderer&&cutwayScene(scene)
 const target=new T.WebGLRenderTarget(16,16),view=new T.Scene(),cam=new T.Camera()
 target.texture.colorSpace=T.SRGBColorSpace
 const u=screenPass(view,target),light=renderer&&cityLighting(scene,renderer,u)
 const temporal=renderer&&temporalResolve(renderer,target,u)
 const radar=radarInk(),here={},shot=jumpShot()
 const screenMarker=new T.Vector3()
 const beacon=new T.Group()
 const mat=new T.MeshBasicMaterial({side:T.DoubleSide,transparent:true,opacity:.95,blending:T.AdditiveBlending,depthWrite:false})
 const ring=new T.Mesh(new T.RingGeometry(7.8,8.2,40),mat)
 ring.position.y=.067;ring.rotation.x=-PI/2
 const column=new T.Mesh(new T.CylinderGeometry(8,8,2.8,36,1,true),mat.clone())
 column.position.y=1.41;column.material.opacity=.075;beacon.add(column,ring);scene.add(beacon)
 const boomHit={}
 let boomLimit=Infinity,last=-1,mode=0,jet=0,orbit=0,preview=false
 function planar(c,w,h,t,q){
    const dt=clamp(t-last,0,.09);last=t;mode=0;surface.domElement=c.canvas
    q.calls=q.tris=q.instances=0
    movement.update();phone.tick()
    if(g.room){atlas.planar(c,w,h,q);return}
    wheel.camera(camera,t,dt,w/h);g.director?.camera(camera,t,w/h)
    if(g.walking||g.garage)shop.sync()
    atlas.update(g,camera,q);meet.draw(t,q)
    c.save();streetCanvas(c,w,h,t,g,q,camera);c.restore()
    wheel.post()
 }
 function draw(t,m,q){
   const msaa=settings.aa==='msaa'&&renderer.capabilities.maxSamples>=2&&!q.phone&&!q.memoryPressure?2:0
   if(target.samples!==msaa){target.dispose();target.samples=msaa;temporal.reset()}
   u.edgeAA.value=+(settings.aa!=='off'&&!msaa);u.contactLevel.value=settings.ao??2
   movement.update();phone.tick();u.photoTone.value=g.photo?(g.phoneTone||0):0;districtLight(g,u,q)
   const w=renderer.domElement.width,h=renderer.domElement.height
   if(g.room&&!g.wheelTrip){
     g.resolveMode="Interior"
     temporal.reset()
     target.setSize(Math.max(16,w*q.scale|0),Math.max(16,h*q.scale|0))
     renderer.info.reset();renderer.setRenderTarget(target);atlas.indoor(renderer,w,h,q)
     renderer.setRenderTarget(null)
     u.farPlane.value=420;u.focus.value=u.jet.value=u.heat.value=u.bloom.value=u.sunFade.value=0
     u.detail.value=q.level;u.px.value.set(1/target.width,1/target.height)
     u.grade.value=+!!q.grade;renderer.render(view,cam);q.info(renderer);last=t;return
   }
   const browsing=g.garage&&!g.netMenu
   if(g.walking||browsing||g.character.entry||g.radial||g.photo||g.director?.active||wheel.orbit)m=0
   const aspect=w/h,seat=m===2,rev=m===3,wide=m===1
   mode=m;g.viewMode=m
   const dt=clamp(t-last,0,.09);last=t
   const cut=g.cameraCut
   if(g.cameraCut){g.shotBlend=0;boomLimit=Infinity;g.cameraCut=false}
   jet+=((g.boosting?1:0)-jet)*(1-Math.exp(-dt*7))
   const look=!g.walking&&!rev&&!browsing&&!g.photo&&!wheel.orbit&&!g.director?.active
   const a=g.a+(look?g.lookYaw||0:0),dx=sin(a),dz=-cos(a)
   let d=seat?-.21:rev?2.8:wide?10.5:7.47
   let height=(seat?1.29:rev?1.82:wide?4.6:1.97)+(settings.height||0)*(seat?.074:.51)
   // Only shorten for real occlusion. Retain the selected yaw and pitch.
   if(look&&!seat){
     const cache=g.surfaces.roadside(g.x,g.z)
     const pitch=g.lookPitch||0
     let limit=d
     if(castSolids(boomHit,cache,g.x,g.z,(g.vehicleY||0)+1.12,-dx*d,-dz*d,height-1.12+d*pitch,.21,.18,-.18))
       limit=Math.max(.55,d*boomHit.t-.07)
     if(limit<d||boomLimit<d){
       boomLimit=boomLimit>=limit?limit:boomLimit+(limit-boomLimit)*(1-Math.exp(-9*dt))
       d=boomLimit
     }
     height+=d*pitch
   }else boomLimit=Infinity
   const landing=(!g.stable&&!g.walking&&!browsing)?(g.landingPulse||0):0
   const shake=g.stable?0:g.shake*.088+Math.min(.05,landing*.038)+(g.roughness||0)*Math.min(g.v/45,1)*.019
   if(!g.stable&&!seat&&!g.walking&&!browsing)height-=Math.min(.14,landing*.115)
   camera.far=(g.x>6130&&g.x<21300&&abs(g.z)<7000)?1100:420
   camera.fov=(seat?(settings.cockpitFov||73):rev?59:(settings.vehicleFov||48)+(wide?8:0))+Math.max(0,1.5-aspect)*30
   if(camera.far>900&&!seat&&!rev&&!g.walking&&!browsing)camera.fov+=5
   const blend=1-g.exit*g.exit*(3-2*g.exit)
   if(!seat&&!rev)d=3.55+(d-3.55)*blend
   camera.far*=((settings.distanceScale??100)+(settings.extension||0)*.09)*.01
   camera.aspect=aspect
   if(preview&&!browsing)camera.clearViewOffset()
   camera.updateProjectionMatrix()
   const p=g.character
   let cx=g.x,cz=g.z
   if(p.entry){
     cx=g.park.x*blend+p.boardX*(1-blend);cz=g.park.z*blend+p.boardZ*(1-blend)
   }
   if(g.walking){
    height=1.61+.36*p.height-.23*p.crouch
    p.look+=(.16*sin(g.time*1.37)-p.look)*Math.min(1,dt*6)
   }
   camera.position.set(cx-d*dx+sin(t*41)*shake,height+cos(t*24)*shake,cz-d*dz)
   const aim=rev?-23:g.walking?2.1:15
   camera.lookAt(cx+aim*dx,seat?1.12:wide?.22:rev?.8:g.walking?.74:height>3?-4:.31,cz+aim*dz)

   if(browsing){
     if(!preview){orbit=g.previewAngle;shop.sync()}
     orbit+=(g.previewAngle-orbit)*(1-Math.exp(-dt*8))
     const angle=(g.walking?g.park.a:g.a)-.85+orbit+(g.stable?0:sin(t*.24)*.23)
     const x=g.walking?g.park.x:g.x,z=g.walking?g.park.z:g.z
     const dist=g.portrait?Math.max(5.5,4.93/aspect):Math.max(6.5,6.63/(aspect*(1-g.previewWidth)))
     camera.fov=g.portrait?63:43
     camera.position.set(x-dist*sin(angle),1.93+sin(t*.36)*.22,z+dist*cos(angle))
     camera.lookAt(x,.73,z)
     if(g.previewDriver){
       const a=g.walking?g.park.a:g.a
       g.showX=x-3.2*sin(a)-.72*cos(a);g.showZ=z+3.2*cos(a)-.72*sin(a)
       g.showAngle=a+Math.PI+orbit+.34
       g.showTime=t
       const dist=g.portraitShot?(g.portrait?2.06:.93):g.portrait?6.75:2.78
       camera.fov=40
       camera.position.set(g.showX-.12*cos(a)-dist*sin(a),g.portraitShot?(g.drivers[g.driver].build?1.54:1.65):1.33,g.showZ-.12*sin(a)+dist*cos(a))
       camera.lookAt(g.showX,g.portraitShot?(g.drivers[g.driver].build?1.455:1.55):g.portrait?.94:.91,g.showZ)
     }
     camera.setViewOffset(w,h,g.portrait?0:-w*g.previewWidth*.5,g.portrait?h*.31:0,w,h)
   }
   preview=browsing
   wheel.camera(camera,t,dt,aspect)
   const baseY=g.walking&&!browsing&&Number.isFinite(p.floorY)?p.floorY:browsing&&g.previewDriver?heightAt(g.showX,g.showZ):g.vehicleY??heightAt(g.x,g.z)
   if(!g.photo&&!wheel.orbit)camera.position.y+=baseY
   if(g.walking&&!browsing&&!g.photo&&!wheel.orbit&&!g.radial&&!rev){
     footCamera(camera,g,cx,cz,baseY,dt,aspect,settings)
   }else if(!browsing&&!g.photo&&!wheel.orbit&&!g.walking){
     const trackY=heightAt(camera.position.x,camera.position.z)
     camera.position.y=Math.max(trackY+.48,camera.position.y)
     if(!seat&&!rev){
       const slope=g.roadPitch||0
       camera.position.y+=Math.max(-.45,-slope*d*.64)
       camera.lookAt(cx+aim*dx,baseY+(wide?.22:.31)+slope*aim*.52+(camera.far>900?.45:0),cz+aim*dz)
     }
   }
   if(look){
     if(seat)camera.rotateX(-(g.lookPitch||0))
     if(seat&&!g.stable)camera.rotateZ(clamp(g.roll*(seat?.66:.38)-.001*g.ay-.12*(g.roadBank||0),-.073,.073))
   }
   shot(camera,g,dt,look&&!seat&&!g.stable&&settings.jumpCam&&!g.meet?.active&&g.mode==='Cruise'&&!g.activity?.active&&!g.radial)
   g.director?.camera(camera,t,aspect)
   if(g.wheelTrip)wheelView(camera,g,aspect)
   if(g.impactPulse&&!g.stable&&!g.walking&&!browsing&&!g.director?.active&&!g.photo){
     const h=g.impactPulse,age=(g.time-h.time)
     if(age>=0&&age<.75){
       const wave=Math.sin(age*30)*Math.exp(-age*7.8)
       camera.rotateZ(wave*h.side*.054);camera.rotateX(wave*h.front*.043)
       camera.translateZ(-h.intensity*wave*(seat?.06:.36))
     }
   }
   camera.updateMatrixWorld()
   g.cameraHeading=Math.atan2(-camera.matrixWorld.elements[8],camera.matrixWorld.elements[10])
   beacon.visible=!browsing&&!g.photo&&!g.director?.active&&(g.activity?.active&&!g.activity.event.aurora||g.mode==='Heist'&&g.phase!==1||g.mode==='Drag'&&!g.score)
   if(g.mode==='Drag')beacon.position.set(-264,0,g.dragStart-402)
   else beacon.position.set(g.goalX,0,g.goalZ)
   mat.color.set(g.phase===2?lime:cyan);column.material.color.copy(mat.color)
   atlas.prepare();city(g,camera,q);horizon(g,camera,q);links(g,q);coast(g.x,g.z)
   bays(g,camera,q);streets(g,camera,q);reach(g,camera,q);towers(g,camera,q);bridges(g,camera,q)
   q.instances+=cars(camera,m)+people(q,seat,camera)+rig(camera,seat||g.walking&&!browsing&&!g.photo&&!wheel.orbit&&p.arm<.48,browsing)
   parks.update(g,camera,q);atlas.update(g,camera,q)
   stream.update(g,camera,q);meet.draw(t,q);street(camera,q);ambience(g,camera,q);contact(q)
   target.setSize(Math.max(16,w*q.scale|0),Math.max(16,h*q.scale|0))
   shells(g,camera,q,target.width);neon(g,q)
   projectScene(scene,cx,cz)
   if(g.shared)locateNames(g,camera)
   projectMarker(g.goalX,g.goalZ,screenMarker);screenMarker.y=5.2+sin(t*2)*.22;screenMarker.project(camera)
   temporal.begin(g,camera,q,w,h,cut,dt,m)
   renderer.info.reset();light(camera,q,g,target.width,target.height)
   renderer.setRenderTarget(target);renderer.render(scene,camera);resetProjection();renderer.setRenderTarget(null)
   u.farPlane.value=camera.far;u.focus.value=browsing&&g.previewDriver&&g.portraitShot&&q.level?(g.portrait?4:3):(g.photo||g.director?.active)?g.director?.focus||0:0
   u.jet.value=jet;u.heat.value=g.capture;u.grade.value=+!!q.grade
   u.bloom.value=+!!q.bloom;u.px.value.set(1/target.width,1/target.height)
   temporal.finish(g,camera,rig)
   renderer.render(view,cam)
   if(seat)cockpit.draw(renderer,g,t,aspect)
   // The lens shader adds one bead for about five streaks. Keep this
   // final pass inside the actual allowance after road and mirror draws.
   const room=(q.frameStats?.remaining??q.limits.instances)/1.19
   climate.drops=Math.floor(Math.min(room,q.drops*g.rain*(browsing&&g.previewDriver?0:browsing?.24:1)))
   weather(renderer,g,g.photo?g.time:t,climate,false,seat);q.info(renderer);wheel.post()
 }
   function box(c,x,y,r,b,fill=ink){
     c.beginPath();c.roundRect(x,y,r,b,7);c.fillStyle=fill;c.fill()
   }
   function text(c,str,x,y,size,color=paper,align='left',italic=false){
     c.font=(italic?'italic 900 ':'bold ')+size+'px Arial,sans-serif';c.textAlign=align;c.fillStyle=color;c.fillText(str,x,y)
   }
 const passage=passageRadar()
 function hud(c,W,H,touch){
   if(g.room){if(settings.radar!=='off')indoorRadar(c,g,W,H,touch);return}
   if(g.room||g.garage||g.photo||g.director?.active||g.radial)return
   const compact=W<700||H<470,small=W<490,events=g.activity?.active||g.place>0||g.activity?.nearest>=0
   const s=clamp(Math.min(W/1080,H/650),small?.69:.76,1.37)
   c.save();c.scale(s,s)
   const w=W/s,h=H/s,left=compact?14:26,top=compact?14:24
   const tint=g.phase===2?lime:g.phase===1?pink:cyan
   const mw=small?218:268
   box(c,left,top,mw,compact?62:77)
   c.fillStyle=tint;c.fillRect(left,top+9,3,compact?43:57)
   const a=left+13
   if(g.mode!=='Heist'){
     text(c,inRiver(g.x,g.z)?reachDistricts[reachIndex(g.x,g.z)].name.toUpperCase()+'   /   '+(g.walking?'AURORA':'J  ·  NIGHT RUNS'):'VESPER   /   '+g.mode.toUpperCase()+'   •   '+g.drivers[g.driver].name.toUpperCase(),a,top+17,11,tint)
     text(c,g.walking?'On foot   /   '+g.character.mode:g.vehicle.name,a,top+(compact?38:43),small?16:20,paper,'left',true)
     const status=g.walking?'Car   /   '+Math.round(Math.hypot(g.x-g.park.x,g.z-g.park.z))+' m':g.mode==='Drag'?(g.score?'FINISH  ':'402 M  /  ')+g.timer.toFixed(3)+' s':g.mode==='Drift'?Math.floor(g.score)+'   PTS':weatherName(g)+'    /    '+String(Math.floor(clockHour(g))).padStart(2,'0')+':'+String(Math.floor(clockHour(g)*60)%60).padStart(2,'0')+'   /   '+g.gearbox
     text(c,status,a,top+(compact?54:64),12,gray)
   }else{
   text(c,'CITY HEIST    /    0'+g.lap+'    •    '+g.contract.name.toUpperCase(),a,top+17,11,tint)
   const goal=g.phase===0?'Hit '+g.contract.site:g.phase===2?'Deliver to '+g.contract.target:g.capture>.01?'Escape arrest':g.spotted?'Lose the cops':'Stay out of sight'
   text(c,goal,a,top+(compact?38:43),small?16:20,paper,'left',true)
   if(g.phase===1){
     const bar=g.capture>.01?g.capture:g.calm/g.escapeAfter
     const y=top+(compact?48:55)
     c.fillStyle='#29334d';c.fillRect(a,y+3,mw-28,5)
     c.fillStyle=g.capture>.01?pink:cyan;c.fillRect(a,y+3,(mw-28)*bar,5)
   }else{
     text(c,Math.round(g.remain)+' m   /   $'+Math.round(g.loot*(1+g.grade*.2)).toLocaleString('en-US')+' payout',a,top+(compact?54:64),12,gray)
   }
   if(g.phase!==1&&mode!==3&&screenMarker.z<1&&abs(screenMarker.x)<.91&&g.remain<195){
     const x=w*.5*(1+screenMarker.x),y=clamp(h*.5*(1-screenMarker.y),68,h*.52)
     c.save();c.translate(x,y);c.rotate(PI*.25);c.fillStyle=ink;c.fillRect(-11,-11,22,22)
     c.strokeStyle=tint;c.lineWidth=2.6;c.strokeRect(-11,-11,22,22);c.fillStyle=tint;c.fillRect(-5,-5,10,10);c.restore()
     box(c,x-32,y-43,64,21);text(c,Math.round(g.remain)+' m',x,y-28,13,tint,'center')
   }
   }
   if(settings.mouseSteering&&!g.walking){
     // Show the actual rack angle, including keyboard and gamepad overrides.
     const mid=left+mw/2,y=top+(compact?60:74),half=mw*.46
     c.fillStyle='#4d6375';c.fillRect(mid-half,y-1,2*half,2)
     c.fillStyle=g.mouseSteerActive?cyan:gray
     c.fillRect(mid,y-1,g.turn*half,2);c.fillRect(mid+g.turn*half-2,y-3,4,5)
   }
   const road=abs(g.x)>410||abs(g.z)>410?'':abs(offset(g.x))<abs(offset(g.z))?streetNames[3+center(g.x)/pitch]:avenueNames[3+center(g.z)/pitch]
   const size=small?130:compact?136:177,y=touch?top+(compact?70:87)+(events?small?140:compact?86:97:0):h-size-left-14
   if(!g.hideRadar&&settings.radar!=='off'){
   c.save();c.globalAlpha*=Math.min(1,(performance.now()-(g.streetAt??-500))/270)
   locate(g.x,g.z,here)
   const heading=g.northUp||g.flat?0:bearing(g.x,g.z,g.cameraHeading??g.a)
   const radarRange=passage.update(g,g.walking?91:214+Math.min(114,g.v*1.7))
   box(c,left,y,size,size+14)
   c.save();c.translate(left+size*.5,y+size*.5)
   c.beginPath();c.rect(-size/2+4,-size/2+4,size-8,size-8);c.clip()
   c.rotate(-heading)
   const range=radarRange*(settings.radar==='expanded'?1.85:1),scale=(size-24)/(2*range)
   c.scale(scale,scale);c.translate(-here.x,-here.z)
   c.lineCap='round';c.lineJoin='round'
   cityLayer(c,here.x,here.z,range*1.62,scale,0)
   c.save();c.translate(here.x,here.z)
   c.rotate(bearing(g.x,g.z,0))
   c.translate(-g.x,-g.z);passage.draw(c,scale);c.restore()
   atlas.map(c,scale,range)
   const pen=radar.bind(c)
   meet.map(pen,scale);cityMap(pen,scale,g);wheel.survey(pen,scale)
   if(g.walking){
    pen.fillStyle=amber;pen.beginPath();pen.arc(g.park.x,g.park.z,5.7/scale,0,TAU);pen.fill()
   }
   if(g.mode==='Drag'){
    pen.fillStyle=lime;pen.fillRect(-264-4/scale,g.dragStart-402-2/scale,8/scale,4/scale)
   }
   if(g.mode==='Heist'&&g.phase!==1){
     pen.beginPath();pen.moveTo(g.x,g.z)
     const zfirst=abs(offset(g.x))<abs(offset(g.z))
     if(zfirst){pen.lineTo(center(g.x),g.z);pen.lineTo(center(g.x),center(g.goalZ));pen.lineTo(g.goalX,center(g.goalZ))}
     else{pen.lineTo(g.x,center(g.z));pen.lineTo(g.goalX,center(g.z))}
     pen.lineTo(g.goalX,g.goalZ);pen.strokeStyle=tint;pen.lineWidth=3/scale;pen.stroke()
     pen.fillStyle=tint;pen.beginPath();pen.arc(g.goalX,g.goalZ,5.7/scale,0,TAU);pen.fill()
   }
   for(let i=0;i<5;i++){
     const cop=g.cops[i]
     if(cop.alive){pen.fillStyle=sin(g.time*15)>0?pink:cyan;pen.beginPath();pen.arc(cop.x,cop.z,5/scale,0,TAU);pen.fill()}
   }
   trafficLayer(c,g,scale,range*1.5)
   c.translate(here.x,here.z);c.rotate(bearing(g.x,g.z,g.a));c.scale(1/scale,1/scale)
   c.beginPath();c.moveTo(0,-9);c.lineTo(7,7);c.lineTo(0,4);c.lineTo(-7,7);c.closePath()
   c.strokeStyle='#07132a';c.lineWidth=3;c.stroke();c.fillStyle=paper;c.fill();c.restore()
   text(c,'N',left+size*.5-Math.sin(heading)*(size*.46-6),y+size*.5-Math.cos(heading)*(size*.46-6)+3,10,paper,'center')
   text(c,(passage.label||g.pinLabel||road||(inRiver(g.x,g.z)?'Aurora Reach':districts[district(g.x,g.z)])).toUpperCase(),left+size*.5,y+size+7,11,gray,'center')
   c.restore()
   }
   if(mode!==2&&g.exit<.99){
     c.save();c.globalAlpha*=1-g.exit
     const bottom=touch?Math.max((H*.04+41)/s+75,top+(compact?125:145)):h-left
     const slideMeter=g.mode==='Drift'&&!g.telemetry
     box(c,w-left-152,bottom-(slideMeter?107:74),152,slideMeter?107:74)
     if(slideMeter){
       const angle=g.slipAngle*57.296,center=w-left-76
       text(c,'SLIP   '+Math.round(abs(angle))+'°',center,bottom-89,12,abs(angle)>7?amber:gray,'center')
       c.fillStyle='#334465';c.fillRect(center-61,bottom-83,122,3)
       c.fillStyle=abs(angle)>7?amber:cyan;c.fillRect(center,bottom-83,clamp(angle*1.7,-61,61),3)
       c.fillStyle=paper;c.fillRect(center-1,bottom-85,2,7)
     }
     text(c,String(Math.round(Math.hypot(g.speed,g.slide)*(settings.units==="imperial"?2.23694:3.6))),w-left-61,bottom-26,39,paper,'right',true)
     text(c,settings.units==='imperial'?'MPH':'KM/H',w-left-48,bottom-26,11,gray)
     text(c,g.gear||'N',w-left-47,bottom-42,17,amber,'left',true)
     c.fillStyle='#334465';c.fillRect(w-left-137,bottom-14,122,5)
     c.fillStyle=cyan;c.fillRect(w-left-137,bottom-14,g.boost*122,5)
     c.fillStyle=g.rpm>.91?pink:amber;c.fillRect(w-left-137,bottom-20,g.rpm*122,2)
     c.restore()
   }
   if(g.telemetry&&!g.walking){
     const extra=!compact&&!touch
     const x=w-left-220,y=touch?top+171:h-left-(extra?230:162)
     box(c,x,y,220,extra?148:81)
     if(extra){
       c.fillStyle='#425063';c.fillRect(x+11,y+82,198,1)
       text(c,'LOAD',x+11,y+99,11,gray)
       text(c,(Math.hypot(g.ax,g.ay)/9.81).toFixed(2)+' G',x+209,y+99,12,cyan,'right')
       for(let j=0;j<4;j++){
         const px=x+11+(j&1)*105,py=y+110+(j>>1)*18
         const ratio=g.wheelLoads[j]/(g.vehicle.mass*9.81*.25)
         text(c,j<2?j?'FR':'FL':j===2?'RL':'RR',px,py+6,11,gray)
         c.fillStyle='#334465';c.fillRect(px+22,py,69,5)
         c.fillStyle=g.tireUse[j]>.94?amber:cyan;c.fillRect(px+22,py,Math.min(69,34.5*ratio),5)
         c.fillStyle='#ffffffae';c.fillRect(px+56,py-2,1,9)
       }
     }
     text(c,Math.round(g.rpm*g.vehicle.redline)+' RPM    '+g.surface+'    '+(g.slipAngle*57.296).toFixed(1)+'°',x+11,y+18,13,cyan)
     text(c,'Tyre '+Math.round(g.tire)+'°C   /   Disc '+Math.round(g.disc)+'°C',x+11,y+36,13,paper)
     text(c,'Wear '+Math.round(g.wear*100)+'%   /   Body '+Math.round(100-g.damage*100)+'%',x+11,y+54,13,gray)
     text(c,(g.tcs?'TCS   ':'')+(g.absOn?'ABS   ':'')+(g.stm?'STM   ':'')+(g.clutch?'CLUTCH':'')+(g.draft>.1?'DRAFT':''),x+11,y+72,12,amber)
   }
   if(g.alertTime>0){
      const alertY=h*.27,alertW=Math.min(w-16,Math.max(282,Math.min(476,g.alert.length*8+42)))
      box(c,w/2-alertW*.5,alertY-26,alertW,41)
      text(c,g.alert,w/2,alertY+1,Math.min(17,(alertW-14)/Math.max(1,g.alert.length*.53)),g.phase===1?pink:paper,'center',true)
   }else if(!touch&&!compact&&(g.walking||g.time<12)){
      box(c,w/2-225,h-57,450,32)
      text(c,g.inputDevice==='pad'?(g.walking?'Left stick  Move   /   Right stick  Look   /   X  Run   /   B  Jump   /   R3  Enter':'Left stick  Steer   /   Triggers  Drive   /   Right stick  Look   /   R3  Exit   /   Y  View'):g.walking&&g.character.gripWall?'Climb   /   Move forward to climb   /   Shift   Faster   /   Ctrl   Drop':g.walking?'WASD  Move   /   ← →  '+(settings.arrowStrafe?'Move':'Turn')+'   /   '+(settings.hoverLook?'Mouse':'Drag')+'  Look   /   Home  Center   /   Shift  Run   /   Space  Jump   /   F  Enter':settings.mouseSteering?'Mouse  Steer   /   '+physical(settings.bindings,'KeyA')+' '+physical(settings.bindings,'KeyD')+'  Override   /   Right-drag  Look   /   Home  Center':settings.hoverLook?'WASD  Drive    /    Mouse  Look    /    Click  Lock or release    /    Home  Center    /    Shift  Boost':'WASD   Drive     /     S   Reverse     /     Space   Drift     /     Shift   Boost     /     C   View',w/2,h-36,11,paper,'center')
   }
   c.restore();meet.hud(c,W,H);cityHud(c,W,H,g,touch)
 }
 function dispose(){delete q.reconstruct;phone.dispose();dropStreetCanvas(g);g.activity?.dispose?.();movement.dispose();wheel.dispose();atlas.dispose();parks?.dispose();stream?.dispose();meet.dispose();shop.dispose();weather?.dispose();cockpit?.dispose();light?.dispose();temporal?.dispose();target.dispose();disposeScenes(scene,view);disposeDriverViews();renderer?.renderLists.dispose()}
 function padAction(k){
    if(k==='Jump'){if(g.walking)gesture(g,'jump');return}
    action(g,k,performance.now());shop.sync()
 }
 return {g,step,draw,planar,hud,dispose,padAction,syncControls:shop.sync,get width(){return target.width},get height(){return target.height}}
}

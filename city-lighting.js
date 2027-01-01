import {projectShadow} from './city-projection.js'
import * as T from 'three'
import {inRiver,nearRiverRoad} from './river-plan.js'
import {roadHeight} from './elevation.js'
// Capture the static geometry already in the local draw lists from the sun.
// The depth projection is cached in world space as the main camera moves.
// Rain replaces this pass with a small, reflected view of the actual street.
export function cityLighting(scene,renderer,post){
 const street=scene.userData.street
 const sun=new T.OrthographicCamera(-58,58,58,-58,.5,415)
 const caster=new T.MeshDepthMaterial({side:T.DoubleSide})
 caster.colorWrite=false;projectShadow(caster)
 const shadow=new T.WebGLRenderTarget(768,768,{format:T.RedFormat})
 shadow.depthTexture=new T.DepthTexture(768,768,T.UnsignedIntType)
 const capture=new T.WebGLRenderTarget(16,16)
 capture.texture.colorSpace=T.SRGBColorSpace
 const reflected=new T.PerspectiveCamera()
 const worldToLight=new T.Matrix4(),center=new T.Vector3()
 const previous=new T.Vector3(),rot=new T.Quaternion()
 const point=new T.Vector3(),sunDir=new T.Vector3()
 let lastDay=-1,lastPlane=-10,frame=0,valid=false
 sun.layers.set(2);reflected.layers.set(1)
 // Layer zero is the ordinary game camera. Never feed the receiving
 // pavement or underlying water back into its own reflection.
 scene.traverse(obj=>{
    if(!obj.isMesh||obj.userData.skipMirror)return
    obj.layers.enable(1)
    const m=obj.material
    if(!m.transparent&&m.vertexColors&&m.isMeshBasicMaterial)obj.layers.enable(2)
 })
 // Budget the auxiliary view against the whole visible scene, including
 // the separate rain pass. Reuse the sky probe for overflow frames.
 let mainInstances=0,mirrorInstances=0,shadowInstances=0
 function account(m){
   if(!m.isInstancedMesh&&!m.geometry?.isInstancedBufferGeometry)return
   const n=m.isInstancedMesh?m.count:m.geometry.instanceCount
   const cost=n*(m.material?.transparent&&m.material.side===T.DoubleSide&&!m.material.forceSinglePass?2:1)
   if(m.layers.mask&1)mainInstances+=cost
   if(m.layers.mask&2)mirrorInstances+=cost
   if(m.layers.mask&4)shadowInstances+=cost
 }
 function lighting(camera,q,g,w,h){
   const pos=camera.position
   post.detail.value=q.phone&&q.level===1&&!g.photo?.75:q.level
   street.mirrorMix.value=post.sunFade.value=0
   frame++
   if(!q.level||q.shed||q.memoryPressure||q.stress>1||g.meet?.active&&q.profile==='mp'){
     valid=false;return
   }
   const wet=g.wetness??g.rain
   const prefs=q.options||{}
   const sunny=prefs.shadows!==0&&g.solar.y>(prefs.longShadows?.006:.027)&&g.cloud<.79&&wet<.16
   if(!sunny&&(!q.mirror||wet<.16)){valid=false;return}
   mainInstances=mirrorInstances=shadowInstances=0
   scene.traverseVisible(account)
   const free=q.limits.instances-mainInstances-Math.ceil(g.rain*q.drops*1.19)-64
   if((sunny?shadowInstances:mirrorInstances)>free){valid=false;return}
   if(sunny){
     valid=false
     const size=prefs.hiShadows&&!q.phone?1536:prefs.shadows===1?512:768
     const reach=58+(prefs.shadowRange||0)*.39+(prefs.longShadows?12:0)
     if(size!==shadow.width||sun.right!==reach){
       shadow.setSize(size,size);sun.left=sun.bottom=-reach;sun.top=sun.right=reach
       sun.updateProjectionMatrix();lastDay=-10
     }
     camera.getWorldDirection(point)
     point.multiplyScalar(19).add(pos)
     if(point.distanceToSquared(center)>15*15||Math.abs(lastDay-g.day)>.08||sunDir.dot(g.solar)<.99936){
       center.copy(point)
       sunDir.copy(g.solar).normalize()
       lastDay=g.day
       sun.position.copy(center).addScaledVector(sunDir,235)
       sun.lookAt(center);sun.updateMatrixWorld()
       worldToLight.multiplyMatrices(sun.projectionMatrix,sun.matrixWorldInverse)
       const saved=scene.overrideMaterial
       scene.overrideMaterial=caster
       renderer.setRenderTarget(shadow)
       try{renderer.render(scene,sun)}finally{scene.overrideMaterial=saved}
     }
     post.sunTex.value=shadow.depthTexture
     post.sunClip.value.copy(worldToLight).multiply(camera.matrixWorld).multiply(camera.projectionMatrixInverse)
     post.sunFade.value=Math.min(1,5*g.solar.y)*(1-g.cloud*.91)
     return
   }
   const reach=inRiver(g.x,g.z)&&nearRiverRoad(g.x,g.z)
   if(!q.mirror||wet<.16||pos.y<.22||pos.y-(reach?.y||0)>32||(!reach&&Math.max(Math.abs(pos.x),Math.abs(pos.z))>6630)||reach&&reach.edge>3){
     valid=false;return
   }
   const plane=reach?reach.y:roadHeight(pos.x,pos.z)
   const scale=Math.min(q.mirror,Math.min(512,q.reflectionSize)/Math.max(w,h))
   const rw=Math.max(32,w*scale|0),rh=Math.max(32,h*scale|0)
   // Cache the world-space projection when parked. Avoid kicking a
   // full reflection for minor suspension motion on touch devices.
   const phone=q.phone&&!g.photo&&q.level===1
   const travel=previous.distanceToSquared(pos)
   const cadence=phone&&travel<.032?9:q.mirrorCadence
   if(!valid||frame%cadence===0||travel>(phone?5.5:1.8)||
      Math.abs(rot.dot(camera.quaternion))<.9995||Math.abs(lastPlane-plane)>.1||
      capture.width!==rw||capture.height!==rh){
     capture.setSize(rw,rh)
     const a=camera.quaternion
     reflected.quaternion.set(-a.x,a.y,-a.z,a.w)
     reflected.position.set(pos.x,2*plane-pos.y,pos.z)
     reflected.projectionMatrix.copy(camera.projectionMatrix)
     reflected.projectionMatrixInverse.copy(camera.projectionMatrixInverse)
     reflected.updateMatrixWorld()
     street.reflectionMatrix.value.multiplyMatrices(reflected.projectionMatrix,reflected.matrixWorldInverse)
     renderer.setRenderTarget(capture)
     renderer.render(scene,reflected)
     street.mirrorTex.value=capture.texture
     valid=true;previous.copy(pos);rot.copy(a);lastPlane=plane
   }
   street.mirrorPlane.value=lastPlane
   street.mirrorMix.value=1
 }
 lighting.dispose=()=>{capture.dispose();shadow.dispose();caster.dispose()}
 return lighting
}

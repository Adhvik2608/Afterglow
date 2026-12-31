import {uploadPrefix,uploadBatch} from './instance-range.js'
import {inRiver,riverFloor} from './river-plan.js'
import {streetCapacity,streetRoster} from './street-visits.js'
import {contactMaterial} from './character-contact.js'
import {poseWalker,streetMotion} from './gait.js'
import {roadHeight} from './elevation.js'
import {nearCrowd} from './driver-model.js'
// One batch per silhouette, with hand props driven by the selected LOD.
import * as T from 'three'
const {sin,cos,abs,min,max,PI}=Math
export const fabric=[0xff5825,0x3cded8,0xf6f0de,0x574ae7,0xd32659]
export function pedestrians(scene,g){
 // Tapered ends overlap at elbows and knees without a flat cut.
 const body=new T.LatheGeometry([new T.Vector2(.001,-.5),new T.Vector2(.437,-.432),
   new T.Vector2(.498,.06),new T.Vector2(.452,.435),new T.Vector2(.001,.5)],6)
 const mesh=new T.InstancedMesh(body,new T.MeshLambertMaterial(),streetCapacity*40)
 const shadow=new T.InstancedMesh(new T.PlaneGeometry(1.61,1.76).rotateX(-Math.PI*.5),contactMaterial(true,true),streetCapacity)
 const soleL=new T.InstancedBufferAttribute(new Float32Array(streetCapacity*3),3),soleR=soleL.clone()
 shadow.geometry.setAttribute('soleL',soleL);shadow.geometry.setAttribute('soleR',soleR)
 shadow.instanceMatrix.setUsage(T.DynamicDrawUsage)
 shadow.frustumCulled=false;scene.add(shadow)
 const key=new T.DirectionalLight(0xffdbc5,1.92);key.position.set(-4,9,-3)
 scene.add(key,new T.HemisphereLight(0xe1edff,0xb389a1,1.79))
 const rot=new T.Quaternion(),euler=new T.Euler(),m=new T.Matrix4(),pos=new T.Vector3(),size=new T.Vector3(),color=new T.Color()
 mesh.frustumCulled=false;mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);mesh.setColorAt(0,color);scene.add(mesh)
 const canopies=new T.InstancedMesh(new T.ConeGeometry(.69,.24,12),new T.MeshLambertMaterial({side:T.DoubleSide}),48)
 canopies.frustumCulled=false;canopies.setColorAt(0,color);scene.add(canopies)
 const gear=new T.InstancedMesh(new T.BoxGeometry(),mesh.material,streetCapacity*9)
 gear.frustumCulled=false;gear.instanceMatrix.setUsage(T.DynamicDrawUsage)
 gear.setColorAt(0,color);scene.add(gear)
 let X=0,Y=0,Z=0,c=0,s=0,a=0,h=1,wScale=1
 const left=new T.Vector3(),right=new T.Vector3()
 function part(x,y,z,w,d,b,col,pitch=0,yaw=0,batch=mesh,roll=0){
   x*=wScale;z*=h
   pos.set(X+c*x-s*z,Y+y*h,Z+s*x+c*z)
   rot.setFromEuler(euler.set(pitch,-a+yaw,roll,'YXZ'))
   batch.setMatrixAt(batch.count,m.compose(pos,rot,size.set(w*wScale,d*h,b*h)))
   batch.setColorAt(batch.count++,color.set(col))
 }
 function wrist(hand,bone,mat,j){
   const i=bone*16
   hand.set(mat[i+12]-j*.019*mat[i]-.351*mat[i+4]-.004*mat[i+8],
    mat[i+13]-j*.019*mat[i+1]-.351*mat[i+5]-.004*mat[i+9],
    mat[i+14]-j*.019*mat[i+2]-.351*mat[i+6]-.004*mat[i+10])
 }
 // In body space the shoulder straps and facial landmarks share the same
 // parent transform as the jacket and skull, even in a fast sidestep.
 const origin=new T.Vector3(),jointRot=new T.Quaternion(),torso=new T.Vector3(),spine=new T.Quaternion()
 const extra=new T.Quaternion()
 function attached(x,y,z,w,d,b,col,batch=mesh,pitch=0){
   pos.set(x,y,z).applyQuaternion(jointRot).add(origin)
   const lx=pos.x*wScale,lz=pos.z*h
   pos.set(X+c*lx-s*lz,Y+pos.y*h,Z+s*lx+c*lz)
   rot.multiplyQuaternions(world,jointRot)
   if(pitch)rot.multiply(extra.setFromAxisAngle(lateral,pitch))
   batch.setMatrixAt(batch.count,m.compose(pos,rot,size.set(w*wScale,d*h,b*h)))
   batch.setColorAt(batch.count++,color.set(col))
 }
 function accessories(p,far,motion){
   if(p.umbrella){
     // Carry the canopy over the centre of the head, with the stem
     // passing through the grip rather than the walker's shoulder.
     const tilt=-.083+.026*sin(p.phase*.5),roll=.157+.046*motion.cross
     const length=max(.72,2.04-right.y),dx=-sin(roll)*length,dz=sin(tilt)*cos(roll)*length
     const x=right.x+dx,y=right.y+length*cos(tilt)*cos(roll),z=right.z+dz
     part(x,y,z,1,1,1,p.cover,tilt,0,canopies,roll)
     if(!far){
       part(right.x+dx*.5,(right.y+y)*.5,right.z+dz*.5,.018,length+.25,.018,0x37343b,tilt,0,mesh,roll)
       part(x-.13*sin(roll),y+.13,z+.13*sin(tilt),.031,.06,.031,0x121322,tilt,0,mesh,roll)
     }
   }
   if(far)return
   if(p.carry===1){
     const x=left.x-.028,y=left.y,z=left.z
     const pitch=-.087*sin(motion.state.step)*motion.state.blend-.13*motion.state.accel
     const roll=.136*motion.cross
     part(x+.29*sin(roll),y-.29,z-.29*sin(pitch),.16,.344,.303,p.cover,pitch,0,gear,roll)
     part(x+.164*sin(roll),y-.164,z-.164*sin(pitch),.163,.017,.305,0xf1cd99,pitch,0,gear,roll)
     for(let i=-1;i<=1;i+=2)part(x+.069*sin(roll),y-.069,z+i*.042-.069*sin(pitch),.015,.167,.012,0x453528,pitch-i*.46,0,mesh,roll)
   }else if(p.carry===2&&!p.umbrella&&p.phone>.06){
     const x=right.x-.017,y=right.y+.044,z=right.z-.024
     part(x,y,z,.081,.153,.018,0x141720,-.25,0,gear)
     part(x,y+.007,z+.01,.071,.123,.004,0x8cd1db,-.25,0,gear)
   }else if(p.carry===3){
     origin.copy(torso);jointRot.copy(spine)
     attached(0,.274,.195,.326,.423,.205,p.cover)
     attached(0,.189,.27,.264,.177,.114,0x262736)
     attached(0,.222,.322,.128,.024,.014,0xe6cdab,gear)
     for(let j=-1;j<=1;j+=2)attached(.142*j,.387,-.084,.052,.292,.092,0x262736,mesh,-.29)
   }
 }
 // Use the same joint targets for detailed and medium-distance walkers, so
 // crossing the detail threshold doesn't change stride, hand props or pose.
 const up=new T.Vector3(0,1,0),lateral=new T.Vector3(1,0,0),direction=new T.Vector3(),world=new T.Quaternion()
 const actorScale=new T.Vector3(),mid={mesh:{scale:actorScale},local:joint,link}
 let actor,features
 function joint(id,x,y,z,pitch=0,yaw=0,roll=0){
   const p=actor
   origin.set(x,y,z)
   jointRot.setFromEuler(euler.set(pitch,yaw,roll,'YXZ'))
   if(id===12)attached(0,0,0,.382,.167,.281,p.pants)
   else if(id===0){
     torso.copy(origin);spine.copy(jointRot)
     attached(0,.231,0,.395,.527,.278,p.jacket)
     attached(0,.405,0,.484,.196,.288,p.jacket)
     attached(0,.52,0,.149,.175,.147,p.skin)
   }else if(id===1){
     attached(0,0,0,.195,.259,.224,p.skin)
     attached(0,.099,.013,.214,.145,.244,p.hat?p.jacket:p.hair)
     if(p.hat)attached(0,.072,-.106,.238,.029,.152,p.jacket)
     attached(0,0,.066,.196,p.slim?.272:.165,.141,p.hair)
     if(features){
       const fear=p.startle||0
       for(let j=-1;j<=1;j+=2){
         attached(j*.038,.009,-.098,.034,.014+.006*fear,.018,0x261e26)
         attached(j*.038,.031+.009*fear,-.098,.042,.01,.015,p.hair)
         attached(j*.094,-.011,0,.023,.056,.041,p.skin)
       }
       attached(0,-.019,-.109,.031,.056,.041,p.skin)
       attached(0,-.061,-.098,.055,.012+.011*(p.talk||0)+.018*fear,.013,0x673637)
     }
   }else{
     attached(0,0,-.049,.152,.155,.286,p.trainers)
     const patch=id===11?soleR:soleL
     patch.setXYZ(shadow.count,x*wScale,(z-.048)*h,max(0,1-max(0,y-.084)*6))
   }
 }
 function link(id,start,end,length){
   const x=.5*(start.x+end.x)*wScale,z=.5*(start.z+end.z)*h
   pos.set(X+c*x-s*z,Y+.5*(start.y+end.y)*h,Z+s*x+c*z)
   direction.subVectors(end,start).normalize()
   rot.setFromUnitVectors(up,direction).premultiply(world)
   const r=id<4?.153:id<6?.128:id<8?.185:.148
   mesh.setMatrixAt(mesh.count,m.compose(pos,rot,size.set(r*wScale,(length+.039)*h,(r+.025)*h)))
   mesh.setColorAt(mesh.count++,color.set(id<6?actor.jacket:actor.pants))
   if(id===4||id===5){
     const hand=id===4?left:right
     hand.copy(end).addScaledVector(direction,.032)
     part(hand.x,hand.y,hand.z,.102,.125,.107,actor.skin)
   }
 }
 function distant(p,motion){
   // Preserve weight transfer and the defensive silhouette at long range
   // using the original seven instances, without solving full limb IK.
   const speed=abs(p.speed),run=min(1,speed*.22)
   const swing=sin(p.phase)*min(speed*.245,.69)
   const high=max(motion.duck,.62*motion.guard*(1-run))
   const seat=p.sit||0
   const hip=.922-.137*high+.014*run*cos(2*p.phase)-.35*seat,lean=motion.lean+.13*run+.08*seat
   const lateral=motion.shift+.07*motion.cross
   part(lateral,hip+.233,-lean*.22,.437,.657,.28,p.jacket,-lean,0,mesh,-.11*motion.cross)
   part(lateral,hip+.639,-lean*.59,.194,.281,.221,p.skin,-lean,p.look)
   part(lateral,hip+.748,.019-lean*.59,.206,.144,.248,p.hat?p.jacket:p.hair,-lean,p.look)
   for(let j=-1;j<=1;j+=2){
     const lift=max(high,j===1?p.wave||0:0)
     if(seat>.46){
       part(j*.106,hip-.047,-.207,.186,.487,.193,p.pants,1.48)
       part(j*.106,hip*.47,-.43,.143,hip,.169,p.pants)
     }else part(j*.106,hip*.5+.013,-j*swing*.315,.168,hip,.19,p.pants,j*swing*.61)
     part(lateral+j*(.239+.048*lift),hip+.258+.152*lift,j*swing*.093-.18*lift-lean*.31,
       .115,.422,.149,p.jacket,-j*swing*.61+lift*1.42)
   }
 }
 function upload(batch){
   batch.visible=batch.count>0
   if(!batch.visible)return
   uploadBatch(batch)
 }
 const near=nearCrowd(scene)
 return function update(q,seat,camera){
  // Network snapshots share the river road geometry. Reconstruct the
  // elevated pavement from the decoded pose before choosing close-up rigs.
  if(g.shared?.following&&inRiver(g.x,g.z)){
    for(let i=0;i<g.walkers;i++){
      const p=g.crowd[i]
      p.foot=p.cross?0:.135
      p.floor=riverFloor(p.x,p.z,roadHeight(p.x,p.z))
    }
  }
  const people=streetRoster(g)
  near.reset(camera,people,q)
  mesh.count=shadow.count=canopies.count=gear.count=0
  for(let i=0;i<people.walkers;i++){
   const p=people.crowd[i]
   const distance2=(g.x-p.x)**2+(g.z-p.z)**2
   if(distance2>(q.level?9604:4225))continue
   const y=p.floor??(p.foot+roadHeight(p.x,p.z))
   const time=p.visitGait?(g.shared?.time??g.cityTime):g.time
   const motion=streetMotion(p,p.actorId??i,time,g.rain)
   const close=camera&&near.pose(camera,q.level,p,i,y,p.jacket,g.day,time)
   if(close&&near.matrices===null)continue
   X=p.x;Y=y;Z=p.z;a=p.angle;c=cos(a);s=sin(a)
   h=(p.slim?.968:1.033)*p.stature;wScale=p.slim?h*.933:h
   const far=!close&&distance2>(g.cpuPressure>=2?529:q.level?1936:1024)
   if(!far)world.setFromAxisAngle(up,-a)
   if(close&&near.matrices){
     const mat=near.matrices
     if(p.carry===3)m.fromArray(mat).decompose(torso,spine,size)
     wrist(left,4,mat,-1);wrist(right,5,mat,1)
     for(let j=0;j<2;j++){
       const k=(10+j)*16
       const patch=j?soleR:soleL
       patch.setXYZ(shadow.count,mat[k+12]*wScale,(mat[k+14]-.048)*h,max(0,1-max(0,mat[k+13]-.084)*6))
     }
   }else if(far){
     right.set(.28,1.35,-.32)
     distant(p,motion)
   }else{
     actor=p;features=distance2<24*24
     actorScale.set(wScale,h,h)
     poseWalker(mid,p,p.actorId??i,time)
   }
   if(!far){
     shadow.setMatrixAt(shadow.count++,m.compose(pos.set(X,Y+.019,Z),world,size.set(1,1,1)))
   }
   if(p.umbrella||p.carry)accessories(p,far,motion)
  }
  uploadPrefix(soleL,shadow.count);uploadPrefix(soleR,shadow.count)
  upload(canopies);upload(gear);upload(mesh);upload(shadow)
  return mesh.count+shadow.count+canopies.count+gear.count
 }
}

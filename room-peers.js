import * as T from 'three'
import {dressedModel} from './driver-model.js'
import {fabric} from './traffic-people.js'
import {gaitState,poseWalker} from './gait.js'

// The nearest drivers use the full pedestrian rig. All remaining seats
// still get a direction marker and floor ring in two shared draws.
export function roomPeers(scene){
 const model=[],order=[],matrix=new T.Matrix4(),colors=new T.Color()
 const material=new T.MeshBasicMaterial({color:0xffffff,side:T.DoubleSide})
 const ring=new T.InstancedMesh(new T.RingGeometry(.365,.405,20).rotateX(-Math.PI/2),material,60)
 const arrow=new T.InstancedMesh(new T.OctahedronGeometry(.14).scale(.73,1,.73),material,60)
 for(const mesh of [ring,arrow]){
   mesh.frustumCulled=false;mesh.count=0;mesh.visible=false;scene.add(mesh)
 }
 function hide(){
   for(const rig of model){rig.mesh.visible=false;if(rig.label)rig.label.visible=false}
   ring.visible=arrow.visible=false
 }
 function create(){
   const m=dressedModel(scene)
   if(typeof document!=='undefined'){
     const canvas=document.createElement('canvas')
     canvas.width=224;canvas.height=56
     const map=new T.CanvasTexture(canvas)
     map.colorSpace=T.SRGBColorSpace
     m.label=new T.Sprite(new T.SpriteMaterial({map,depthWrite:false}))
     m.label.scale.set(1.32,.33,1);scene.add(m.label)
   }
   model.push(m)
   return m
 }
 function draw(peers,cam,q,time,rx,rz){
   hide()
   if(!peers?.length)return 0
   const count=q.level===0||q.memoryPressure||q.shed?1:q.level===1?2:4
   order.length=0
   for(const p of peers){
     p.distance=(p.x-rx)**2+(p.z-rz)**2
     order.push(p)
   }
   order.sort((a,b)=>a.distance-b.distance||a.seat-b.seat)
   let visible=0,n=0
   for(const p of order){
     const tint=p.wave?'#ffcc69':'#55f8db'
     ring.setMatrixAt(n,matrix.makeTranslation(p.x,.047,p.z))
     ring.setColorAt(n,colors.set(tint))
     const close=(cam.position.x-p.x)**2+(cam.position.z-p.z)**2<.23
     if(visible<count&&!close){
       const m=model[visible]||create()
       p.visitGait??=gaitState()
       m.style(p.haircut,p.style,p.seat)
       m.show(p.x,0,p.z,p.angle,p.slim,p.hat,fabric[p.outfit],p.slim?0x986147:0xc98b66,p.slim?0x311c1e:0x18121a,.45)
       poseWalker(m,p,22+p.seat,time)
       if(m.label){
         if(m.seat!==p.seat||m.name!==p.name){
           const map=m.label.material.map,c=map.image.getContext('2d')
           c.fillStyle='#102735';c.fillRect(0,0,224,56)
           c.fillStyle='#55f8db';c.fillRect(0,0,7,56)
           c.textAlign='center';c.font='bold 30px sans-serif';c.fillText((p.name||'Driver')+'  '+(p.seat+1),113,39,202);m.name=p.name
           map.needsUpdate=true;m.seat=p.seat
         }
         m.label.position.set(p.x,2.13,p.z);m.label.visible=true
       }
       visible++
     }else{
       const i=n-visible
       arrow.setMatrixAt(i,matrix.makeTranslation(p.x,1.65,p.z));arrow.setColorAt(i,colors.set(tint))
     }
     n++
   }
   ring.count=n;arrow.count=n-visible
   for(const mesh of [ring,arrow]){
     mesh.visible=mesh.count>0
     if(mesh.visible){mesh.instanceMatrix.needsUpdate=true;mesh.instanceColor.needsUpdate=true}
   }
   return n+visible
 }
 return {draw,hide}
}

export function peerPlan(c,p,person,angle){
 person(c,p.x,p.z,p.angle,'#'+fabric[p.outfit].toString(16).padStart(6,'0'))
 c.save();c.translate(p.x,p.z);c.rotate(angle)
 c.strokeStyle=c.fillStyle=p.wave?'#ffcc69':'#55f8db';c.lineWidth=.055
 c.beginPath();c.arc(0,0,.45,0,7);c.stroke()
 c.fillRect(-.38,-.96,.76,.44)
 c.fillStyle='#102735';c.textAlign='center';c.font='bold .34px sans-serif'
 c.fillText(String(p.seat+1),0,-.615)
 c.restore()
}

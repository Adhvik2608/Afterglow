import * as T from 'three'
import {blocks} from './architecture.js'
import {dressedModel} from './driver-model.js'
import {gaitState,Limb,poseWalker} from './gait.js'
const {sin,cos,PI,max}=Math
const joint=new T.Vector3(),arm=new Limb(.323),base=new T.Vector3(),end=new T.Vector3()

// Place hips on the cushion at each stature and let the legs hang over
// the seat edge. The elbows are solved in the rig's local coordinates.
function seated(model,p,t){
 const hip=p.seat/model.mesh.scale.y+.073,lean=.15+.023*sin(t*1.4)+.13*p.alarm
 const bone=model.local
 bone(12,0,hip,0)
 bone(0,0,hip,0,-lean,0,0,p.slim?.938:1)
 bone(1,0,hip+.636*cos(lean),-.636*sin(lean)-.024,-.065+.034*sin(t),p.look)
 model.express(t,p.actorId,p.look,p.talk,.04)
 for(let i=0;i<2;i++){
   const side=i*2-1
   base.set(.104*side,hip,0);end.set(.157*side,max(.074,hip-.535),-.434-.04*side)
   const knee=joint.set(.142*side,hip-.029,-.43)
   model.link(6+i,base,knee,.438);model.link(8+i,knee,end,.438)
   bone(10+i,end.x,end.y,end.z,0,-side*.126)
   base.set(side*(p.slim?.21:.222),hip+.407,-.41*sin(lean))
   const wave=i?p.wave:0,brace=i?p.alarm:0
   end.set(side*(.161+.22*wave),hip+.118+.48*wave+.32*brace,-.376+.1*wave+.13*brace+.027*sin(t+i))
   const elbow=arm.solve(base,end,side*.37,-1,.8)
   model.link(2+i,base,elbow,.323);model.link(4+i,elbow,end,.323)
 }
}
// A handheld till follows its operator in rig space. The left hand supports
// the frame while the right hand taps a point on the screen.
function handheld(model,put,p,t){
 const m=model.matrices
 const present=p.handoff,d=.382+.136*present,y=1.17+.066*present
 for(let i=0;i<2;i++){
   const side=i*2-1,j=(2+i)*16+12
   base.set(m[j],m[j+1],m[j+2])
   if(i)end.set(.104+.038*cos(t*3.4),y+.1+.052*sin(t*6)*(1-present),.043-d)
   else end.set(-.166,y-.023,.047-d)
   const elbow=arm.solve(base,end,side*.61,-1,.94)
   model.link(2+i,base,elbow,.323);model.link(4+i,elbow,end,.323)
 }
 const s=model.mesh.scale.y,c=cos(p.angle),a=sin(p.angle)
 const x=p.x+s*(d*a-.022*c),z=p.z-s*(d*c+.022*a)
 const tilt=.53-present*1.23
 put(x,y*s,z,.313*s,.027*s,.211*s,0x161b23,-p.angle,tilt)
 put(x-.019*a*sin(tilt),(y+.019*cos(tilt))*s,z+.019*c*sin(tilt),.283*s,.011*s,.182*s,0x42b2b0,-p.angle,tilt)
}
// A startled shopper brings the free hand up to the chest. Reach from the
// animated shoulder so a turning or walking pose keeps its arm attached.
function brace(model,p){
 const m=model.matrices,j=3*16+12,a=p.alarm
 base.set(m[j],m[j+1],m[j+2])
 end.set(base.x+.09-.15*a,base.y-.54+.65*a,base.z-.095-.18*a)
 const elbow=arm.solve(base,end,.48,-1,.59)
 model.link(3,base,elbow,.323);model.link(5,elbow,end,.323)
}
function shoppingBag(model,put,p){
 const s=model.mesh.scale.y,c=cos(p.angle),a=sin(p.angle)
 const x=p.x+s*(.058*a-.345*c),z=p.z-s*(.058*c+.345*a)
 put(x,.393*s,z,.216*s,.327*s,.346*s,p.cover,-p.angle)
 put(x,.55*s,z,.218*s,.036*s,.348*s,0xcd9b53,-p.angle)
 for(let i=-1;i<=1;i+=2)put(x-i*.082*a,.612*s,z+i*.082*c,.019,.138,.017,0xbd9463,-p.angle)
}
function work(model,t){
 const m=model.matrices
 const reach=.5+.5*sin(t*2.5)
 for(let i=0;i<2;i++){
   const side=i*2-1,j=(2+i)*16+12
   base.set(m[j],m[j+1],m[j+2])
   end.set(side*(.17+.082*sin(t*1.7)),1.21+.057*sin(t*6+i),-.375-.198*(i?reach:1-reach))
   const elbow=arm.solve(base,end,side*.62,-1,.8)
   model.link(2+i,base,elbow,.323);model.link(4+i,elbow,end,.323)
 }
}
export function roomCast(scene,crew){
 const props=blocks(scene,new T.BoxGeometry(),24)
 const rigs=Array.from({length:5},()=>dressedModel(scene))
 for(const p of crew)p.visitGait=gaitState()
 const shadows=new T.InstancedMesh(new T.CircleGeometry(.38,15).rotateX(-PI/2),
   new T.MeshBasicMaterial({color:0x160e1d,transparent:true,opacity:.44,depthWrite:false}),rigs.length)
 shadows.frustumCulled=false;scene.add(shadows)
 const matrix=new T.Matrix4(),order=crew.slice()
 function hide(){
   for(const m of rigs)m.mesh.visible=false
   shadows.count=0;shadows.visible=false;props.reset();props.mesh.visible=false
 }
 const byScore=(a,b)=>a.score-b.score
 function draw(cam,q,t,rx,rz){
   hide()
   const budget=q.level===0||q.memoryPressure||q.shed?2:q.level===1?4:5
   const x=cam.position.x,z=cam.position.z
   for(const p of crew){
     p.rendered=false
     // Avoid filling the camera with a face at point blank range.
     if(!p.inside||(p.x-x)**2+(p.z-z)**2<.2){p.score=Infinity;continue}
     const staff=rz<5?p.role==='clerk':p.role==='assistant'
     p.score=(rx-p.x)**2+(rz-p.z)**2-(staff?110:p.role==='visitor'?5:0)
   }
   order.sort(byScore)
   let count=0
   for(const p of order){
     if(count>=budget||p.score===Infinity)break
     const model=rigs[count++]
     p.rendered=true
     model.style(p.haircut,p.style,p.actorId)
     model.show(p.x,0,p.z,p.angle,p.slim,p.hat,p.jacket,p.skin,p.hair,.41,p.stature)
     if(p.seat)seated(model,p,t)
     else{
       poseWalker(model,p,p.actorId%54,t)
       if(p.purchase)shoppingBag(model,props,p)
       if(!p.wave&&p.alarm>.08&&!p.handoff)brace(model,p)
       else if(!p.wave&&(p.role==='clerk'||p.role==='assistant'))handheld(model,props,p,t+p.actorId)
       else if(!p.wave&&!p.purchase&&(p.action==='stock'||p.action==='browse'&&p.speed<.1))work(model,t+p.actorId)
       shadows.setMatrixAt(shadows.count++,matrix.makeTranslation(p.x,.04,p.z))
     }
   }
   shadows.visible=shadows.count>0
   shadows.instanceMatrix.needsUpdate=true
   props.done()
   return count+props.mesh.count
 }
 return {draw,hide}
}

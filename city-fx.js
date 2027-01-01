import {uploadPrefix,uploadBatch} from './instance-range.js'
import {heightAt,grade} from './terrain.js'
import * as T from 'three'
import {shell,vtx,frag} from './roam-cars.js'
import {eventCars} from './street-rival.js'
import {events} from './city-director.js'
const {sin,cos,PI,atan2,hypot,abs,min,max,round}=Math
const cyan=0x4eeeff,red=0xff2745,amber=0xffac28,white=0xe8f7ff,ink=0x0d1926
const axis=v=>round(v/132)*132
export function streetFX(scene,g){
 function batch(geo,material,n){
  const mesh=new T.InstancedMesh(geo,material,n)
  mesh.frustumCulled=false;mesh.count=0
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  mesh.setColorAt(0,new T.Color());scene.add(mesh)
  return mesh
 }
 const geo=shell(2,'coupe')
 geo.setAttribute('state',new T.InstancedBufferAttribute(new Float32Array(24),2))
 const cars=batch(geo,new T.ShaderMaterial({vertexShader:vtx,fragmentShader:frag,side:T.DoubleSide,
   uniforms:{day:{value:0},heat:{value:0},wing:{value:0},damage:{value:0}}}),12)
 const bits=batch(new T.BoxGeometry(),new T.MeshBasicMaterial(),180)
 const blips=batch(new T.OctahedronGeometry(1),new T.MeshBasicMaterial(),16)
 const strip=batch(new T.BoxGeometry(),new T.MeshBasicMaterial({transparent:true,opacity:.68,depthWrite:false,blending:T.AdditiveBlending}),100)
 const beam=batch(new T.CylinderGeometry(.23,8.8,1,18,1,true),new T.MeshBasicMaterial({transparent:true,depthWrite:false,
  side:T.DoubleSide,blending:T.AdditiveBlending,opacity:.09}),1)
 const loops=batch(new T.TorusGeometry(.69,.058,5,4),new T.MeshBasicMaterial(),16)
 const replay=batch(geo,new T.MeshBasicMaterial({transparent:true,opacity:.31,depthWrite:false}),1)
 const batches=[cars,replay,bits,blips,strip,beam,loops]
 const attitude=new T.Euler()
 const pos=new T.Vector3(),size=new T.Vector3(),turn=new T.Quaternion(),color=new T.Color(),matrix=new T.Matrix4()
 const up=new T.Vector3(0,1,0),normal=new T.Vector3(),guide=new Float32Array(10)
 function add(mesh,x,y,z,w,h,l,tint,a=0){
  const n=mesh.count
  if(n>=mesh.instanceMatrix.count)return
  if(mesh===cars){
    const v=g.activity.rival.visible?g.activity.rival:null
    const uphill=grade(x,z,sin(a),-cos(a)),cross=grade(x,z,cos(a),sin(a))
    turn.setFromEuler(attitude.set(Math.atan(uphill)+(v?.dive||0),-a,Math.atan(cross)+(v?.bank||0),'YXZ'))
    geo.attributes.state.setXY(n,v?.brake||0,0)
  }else if(mesh!==beam)turn.setFromAxisAngle(up,-a)
  const i=mesh.count++
  mesh.setMatrixAt(i,matrix.compose(pos.set(x,y,z),turn,size.set(w,h,l)))
  mesh.setColorAt(i,color.setHex(tint))
 }
 function car(x,z,a,tint,target=cars){
  if((g.x-x)**2+(g.z-z)**2<175*175)add(target,x,heightAt(x,z),z,1,1,1,tint,a)
 }
 function guideLine(){
  const x=g.x,z=g.z,X=g.goalX,Z=g.goalZ,ns=abs(axis(x)-x)<abs(axis(z)-z),endNS=abs(axis(X)-X)<abs(axis(Z)-Z)
  guide[0]=x;guide[1]=z
  guide[2]=ns?axis(x):x;guide[3]=ns?z:axis(z)
  guide[4]=ns?axis(x):axis(X);guide[5]=ns?axis(Z):axis(z)
  guide[6]=endNS?axis(X):X;guide[7]=endNS?Z:axis(Z)
  guide[8]=X;guide[9]=Z
  // Endpoints on the same straight never route past the destination.
  if((ns&&axis(x)===axis(X))||(!ns&&axis(z)===axis(Z))){
   guide[4]=guide[6];guide[5]=guide[7]
  }
  if(ns===endNS){
   if(ns&&axis(x)!==axis(X))guide[7]=axis(Z)
   if(!ns&&axis(z)!==axis(Z))guide[6]=axis(X)
  }
  for(let j=0;j<8;j+=2){
    const ax=guide[j],az=guide[j+1],dx=guide[j+2]-ax,dz=guide[j+3]-az
    const len=hypot(dx,dz)
    if(len<1.1)continue
    const fx=dx/len,fz=dz/len,angle=atan2(dx,-dz)
    const first=max(0,(x-ax)*fx+(z-az)*fz-8)
    for(let k=first+g.time*5%7;k<len&&k<first+120;k+=7){
     const xx=ax+fx*k,zz=az+fz*k
     if((xx-x)**2+(zz-z)**2>125*125)continue
     add(strip,xx,.075,zz,.33,.03,4.15,cyan,angle)
     for(let s=-1;s<=1;s+=2)add(strip,xx+fx*1.45-s*fz*.34,.08,zz+fz*1.45+s*fx*.34,.17,.03,1.07,cyan,angle-s*.74)
    }
  }
 }
 function patrol(p){
  if(p.barrier){
    const a=p.vertical?0:PI*.5
    for(let k=-4;k<=4;k++){
     const x=p.bx+(p.vertical?k:0),z=p.bz+(p.vertical?0:k)
     add(bits,x,p.delay>0||p.spike?.09:.59,z,.97,p.delay>0||p.spike?.12:1.14,.55,k%2?white:red,a)
     add(strip,x,.036,z,1,.04,3+sin(g.time*9),red,a)
     if(p.spike&&p.delay<=0)add(blips,x,.16,z,.17,.35,.17,white,a)
    }
    for(let i=-1;i<=1;i+=2)add(bits,p.bx+(p.vertical?i*4:0),1.26,p.bz+(p.vertical?0:i*4),.5,.46,.5,sin(g.time*17)*i>0?red:0x468bff)
  }
  if(!p.helicopter)return
  const x=p.hx,z=p.hz,h=27+sin(g.time*1.73)*1.4
  add(bits,x,h,z,2.1,1.75,4.9,ink)
  add(bits,x,h+.13,z-2.11,1.94,1.28,1.1,0x29738f)
  add(bits,x,h+.28,z+4,.46,.46,5,ink)
  add(bits,x,h+1,z+6.52,.18,1.85,.62,red)
  add(bits,x,h+1.13,z,.32,1,.32,ink)
  add(bits,x,h-.91,z,1,.29,1,white)
  for(let i=-1;i<=1;i+=2){
    add(bits,x+i,h-1.17,z,.11,.15,4,ink)
    add(bits,x+i,h,z,.27,.28,.66,sin(g.time*15)*i>0?red:0x128bff)
    add(bits,x,h+1.63,z,12.4,.082,.24,ink,g.time*27+i*PI*.25)
  }
  normal.set(x-p.searchX,h-1,z-p.searchZ)
  const length=normal.length()
  turn.setFromUnitVectors(up,normal.normalize())
  add(beam,(x+p.searchX)*.5,(h-1)*.5,(z+p.searchZ)*.5,1,length,1,0xbadaff)
  add(strip,p.searchX,.061,p.searchZ,11,.02,11,0x557090)
 }
 function indicators(){
  for(let i=0;i<g.count;i++){
   const c=g.traffic[i],both=c.hazards>0
   if((!both&&!c.indicator)||sin(g.time*8+i*1.7)<0||(g.x-c.x)**2+(g.z-c.z)**2>8100)continue
   const f=sin(c.a),h=cos(c.a),y=heightAt(c.x,c.z)+(c.bike?.69:.63)
   const width=c.bike?.21:.78,length=c.bike?1.05:2.38
   for(let j=-1;j<=1;j+=2){
     if(!both&&j!==c.indicator)continue
     const x=c.x+width*h*j,z=c.z+width*f*j
     for(let s=-1;s<=1;s+=2)add(bits,x+length*f*s,y,z-length*h*s,c.bike?.12:.27,.13,.09,amber,c.a)
   }
  }
 }
 return function street(camera,q){
  for(let i=0;i<batches.length;i++)batches[i].count=0
  cars.material.uniforms.day.value=g.day
  const a=g.activity
  if(!g.garage){
   indicators();patrol(g.patrol)
   if(!g.photo&&(a.active&&!a.event.aurora||g.mode==='Heist'&&g.phase!==1))guideLine()
   if(a.active){
     if(a.ghost.visible)car(a.ghost.x,a.ghost.z,a.ghost.a,cyan,replay)
     if(a.rival.visible)car(a.rival.x,a.rival.z,a.rival.a,0xff3f2a)
     for(const c of eventCars(a))car(c.x,c.z,c.a,c.color)
     if(a.id===3&&sin(g.time*8)>0)for(let i=-1;i<=1;i+=2)add(bits,139+i*.78,.65,204.4,.24,.15,.075,amber)
     if(a.id===4){
       add(bits,388,2.1,0,.24,4.2,.24,ink)
       add(bits,388,4.2,0,.81,.7,.52,amber)
     }
   }else if(g.mode==='Cruise'&&!g.meet?.active&&!g.photo){
     for(let i=0;i<events.length;i++){
       const path=events[i].path
       if(a.cool[i]>0||(path[0]-g.x)**2+(path[1]-g.z)**2>122*122)continue
       const tint=i===9?red:i<3?amber:cyan
       const high=heightAt(path[0],path[1])+3.15+.15*sin(g.time*2.1+i)
       const angle=atan2(path[0]-camera.position.x,camera.position.z-path[1])
       add(loops,path[0],high,path[1],.93,1.16,.83,tint,angle)
       add(blips,path[0],high,path[1],.21,.31,.21,white,g.time)
       add(strip,path[0],heightAt(path[0],path[1])+.066,path[1],1.45,.028,1.45,tint,PI*.25)
     }
   }
  }
  for(let i=0;i<batches.length;i++){
   const mesh=batches[i]
   mesh.visible=mesh.count>0
   if(mesh.visible){
    if(mesh===cars)uploadPrefix(geo.attributes.state,mesh.count)
    uploadBatch(mesh)
    q.instances+=mesh.count
   }
  }
 }
}

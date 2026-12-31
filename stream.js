import {uploadPrefix,uploadBatch} from './instance-range.js'
import * as T from 'three'
import {pitch} from './roam-drive.js'

// One square per crossing. Asynchronous, bounded queue: camera jumps replace
// pending work and evict slots before requesting detail for the new location.
// Core road, collider and skyline kits remain resident as a coarse fallback.
export class CellGrid {
 constructor(){
  this.ids=new Int16Array(25).fill(-1)
  this.pending=new Int16Array(25)
  this.head=this.tail=this.count=0
  this.cx=this.cz=100;this.radius=0
 }
 move(x,z,r){
  const cx=Math.round(x/pitch),cz=Math.round(z/pitch)
  if(this.cx===cx&&this.cz===cz&&this.radius===r)return false
  this.cx=cx;this.cz=cz;this.radius=r;this.head=this.tail=0
  for(let i=0;i<25;i++){
   const id=this.ids[i]
   if(id!==-1&&(Math.abs(id%101-50-cx)>r||Math.abs((id/101|0)-50-cz)>r)){
    this.ids[i]=-1;this.count--
   }
  }
  for(let ring=0;ring<=r;ring++)for(let j=-ring;j<=ring;j++)for(let k=-ring;k<=ring;k++){
   if(Math.max(Math.abs(j),Math.abs(k))!==ring||Math.abs(cx+k)>50||Math.abs(cz+j)>50)continue
   const id=(cz+j+50)*101+cx+k+50
   if(this.ids.indexOf(id)===-1)this.pending[this.tail++]=id
  }
  return true
 }
 next(){
  if(this.tail===this.head)return -1
  const slot=this.ids.indexOf(-1)
  if(slot<0)throw Error('Cell pool overflow')
  this.ids[slot]=this.pending[this.head++];this.count++
  return slot
 }
}
export function streetStream(scene){
 const grid=new CellGrid(),matrix=new T.Matrix4(),box=new T.BoxGeometry(),mat=new T.MeshBasicMaterial()
 const stride=128,colors=new T.Color()
 const props=new T.InstancedMesh(box,mat,stride*25)
 props.instanceMatrix.setUsage(T.DynamicDrawUsage);props.frustumCulled=false
 props.setColorAt(0,colors);props.count=0;scene.add(props)
 const cells=Array.from({length:25},()=>({count:0,data:new Float32Array(stride*7),sphere:new T.Sphere(new T.Vector3(),81)}))
 const frustum=new T.Frustum(),pv=new T.Matrix4()
 let timer=0,closed=false
 function fill(){
   timer=0
   if(closed)return
   const i=grid.next()
   if(i<0)return
   const cell=cells[i],id=grid.ids[i],x=(id%101-50)*pitch,z=((id/101|0)-50)*pitch
   cell.sphere.center.set(x,1,z);cell.count=0
   function add(axis,s,d,y,w,h,l,color){
    const k=cell.count++*7,a=cell.data
    a[k]=x+(axis?s:d);a[k+1]=y;a[k+2]=z+(axis?d:s)
    a[k+3]=axis?l:w;a[k+4]=h;a[k+5]=axis?w:l;a[k+6]=color
   }
   for(let ax=0;ax<2;ax++)for(let side=-1;side<2;side+=2)for(let dir=-1;dir<2;dir+=2){
    if(Math.abs((ax?x:z)+dir*45)>6609)continue
    for(let j=0;j<3;j++){
     const s=dir*(16+j*3.8)
     add(ax,s,side*11.28,.58,.19,.88,.19,0x303e53)
     add(ax,s,side*11.28,.92,.2,.085,.2,side>0?0xffac68:0x69e7ff)
    }
    const b=(40+id%8)*dir
    add(ax,b,side*13.38,.57,.57,.12,2.37,0x986350)
    add(ax,b,side*13.63,.85,.09,.55,2.37,0x88523c)
    for(let j=-1;j<=1;j+=2)add(ax,b+j*.92,side*13.38,.34,.4,.4,.18,0x222937)
    add(ax,dir*31,side*10.07,.02,.69,.021,1.1,0x111928)
    for(let j=-1;j<=1;j++)add(ax,dir*31+j*.26,side*10.07,.037,.69,.017,.065,0x4c5367)
   }
   if(grid.head<grid.tail)timer=setTimeout(fill,5)
 }
 function update(g,camera,q){
   if(grid.move(g.x,g.z,q.level===2?2:1)&&!timer)timer=setTimeout(fill,0)
   props.count=0
   frustum.setFromProjectionMatrix(pv.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
   for(let i=0;i<25;i++){
     if(grid.ids[i]<0)continue
     const c=cells[i],dist=c.sphere.center.distanceToSquared(camera.position)
     if(!frustum.intersectsSphere(c.sphere))continue
     const limit=q.level===0?86:q.level===1?126:176
     if(dist>(limit+70)**2)continue
     const a=c.data
     for(let j=0;j<c.count*7;j+=7){
       const dx=camera.position.x-a[j],dz=camera.position.z-a[j+2]
       if(dx*dx+dz*dz>limit*limit)continue
       matrix.makeScale(a[j+3],a[j+4],a[j+5]).setPosition(a[j],a[j+1],a[j+2])
       props.setMatrixAt(props.count,matrix)
       props.setColorAt(props.count++,colors.setHex(a[j+6]))
     }
   }
   props.visible=props.count>0
   if(props.visible){uploadBatch(props)}
   q.instances+=props.count;q.cells=grid.count
 }
 function dispose(){closed=true;clearTimeout(timer)}
 return {update,dispose}
}

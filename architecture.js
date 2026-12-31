import * as T from 'three'
import {doorActivity} from './visits.js'
import {streetLight} from './building-finishes.js'
import {addressId,addresses,hues} from './addresses.js'
import {shopArt} from './shopfronts.js'
const {PI,sin,cos}=Math
export function blocks(scene,geometry,cap,light=false){
 const mat=light?new T.MeshBasicMaterial():new T.MeshLambertMaterial()
 const mesh=new T.InstancedMesh(geometry,mat,cap),m=new T.Matrix4(),tint=new T.Color(),p=new T.Vector3(),scale=new T.Vector3(),rot=new T.Quaternion(),e=new T.Euler()
 mesh.count=0;mesh.frustumCulled=false;scene.add(mesh)
 function put(x,y,z,w,h,d,color,yaw=0,pitch=0,roll=0){
  if(mesh.count>=cap)throw Error('Building part ceiling')
  rot.setFromEuler(e.set(pitch,yaw,roll,'YXZ'))
  m.compose(p.set(x,y,z),rot,scale.set(w,h,d))
  mesh.setMatrixAt(mesh.count,m);mesh.setColorAt(mesh.count++,tint.set(color))
 }
 put.reset=()=>{mesh.count=0}
 put.done=()=>{mesh.visible=mesh.count>0;mesh.instanceMatrix.needsUpdate=true;if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true}
 put.mesh=mesh
 return put
}
export function texture(w,h,fn){
 const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h
 fn(canvas.getContext('2d'),w,h)
 const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=2
 return map
}
export function sign(text,color,sub=''){
 return texture(512,128,c=>{
   c.fillStyle='#111621';c.fillRect(0,0,512,128)
   c.fillStyle=color;c.fillRect(0,120,512,8)
   c.textAlign='center';c.font='italic 900 57px Arial';c.fillText(text.toUpperCase(),256,sub?73:83,476)
   c.font='700 17px Arial';c.fillStyle='#ffffff';c.fillText(sub,256,102)
 })
}
export function streetDoors(scene){
 // One byte per instance selects a glass interior or solid trim. Keep all
 // storefronts in the same draw and use the existing city atlas and climate.
 const shop=scene.userData.shopWindows,art=shopArt(scene),stamp=art.place
 const box=blocks(scene,new T.BoxGeometry(),1024,!!shop)
 const rooms=new T.InstancedBufferAttribute(new Uint8Array(1024),1)
 if(shop){
   box.mesh.geometry.setAttribute('room',rooms)
   box.mesh.material.map=shop.map
   streetLight(box.mesh.material,shop.weather,art.map)
 }
 const glow=blocks(scene,new T.BoxGeometry(),192,true)
 const slides=[]
 let cx=999,cz=999,band=-1,count=0
 function build(a,near){
  const x=a.x,z=a.z,k=a.kind,home=k===0,c=hues[k],dark=0x152130,wood=0x855336
  const brand=(k===3||k===4)&&a.id%3===1?k+3:k,garden=k===5
  if(garden){
   for(let j=-1;j<=1;j+=2)box(x+1.3,1.82,z+2*j,.27,3.48,.27,wood)
   box(x+1.3,3.25,z,.36,1.07,4.55,dark)
   stamp('brand'+brand,x+1.1,3.26,z,3.64,.91);return
  }
  const height=home?6.4:4.08
  rooms.setX(box.mesh.count,9)
  box(x+4.5,height*.5,z,8.4,height,12.7,home?0x848077:0x555360)
  box(x+4.46,height,z,8.6,.21,13.1,dark)
  box(x+.13,1.48,z,.38,2.96,12.25,home?0x75492e:0x172234)
  box(x-.06,1.37,z,.12,2.61,1.98,0x080f18)
  const interior=[4,1,3,2,1][k]
  rooms.setX(box.mesh.count,interior+4)
  slides.push({a,index:box.mesh.count,old:0})
  box(x-.135,1.43,z,.07,2.38,1.65,shop?0xd6dced:0x344758)
  box(x-.21,1.24,z+.61,.073,.64,.068,0xe3cfac)
  glow(x-.22,2.61,z,.07,.045,1.75,c)
  glow(x-.2,1.45,z-.89,.04,2.37,.052,c)
  glow(x-.2,1.45,z+.89,.04,2.37,.052,c)
  box(x-.36,2.92,z,1.67,.15,home?4.36:12.6,dark)
  stamp('brand'+brand,x-.30,3.51,z,4.91,1.09)
  box(x-.11,3.5,z,.32,1.14,5.12,dark)
  const trim=home?0xbe895c:k===1?0x965031:k===2?0x687982:k===3?0x252a35:0x297668
  for(let j of [-1,1]){
    // Projecting blade signs read in the direction of travel in each lane.
    const zz=z+j*5.32
    box(x-.43,4.53,zz,1.5,.086,.094,dark)
    box(x-.78,4.34,zz,.044,.4,.04,dark)
    stamp('crest'+brand,x-.78,3.76,zz,1.22,1.22,j===1?0:PI)
    stamp('brand'+brand,x+2.43,3.52,z+j*6.373,4.05,.78,j===1?0:PI)
    box(x-.074,3.55,z+j*4.32,.3,.86,3.37,trim)
  }
  glow(x-.268,3.12,z,.045,.056,12.06,c)
  if(near&&!home){
    stamp('open',x-.293,2.1,z+2.02,.78,.34)
    if(k===1){
      stamp('menu',x-.82,.775,z-3.7,.69,1.12,-PI*.39,-.1)
      box(x-.68,.752,z-3.7,.068,1.12,.63,wood,.35)
    }
  }
  for(let j=-1;j<=1;j+=2){
   const zz=z+3.41*j
   rooms.setX(box.mesh.count,j===1&&k===1?4:10+brand)
   box(x-.085,1.58,zz,.17,1.94,3.72,shop?(home?0xfecaa8:0xf6faff):(home?0x322d2b:0x233951))
   box(x-.245,.65,zz,.3,.125,3.89,dark)
   glow(x-.21,2.5,zz,.03,.07,3.62,home?0xffc589:c)
   if(home){
    box(x+.13,5.13,zz,.42,1.6,3.68,dark)
    rooms.setX(box.mesh.count,4)
    box(x-.097,5.13,zz,.036,1.38,3.39,0xfbc598)
    box(x-.17,4.4,zz,.42,.16,4.02,dark)
    box(x-.17,5.15,zz,.21,1.53,.082,dark)
   }
   if(!home&&k!==3){
     const stripe=k===1?0:k===2?2:1
     stamp('awning'+stripe,x-.68,2.922,zz,4.53,1.24,-PI/2,-1.146)
     stamp('awning'+stripe,x-1.247,2.559,zz,4.53,.229)
   }
   if(!near)continue
   for(let m=-1;m<=1;m++){
    box(x-.2,1.59,zz+m*1.02,.11,1.82,.06,dark)
    if(m===0)box(x-.18,.71,zz,.048,.053,3.59,wood)
    glow(x-.26,2.6,zz+1.35*m,.08,.072,.122,0xffe5ac)
   }
   for(let l=0;l<5;l++)box(x-.16,1.44,z+j*(5.46+l*.14),.23,2.69,.085,wood)
   box(x-.48,.38,z+2.16*j,.62,.57,.62,0x323445)
   box(x-.48,.65,z+2.16*j,.65,.07,.65,trim)
   if(home){
     box(x-.54,4.37,zz,.94,.13,4.18,0x908775)
     box(x-.93,5.1,zz,.06,.055,4.2,dark)
     for(let t=-3;t<=3;t++)box(x-.93,4.77,zz+t*.66,.05,.67,.049,dark)
     box(x-.62,4.52,zz+1.1*j,.43,.31,1.15,0x945b42)
     stamp('shrub',x-.62,4.84,zz+1.1*j,1.36,.59)
   }
   for(let l=0;l<3;l++)stamp('shrub',x-.48,1.024,z+2.16*j,1.03,.836,l*PI/3)
  }
 }
 function update(g,q){
  const x=Math.round(g.x/132),z=Math.floor(g.z/132),r=q.level===0?1:2
  if(cx!==x||cz!==z||r!==band){
   cx=x;cz=z;band=r
   slides.length=0;box.reset();glow.reset();rooms.array.fill(0);rooms.needsUpdate=true
   art.mesh.count=0
   if(Math.abs(x)<2&&Math.abs(z)<3)art.festival(box,glow)
   for(let j=z-r;j<=z+r;j++)for(let i=x-r;i<=x+r;i++){
    if(i< -50||i>=50||j< -50||j>=50)continue
    const a=addresses[addressId(i,j)]
    if(a&&((i-x)**2+(j-z)**2<=r*r+1))build(a,i===x&&Math.abs(z-j)<=1)
   }
   box.done();glow.done();count=box.mesh.count+glow.mesh.count
   art.finish();count+=art.mesh.count
  }
  for(const slot of slides){
   const {a,index}=slot
   const d=Math.hypot(g.x-a.x,g.z-a.z)
   const t=Math.max(g.walking?Math.max(0,Math.min(1,(3.45-d)*1.25)):0,d<60&&(g.shared?.density??g.density)!==0?doorActivity(a,(g.shared?.time??g.cityTime)||0):0)
   if(t===slot.old)continue
   slot.old=t
   const matrix=box.mesh.instanceMatrix
   matrix.array[index*16+14]=a.z-1.6*t
   matrix.array[index*16+30]=a.z+.61-1.6*t
   matrix.needsUpdate=true
  }
  q.instances+=count
 }
 return update
}

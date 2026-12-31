import * as T from 'three'
import {tex} from './world.js'
import {nearbyBays} from './vehicle-service.js'
import {roadHeight} from './elevation.js'
// Two shared batches, streamed by road cell. The lightboxes are cantilevered
// from the frontage so neither oncoming traffic nor the walk-in door is blocked.
export function serviceBays(scene){
 const sign=tex(512,96,(c,w,h)=>{
   c.fillStyle='#09151d';c.fillRect(0,0,w,h)
   c.fillStyle='#fa6033';c.fillRect(0,0,18,h);c.fillRect(w-18,0,18,h)
   c.font='italic 900 67px Arial';c.fillStyle='#f4f9ff'
   c.fillText('PITLANE',36,73,289)
   c.font='bold 29px Arial';c.fillStyle='#94ffe0'
   c.fillText('DRIVE IN',349,42,130);c.fillText('SERVICE',349,74,130)
 })
 const trim=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshBasicMaterial(),16*58)
 const signs=new T.InstancedMesh(new T.PlaneGeometry(),new T.MeshBasicMaterial({map:sign}),32)
 for(const o of [trim,signs]){
    o.name='Pitlane drive-in';o.frustumCulled=false;o.visible=false;o.count=0;scene.add(o)
 }
 const m=new T.Matrix4(),v=new T.Vector3(),scale=new T.Vector3(),c=new T.Color()
 const rot=new T.Quaternion(),e=new T.Euler()
 function box(x,y,z,w,h,d,color,yaw=0,roll=0,pitch=0){
   rot.setFromEuler(e.set(pitch,yaw,roll,'ZXY'))
   m.compose(v.set(x,y,z),rot,scale.set(w,h,d))
   trim.setMatrixAt(trim.count,m);trim.setColorAt(trim.count++,c.set(color))
 }
 function add(p){
   if(signs.count>=32)return
   const {x,z}=p,y=roadHeight(x,z),amber=0xff6325,mint=0x9cffe1,steel=0x25313e
   const top=y+4.68
   for(const side of [-1,1]){
     const t=z+side*4
     box(x+4.38,top*.5,t,.23,top+.56,.22,steel)
     box(x+4.18,top*.5,t,.075,top*.76,.095,mint)
     box(x+1.22,top,t,6.56,1.05,.36,steel)
     box(x+1.22,top+.55,t,6.63,.065,.38,amber)
     box(x+.21,top-.54,t,4.23,.045,.21,mint)
     m.makeRotationY(side>0?0:Math.PI);m.scale(v.set(5.05,.947,1))
     signs.setMatrixAt(signs.count++,m.setPosition(x+.66,top,t+side*.191))
     // Follow the same graded lattice as the wheels. Short segments avoid
     // floating rings on rolling streets outside downtown.
     for(let i=-5;i<5;i++){
        const X=x+side*1.82,Z=z+.84*i,h=roadHeight(X,Z),b=roadHeight(X,Z+.84)
        box(X,.031+(h+b)/2,Z+.42,.145,.014,.855,i%3?amber:mint,0,0,Math.atan((h-b)/.84))
     }
     for(let i=-3;i<3;i++){
        const X=x+i*.6,Z=z+side*3.95,h=roadHeight(X,Z),b=roadHeight(X+.6,Z)
        box(X+.3,.031+(h+b)/2,Z,.61,.014,.18,amber,0,Math.atan((b-h)/.6))
     }
     for(const a of [-1,1]){
        const X=x+a*.55,Z=z+side*3.12
        box(X,.055+roadHeight(X,Z),Z,1.31,.02,.24,mint,-a*side*.46,Math.atan(roadHeight(X+.5,Z)-roadHeight(X-.5,Z)))
     }
   }
   box(x+4.38,top+.41,z,.29,.36,8.35,steel)
   box(x-1.93,top+.41,z,.14,.11,8,amber)
 }
 let ix,iz
 return function update(g,cam,q){
   const x=Math.round(g.x/48),z=Math.round(g.z/48)
   if(x!==ix||z!==iz){
     ix=x;iz=z;trim.count=signs.count=0
     nearbyBays(48*x,48*z,216,add)
     if(trim.count){
       trim.instanceMatrix.needsUpdate=trim.instanceColor.needsUpdate=signs.instanceMatrix.needsUpdate=true
     }
   }
   trim.visible=signs.visible=trim.count>0&&!g.room
   if(trim.visible&&q)q.instances=(q.instances||0)+trim.count+signs.count
 }
}

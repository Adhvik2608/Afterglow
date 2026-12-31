import {conePose} from './cone-flight.js'
const {abs,sin,cos,hypot,min,max,atan2,round}=Math
export function resetCones(g){
 const pool=g.surfaces?.cones
 if(!pool)return
 pool.active=0
 for(const p of pool.items)Object.assign(p,{row:null,moving:false,predicted:0,age:0,turn:0,u:0,v:0,y:0,dirty:false})
 if(pool.vertex){pool.vertex.array.set(pool.base);pool.vertex.needsUpdate=true}
}
const pose={}
export function workzone(g,dt){
 const pool=g.surfaces?.cones
 if(!pool)return
 const shared=g.shared?.props,near=abs(g.x-1456)<90&&abs(g.z+4291)<122
 if(!near&&(shared||!pool.active))return
 const car=g.vehicle,s=sin(g.a),c=cos(g.a),bike=car.shape==='bike'
 const speed=hypot(g.speed,g.slide)
 let active=0,dirty=false
 for(let id=0;id<pool.items.length;id++){
   const p=pool.items[id]
   let age=p.row?(shared&&!p.predicted?min(2,max(0,g.shared.time-p.row[2]*.001)):min(2,max(0,p.age)+dt)):0
   let changed=p.dirty||p.moving&&age!==p.age
   if(p.moving&&changed){
     conePose(pose,p.row,age)
     p.u=pose.x-p.x;p.v=pose.z-p.z;p.y=pose.y;p.vx=pose.vx;p.vz=pose.vz;p.turn=pose.turn
   }
   const X=p.x+(p.u||0),Z=p.z+(p.v||0),dx=X-g.x,dz=Z-g.z
   if((!p.moving||shared&&age>=2&&!p.predicted)&&near&&!g.walking&&speed>.28&&g.vehicleY<.95&&g.vehicleY>-.65&&abs(dx)+abs(dz)<4.5){
     const f=s*dx-c*dz,r=c*dx+s*dz
     const behind=abs(f)-(bike?1:1.94),wide=abs(r)-(bike?.31:.87)
     if(hypot(max(0,behind),max(0,wide))<.274&&f*g.speed+r*g.slide>0){
       const k=min(1,4.8/(car.mass||1500)),side=Math.sign(r)||1
       const a=g.a+atan2(g.slide,g.speed)+side*min(.31,abs(r)*.2)
       const impulse=p.moving?speed*.68:speed
       p.row=shared?shared.launch(id,X,Z,a,impulse,side,p.row?.[1]||0):
        [id,1,0,round(100*X),round(100*Z),0,round(a*1000),side*round(100*impulse),0,0,round((g.wetness||0)*1000)]
       p.predicted=shared?p.row[1]:0
       p.moving=true;age=dt;changed=true
       conePose(pose,p.row,age)
       p.u=pose.x-p.x;p.v=pose.z-p.z;p.y=pose.y;p.vx=pose.vx;p.vz=pose.vz;p.turn=pose.turn
       g.speed*=1-k;g.slide*=1-k;g.v=abs(g.speed)
       g.yawRate=(g.yawRate||0)+k*r*speed*.45
       g.shake=max(g.shake||0,min(.22,speed*.006))
       g.coneTime=g.time
     }
   }
   if(!shared&&p.moving&&(!near||age>=2&&dx*dx+dz*dz>=55*55)){
     p.row=null;p.moving=false;changed=true
   }
   if(p.moving)active++
   p.age=age;p.dirty=false
   if(!changed)continue
   const a=pool.vertex
   if(!p.moving){
     p.u=p.v=p.turn=p.y=0
     if(a){a.array.set(pool.base.subarray(p.start,p.end),p.start);dirty=true}
     continue
   }
   if(!a)continue
   const cs=cos(p.turn),sn=sin(p.turn),src=pool.base
   for(let i=p.start;i<p.end;i+=3){
     const x=src[i]-p.cx,z=src[i+2]-p.cz,h=src[i+1]
     const forward=x*p.vx+z*p.vz
     const shift=forward*(cs-1)+h*sn
     a.array[i]=src[i]+p.u+shift*p.vx
     a.array[i+1]=p.y+h*cs+(.34-forward)*sn
     a.array[i+2]=src[i+2]+p.v+shift*p.vz
   }
   dirty=true
 }
 if(dirty)pool.vertex.needsUpdate=true
 pool.active=active
}

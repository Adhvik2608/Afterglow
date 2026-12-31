// Local motion stays independent of the city visit clock. Only offsets and
// gaze are integrated, so an unloaded room needs no background simulation.
const {abs,min,max,sin,cos,atan2,hypot,exp,PI}=Math
const clamp=(v,a,b)=>max(a,min(b,v))
const wrap=a=>atan2(sin(a),cos(a))
const smooth=x=>x<=0?0:x>=1?1:x*x*(3-2*x)
const face=(x,z)=>atan2(x,-z)

function sidestep(p,s,x,z,radius,legal){
 const c=cos(p.angle),a=sin(p.angle),dx=p.x-x,dz=p.z-z
 const across=dx*c+dz*a,along=dx*a-dz*c
 if(abs(along)>1.52||abs(across)>=radius)return false
 // Pick a passing side once and hold it at the crossing, even if the
 // player steps slightly across the route. Try the other side at a wall.
 let side=s.side||(abs(across)>.09?Math.sign(across):p.side||1)
 const pressure=smooth((1.52-abs(along))/.86)
 const gate=p.role==='visitor'?smooth((4.45-p.z)/.54):1
 const weight=pressure*(p.z<4.6?gate:1)
 if(!weight)return false
 for(let n=0;n<2;n++,side=-side){
   const distance=side*min(1.08,radius-side*across)*weight
   const u=p.x+c*distance,v=p.z+a*distance
   if(legal(u,v)&&legal((u+p.x)*.5,(v+p.z)*.5)){
      p.x=u;p.z=v;s.side=side
      return true
   }
 }
 // A narrow gap can be too small to pass. Wait behind the obstacle until
 // there is room rather than crossing a cabinet or queueing on its top.
 const push=(along<0?-1:1)*max(0,radius-abs(along))*weight
 const u=p.x+a*push,v=p.z-c*push
 if(legal(u,v)){p.x=u;p.z=v;return true}
 return false
}
function move(p,s,dt,legal){
 const dx=p.x-s.x,dz=p.z-s.z,d=hypot(dx,dz)
 const top=p.role==='visitor'?max(2.26,p.speed+.48):1.48
 const scale=min(1,dt*top/max(.0001,d))
 const x=s.x+dx*scale,z=s.z+dz*scale
 if(legal(x,z)){p.x=x;p.z=z}
 else if(legal(x,s.z)){p.x=x;p.z=s.z}
 else if(legal(s.x,z)){p.x=s.x;p.z=z}
 else if(legal(s.x,s.z)){p.x=s.x;p.z=s.z}
 const vx=p.x-s.x,vz=p.z-s.z
 const speed=hypot(vx,vz)/dt
 p.speed=s.speed+(min(top,speed)-s.speed)*(1-exp(-dt*15))
 if(speed>.23&&p.role==='visitor'&&p.action==='walk'){
   const turn=wrap(face(vx,vz)-p.angle)
   p.angle+=clamp(turn,-.87,.87)*smooth(speed/.95)
 }
}

export function roomResponse(crew){
 for(const p of crew)p.response={}
 let previous,priorX,priorZ,vx,vz,shock
 function enter(place,incident,now){
   previous=undefined;vx=vz=shock=0
   for(const p of crew){
     p.response.active=false;p.response.side=0
     p.handoff=p.alarm=p.panic=0;p.yielding=false
     if(p.visitGait){p.visitGait.initialized=false;p.visitGait.lastTime=-1}
   }
   if(!incident)return
   const age=now-incident.time,d=hypot(place.x-incident.x,place.z-incident.z)
   if(d<29&&age>=0&&age<8&&incident.deltaV>4.5)
      shock=smooth((29-d)/18)*smooth((8-age)/4)*smooth((incident.deltaV-4.5)/9)
 }
 function update(time,rx,rz,wait,legal,peers){
   const elapsed=time-previous,dt=elapsed>0&&elapsed<.32?elapsed:0
   const blend=dt?1-exp(-dt*11):1
   vx=dt?vx+blend*(clamp((rx-priorX)/dt,-4,4)-vx):0
   vz=dt?vz+blend*(clamp((rz-priorZ)/dt,-4,4)-vz):0
   previous=time;priorX=rx;priorZ=rz
   let customer=null
   for(const guest of crew)if(guest.inside&&guest.role==='visitor'&&guest.action==='order')customer=guest
   for(const p of crew){
     const s=p.response
     if(!p.inside){s.active=false;p.alarm=p.panic=p.handoff=0;p.yielding=false;continue}
     const clerk=p.role==='clerk',assistant=p.role==='assistant',visitor=p.role==='visitor'
     const same=dt&&s.active&&s.id===p.actorId&&s.cycle===p.cycle
     if(!same){s.side=0;s.greet=0;s.near=false;s.gaze=p.look||0}
     let rx=priorX,rz=priorZ,distance=hypot(p.x-rx,p.z-rz),otherPlayer=false
     if(peers?.length&&!wait&&p.until<=time)for(const driver of peers){
       if((driver.z>5)!==(p.z>5))continue
       const d=hypot(p.x-driver.x,p.z-driver.z)
       if(d<distance){distance=d;rx=driver.x;rz=driver.z;otherPlayer=true}
     }
     const visible=(p.z>5)===(rz>5)
     const counter=clerk&&rz> -2.1&&rz<.4&&abs(rx-.91)<1.92
     const serving=wait>0&&(counter||assistant&&rz>7)
     const greeting=p.until>time
     const exchange=!counter&&!greeting&&(clerk?customer:customer===p?crew[0]:null)
     const delay=(p.actorId%7)*.046
     p.alarm=shock*smooth((time-delay)/.18)*smooth((3.45+delay-time)/1.56)*(assistant?.38:1)
     p.panic=p.alarm>.28&&time<.93+delay?1:0
     p.handoff=serving?smooth((1.35-wait)/.47)*smooth(wait/.46):0
     if(exchange&&clerk&&p.alarm<.1){
       const remaining=((customer.slot?.625:.497)-customer.indoors)*18
       p.handoff=smooth(2*(1.3-remaining))*smooth(remaining*2)
     }
     if((clerk||assistant)&&visible){
       if((counter||distance<2.53)&&!s.near){s.greet=time;s.near=true}
       else if(!counter&&distance>3.42)s.near=false
       if(s.near&&time-s.greet<1.12&&!serving&&!greeting){
         p.wave=max(p.wave,.64*sin(PI*(time-s.greet)/1.12))
         p.talk=max(p.talk,.48)
       }
     }else s.near=false
     if(!greeting&&(p.alarm>.1||serving))p.wave=0
     if(serving)p.talk=1
     // Behind the till the operator steps to the customer's side of the
     // counter. Never move a seated guest or alter the player's own path.
     if(clerk&&(counter||exchange)&&p.z< -3.45&&p.z> -3.9){
       const x=clamp(counter?rx:customer.x,.64,2.02)
       if(legal(x,p.z))p.x=x
     }
     const scriptedX=p.x,scriptedZ=p.z
     let yielding=false,watchX=rx,watchZ=rz
     if(!p.seat){
       if(visible&&distance<1.94){
         yielding=sidestep(p,s,rx+(otherPlayer?0:.19*vx),rz+(otherPlayer?0:.19*vz),.79,legal)
       }else s.side=0
       if(visitor&&!yielding){
         for(const other of crew){
           if(other===p)break
           if(!other.inside||abs(other.x-p.x)>.78||abs(other.z-p.z)>.8)continue
           if(sidestep(p,s,other.x,other.z,.68,legal)){
             yielding=true;watchX=other.x;watchZ=other.z;break
           }
         }
       }
       if(!legal(p.x,p.z)){p.x=scriptedX;p.z=scriptedZ}
       if(same)move(p,s,dt,legal)
     }
     p.yielding=yielding
     // Give explicit conversation first priority. A nearby impact draws
     // attention to the front door, then work and browsing resume.
     let strength=0,angle=p.angle
     if(greeting||serving||counter||yielding||visible&&distance<2.54){
       angle=face(watchX-p.x,watchZ-p.z)
       strength=greeting||serving||counter?1:yielding?.85:.76*smooth((2.54-distance)/1.16)
     }
     if(exchange&&!yielding){
       angle=face(exchange.x-p.x,exchange.z-p.z);strength=.88
     }
     if(p.alarm>.04&&!greeting&&!serving){
       angle=face(-p.x,4.81-p.z);strength=p.alarm
     }
     const base=p.angle
     if(!p.seat){
       const limit=visitor&&p.speed>.3?.25:1.48
       p.angle+=strength*clamp(wrap(angle-base),-limit,limit)
       if(same)p.angle=s.angle+clamp(wrap(p.angle-s.angle),-dt*5.8,dt*5.8)
     }
     const target=clamp(-wrap(angle-p.angle),-.77,.77)
     const gaze=(p.look||0)*(1-strength)+target*strength
     p.look=s.gaze+=blend*(gaze-s.gaze)
     s.active=true;s.x=p.x;s.z=p.z;s.angle=p.angle;s.speed=p.speed;s.id=p.actorId;s.cycle=p.cycle
   }
 }
 return {enter,update}
}

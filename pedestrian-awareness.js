// Short-horizon, constant-velocity prediction. All positions are metres, time
// is simulation time. Reuse each walker's state rather than allocating events.
const {sin,cos,abs,min,max}=Math
const unit=x=>min(1,max(0,x))

export function resetAttention(p){
 p.startle=p.brace=p.flinch=p.notice=p.retreat=p.sidestep=p.caution=0
 p.watchX=p.watchZ=p.gate=p.browse=p.detour=0
 p.incidentAt=-Infinity
}

// A car stopped before the zebra is fine. One occupying it, or about to
// intersect the first steps of the walk, blocks *entry* until a clear gap.
function blocks(p,x,z,vx,vz,reach){
 const along=(p.axis?z:x)*p.dir,side=p.axis?x:z
 if(along< -2.6||along>27)return false
 if(abs(side)<reach&&along>-.5)return true
 const ux=vx-(p.axis?0:p.dir*2),uz=vz-(p.axis?p.dir*2:0)
 const t=-(x*ux+z*uz)/(ux*ux+uz*uz+.01)
 // A fast approach also needs a buffer for uncertainty in the driver's turn.
 const margin=vx*vx+vz*vz>36?4.9:2.7
 return t>0&&t<3.65&&(x+t*ux)**2+(z+t*uz)**2<margin*margin
}

function busyRoad(g,p){
 for(let j=0;j<g.count+(g.cops?.length||0);j++){
   const c=j<g.count?g.traffic[j]:g.cops[j-g.count]
   if(!c.alive||c.roadY>1.65)continue
   const x=c.x-p.x,z=c.z-p.z
   if(abs(x)>75||abs(z)>75)continue
   const s=sin(c.a),h=cos(c.a),lateral=c.slide||0
   if(blocks(p,x,z,c.v*s+lateral*h,-c.v*h+lateral*s,1.5+1.05*abs(p.axis?s:h)))return true
 }
 return false
}

// A turning driver can stop with the nose across the paint after entry.
// Walk around that overhang within the stripes, without stopping in a lane.
function crossingEdge(g,p){
 let nearest=12,offset=0
 for(let i=0;i<g.count;i++){
   const c=g.traffic[i]
   if(!c.alive||c.v>3||c.roadY>1.65)continue
   const d=((p.axis?c.z:c.x)-p.u)*p.dir
   if(d< -3.5||d>7.1||abs(d)>nearest)continue
   const side=((p.axis?c.x:c.z)-p.line)*p.side
   if(abs(side)>4.3)continue
   const clearance=1.55+1.26*abs(p.axis?sin(c.a):cos(c.a))
   if(abs(side-p.offset)>clearance+.65)continue
   nearest=abs(d)
   offset=side>-.28?min(-.01,side-clearance):max(.01,side+clearance)
 }
 return offset
}

function approach(p,x,z,vx,vz,walking){
 const ux=vx-(p.axis?0:p.dir*p.speed),uz=vz-(p.axis?p.dir*p.speed:0)
 const t=min(walking?.82:1.68,max(0,-(x*ux+z*uz)/(ux*ux+uz*uz+.01)))
 const gap=(x+ux*t)**2+(z+uz*t)**2
 return gap+t*3-(!walking&&vx*vx+vz*vz>25&&gap<3.7**2&&t>0?22:0)
}

export function watchStreet(g,p,i,dt,dx,dz,d2,vx,vz,risk,curb,offRoad){
 p.recover=max(0,p.recover-dt);p.notice=max(0,p.notice-dt)
 p.retreat=max(0,p.retreat-dt);p.gate=max(0,p.gate-dt)
 p.flinch=max(0,p.flinch-dt*1.84)
 p.sidestep=p.caution=0
 // Consider a closing car before the closest stationary driver. Keep every
 // approach in the crossing test even when someone else has our attention.
 const localBlocks=curb&&!g.walking&&blocks(p,dx,dz,vx,vz,2.5)
 const peers=g.shared?.obstacles
 let walking=g.walking
 if(peers?.length){
   let score=approach(p,dx,dz,vx,vz,walking)
   for(const b of peers){
     const bx=b.x-p.x,bz=b.z-p.z
     if(abs(bx)>85||abs(bz)>85)continue
     if(curb&&!b.walker&&blocks(p,bx,bz,b.vx,b.vz,2.5))p.gate=.24+i%4*.033
     const rank=approach(p,bx,bz,b.vx,b.vz,b.walker)
     if(rank<score){
       score=rank;dx=bx;dz=bz;d2=bx*bx+bz*bz;vx=b.vx;vz=b.vz;walking=b.walker
     }
   }
 }
 const ux=vx-(p.axis?0:p.dir*p.speed),uz=vz-(p.axis?p.dir*p.speed:0)
 const eta=min(walking?.82:1.68,max(0,-(dx*ux+dz*uz)/(ux*ux+uz*uz+.01)))
 const x=dx+eta*ux,z=dz+eta*uz,gap=x*x+z*z
 const moving=vx*vx+vz*vz
 const threat=!walking&&moving>5**2&&(gap<3.7**2&&eta>0||d2<4.4**2)||risk===2&&p.cross
 if(threat){
   if(!p.panic)p.flinch=.87
   p.panic=.82+i%5*.115
   p.notice=1.3;p.watchX=p.x+dx;p.watchZ=p.z+dz
 }else p.panic=max(0,p.panic-dt)
 // Someone on foot gets personal space, a car a wider berth. Check the
 // parked vehicle independently so getting out doesn't erase its footprint.
 const parked=g.walking&&!g.parkAbove&&g.park
 let ax=x,az=z,separation=gap,room=walking?1.66:3.14
 if(parked){
   const px=parked.x-p.x,pz=parked.z-p.z
   if(px*px+pz*pz<min(12,separation*3)){
     ax=px;az=pz;room=3.14;separation=px*px+pz*pz
   }
 }
 if(separation<room*room){
   const lateral=(p.axis?ax:az)*p.side
   const depth=(p.axis?az:ax)*p.dir
   const direction=lateral>.12?-1:1
   p.sidestep=direction*unit((room-Math.sqrt(separation))*.99)
   if(depth>-.09&&abs(lateral)<room*.71)p.caution=unit((room-depth)/room)
 }
 if(risk>.5||threat)p.recover=.35
 if(!p.cross)p.detour=0
 else if(((g.frame+i)&3)===0||dt>.05)p.detour=crossingEdge(g,p)
 if(curb&&!p.gate){
   if(localBlocks||
      (parked&&blocks(p,parked.x-p.x,parked.z-p.z,0,0,2.5))||busyRoad(g,p)){
     p.gate=.24+i%4*.033
   }
 }
 const event=g.incident
 if(event&&event.time!==p.incidentAt){
   const age=g.time-event.time
   if(age>=.065+(i*17%13)*.02){
     p.incidentAt=event.time
     const ex=event.x-p.x,ez=event.z-p.z,r2=ex*ex+ez*ez
     const force=unit(event.deltaV*.083),range=11+force*26
     if(age<.93&&force>.11&&r2<range*range){
       const impact=(.28+.72*force)*(1-Math.sqrt(r2)/range)
       p.notice=1.21+impact*2+(i*7%11)*.085
       p.watchX=event.x;p.watchZ=event.z
       p.flinch=max(p.flinch,unit(impact*(1.05+i%3*.28)))
       if(impact>.32)p.recover=.8+impact
       // Only reverse on a clear stretch of pavement. Already crossing?
       // Keep heading for the far kerb, even if startled mid-crossing.
       if(offRoad&&impact>.42&&r2<11**2){
         p.retreat=.82+impact+i%4*.13
         if((p.axis?ez:ex)*p.dir>0)p.dir*=-1
       }
     }
   }
 }
 p.startle+=(p.flinch-p.startle)*min(1,dt*(p.flinch>p.startle?22:7))
 const tense=threat?1:unit(max(p.retreat,p.panic))
 p.brace+=(tense-p.brace)*min(1,dt*8)
}

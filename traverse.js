import {castSolids} from './solid-contact.js'
import {footProps,propFloor} from './foot-props.js'
import {heightAt} from './terrain.js'
import {land} from './foot-motion.js'
const {max,min,abs,hypot,sin,cos}=Math
// Keep the body just outside the contact plane until its feet clear the lip.
// The roof is sampled a second time across the edge to handle slanted roofs,
// projecting eaves and stacked facade sections that have no floor between them.
export function traverse(g,p,dt,x,z,sprint,holding){
 const world=g.surfaces
 const floor=p.floorY??heightAt(g.x,g.z)
 const feet=floor+p.height
 const cache=world.roadside?.(g.x,g.z),props=cache?.rigid
 const face=p.faceHit??={}
 if(cache?.walls&&!p.gripWall&&castSolids(face,cache,g.x,g.z,feet,x-g.x,z-g.z,0,.295,p.crouching?1.05:1.56,.48,false)){
   const dx=x-g.x,dz=z-g.z,into=dx*face.nx+dz*face.nz
   // Keep direct approaches climbable. Slide on grazing and corner impacts.
   if(-into<hypot(dx,dz)*.77||!holding){
     x-=face.nx*into*(1-face.t);z-=face.nz*into*(1-face.t)
   }
 }
 if(props?.length){
   const hit=p.propHit??={}
   footProps(hit,props,g.x,g.z,feet,x-g.x,z-g.z,p.crouching?1.05:1.62)
   x=hit.x;z=hit.z
 }
 // Project glancing contacts onto the local side or bumper before the
 // surface sweep. Keeping the tangent lets the player run past the door.
 const roof=(g.vehicleY??heightAt(g.park.x,g.park.z))+(g.vehicle.shape==='bike'?1.03:g.vehicle.shape==='pickup'||g.vehicle.shape==='van'?2.19:1.42)
 const c=cos(g.park.a),s=sin(g.park.a)
 const width=g.vehicle.shape==='bike'?.69:1.39,length=g.vehicle.shape==='bike'?1.52:2.53
 const u=(x-g.park.x)*c+(z-g.park.z)*s,v=(x-g.park.x)*s-(z-g.park.z)*c
 const parked=abs(u)<width&&abs(v)<length
 if(parked&&feet<roof-.1&&!p.height&&!p.gripWall){
   const side=(g.x-g.park.x)*c+(g.z-g.park.z)*s
   const end=(g.x-g.park.x)*s-(g.z-g.park.z)*c
   const lateral=abs(side)>=width-.00001
   const along=lateral?v-end:u-side
   if(abs(along)<max(.00001,.12*hypot(x-g.x,z-g.z))){
     g.speed=g.v=0;p.floorY=floor;return ''
   }
   const fix=lateral?Math.sign(side)*(width+.0001)-u:Math.sign(end)*(length+.0001)-v
   x+=fix*(lateral?c:s);z+=fix*(lateral?s:-c)
 }
 let dx=x-g.x,dz=z-g.z
 const distance=hypot(dx,dz)
 if(distance>.00001){dx/=distance;dz/=distance}
 const step=.48
 // Keep hand reach when the feet have stopped at the wall. A sweep
 // based only on current speed would lose the grip on the next tick.
 const lead=.31+(p.gripWall?max(.16,distance):distance)
 const touch=world.probe(g.x,g.z,feet,dx*lead,dz*lead,step,p.crouching?1.05:1.56)
 let wall=touch.wall
 const next=world.probe(x,z,feet,0,0,step)
 let ground=next.floor,water=next.water,above=next.above
 // Sloping faces, raised thresholds, and banks out of the water.
 if(above<feet+1.55&&above>feet+step)wall=max(above,wall)
 if(ground>feet+step)wall=max(ground,wall)
 if(parked&&feet<roof-.1&&(p.height||p.gripWall))wall=max(wall,roof)
 if(parked&&feet>=roof-.1)ground=max(ground,roof)
 // A curb or shallow step belongs to foot placement, not a mantle.
 if(!p.gripWall&&wall<=feet+step)wall=-Infinity
 if(p.gripWall&&p.gripTop>feet&&p.gripTop-feet<.1)wall=max(p.gripTop,wall)
 if(distance>.00001&&wall>feet+(p.gripWall?0:.08)&&holding){
    const nx=g.x+dx*(lead+.22),nz=g.z+dz*(lead+.22)
    const ahead=world.probe(nx,nz,wall,0,0,.62)
    let stop=max(wall,ahead.floor)
    // A roof parapet can be in front of a higher wall. Continue to its
    // next section while input is held, with a fresh contact test each tick.
    const low=stop-feet<1.35
    // A low hurdle can be crossed in stride. A full climb needs both
    // hands, so it consumes the remaining horizontal momentum.
    if(!p.gripWall)p.mantleSpeed=low?g.v*.71:0
    if(!low)p.mantleSpeed=0
    const rate=low?5:p.fastClimb||sprint?8:4.2
    p.floorY=min(stop,feet+rate*dt);p.height=p.up=p.fallSpeed=p.anticipate=0
    p.gripWall=true;p.gripTop=stop;p.crouching=p.cover=false
    g.speed=g.v=0
    if(stop-p.floorY<.001){
      const again=world.probe(g.x,g.z,stop+.01,dx*(lead+.22),dz*(lead+.22))
      if(again.wall<=stop+.1){
        p.mantleX=nx;p.mantleZ=nz;p.mantleTime=.16
        p.gripWall=false
      }
    }
    return low?'Mantle':'Climb'
 }
 if(p.gripWall&&!holding){
    g.speed=g.v=0
    return 'Climb'
 }
 p.gripWall=false
 if(wall>feet+.08){
   g.speed=g.v=0;x=g.x;z=g.z
   ground=world.probe(x,z,feet).floor
 }
 if(props?.length)ground=propFloor(props,x,z,feet,ground)
 g.x=x;g.z=z
 if(p.height>0){
   if(above-feet<1.74&&p.up>0)p.up=0
   if(ground>feet){land(p,-p.up);p.height=p.up=0;p.floorY=ground}
   else if(floor-ground<.55){p.floorY=ground;p.height=feet-ground}
   else {p.floorY=feet;p.fallSpeed=-p.up;p.up=p.height=0}
   return ''
 }
 if(floor-ground>.52||p.fallSpeed&&ground<floor){
    // A long drop uses gravity in metres per second squared. Integrate
    // the average speed so the fall is independent of the frame rate.
    const initial=p.fallSpeed||0
    p.fallSpeed=min(43,initial+9.81*dt)
    p.floorY=max(ground,floor-(initial+p.fallSpeed)*.5*dt)
    if(p.floorY>ground)return 'Fall'
    land(p,p.fallSpeed)
 }
 p.floorY=ground;p.fallSpeed=0
 return water?'Swim':''
}

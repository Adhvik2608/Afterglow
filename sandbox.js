import {balanceLimits,tumble} from './balance.js'
import {advanceClimate} from './climate.js'
import {resetChassis} from './tire-forces.js'
import {heightAt} from './terrain.js'
import {LIMIT,ROAD} from './districts.js'
import {makeCharacter,clearPose,beginTransfer,locomotion,poseTick,walkable} from './character-state.js'
import {equip,shift,roster} from './sandbox-physics.js'
const {abs,sin,cos,min,max,hypot}=Math
export const places=['Neon Row','Boardwalk','Docklands','The Palms','Red Bluff','North Quay']
const landings=[[3.6,87,0],[396,84,0],[-264,346,0],[264,203,0],[-396,-84,0],[0,-396,Math.PI/2]]
export const periods=['Storm','Night','Sunset','Day','Cycle']
export function initSandbox(g){
 Object.assign(g,{character:makeCharacter(),timeScale:1,duck:1,door:0,radial:false,photo:false,photoCapture:0,radioNext:false,mode:'Heist',gearbox:'Auto',tune:'Street',tcs:true,absOn:true,stm:true,driver:0,
 drivers:[{name:'Kai',outfit:0,hat:true,build:0},{name:'Sol',outfit:1,hat:false,build:1}],
 walking:false,walkPhase:0,exit:0,park:{x:0,z:0,a:0,alive:true,brake:0},
 density:56,clock:'Storm',rain:1,day:0,sunset:0,telemetry:false,score:0,garage:false,
 frame:0,parked:false,clutch:false,heat:false,location:0,dragStart:0,timer:0})
 advanceClimate(g,0)
 equip(g,0)
}
export function weather(g,dt){
 if(!g.garage)poseTick(g,dt)
 advanceClimate(g,dt)
}
// Snap map clicks onto the closest road. Preserve exact lanes and heading
// inside the roadway. Leave enough space for the nose at the edge of the map.
export function relocate(g,x,z,a=0,internal=false,shore=false){
 if(!Number.isFinite(x)||!Number.isFinite(z)||!Number.isFinite(a))return false
 if(!internal&&(g.meet?.active||g.coop?.active||g.activity?.active||g.place>0||
    g.mode==='Drag'||g.mode==='Heist'&&g.phase>0)){
   g.alert='FAST TRAVEL   /   FINISH THIS SESSION FIRST';g.alertTime=2.4
   return false
 }
 const safe=LIMIT-3
 if(!shore){x=min(safe,max(-safe,x));z=min(safe,max(-safe,z))}
 const sx=ROAD*Math.round(x/ROAD),sz=ROAD*Math.round(z/ROAD)
 const dx=abs(x-sx),dz=abs(z-sz)
 if(!shore&&min(dx,dz)>8){
   if(dx<=dz)x=sx+Math.sign(x-sx)*3.6
   else z=sz+Math.sign(z-sz)*3.6
 }
 clearPose(g)
 g.lookYaw=g.lookPitch=0;g.cameraCut=true
 g.groundY=g.vehicleY=heightAt(x,z);g.airborne=false;g.verticalV=g.roadPitch=g.roadBank=0
 g.location=-1;g.x=x;g.z=z;g.a=a
 g.walking=false;g.exit=0;g.speed=g.v=g.slide=g.turn=g.timer=g.throttle=g.brake=0
 g.ax=g.ay=g.pitch=g.roll=g.slipAngle=g.shiftTime=g.steering=g.spark=g.hit=g.shake=0
 resetChassis(g);g.gear=1;g.boosting=false
 g.dragStart=g.z;g.score=0;g.alertTime=0
 g.resetStreet?.()
 return true
}
export function teleport(g,id,internal=false){
 const p=landings[id]
 if(!p||!relocate(g,p[0],p[1],p[2],internal))return false
 g.activity?.cancel()
 g.location=id
 return true
}
export function missionMode(g,name){
 g.mode=name;g.heat=name==='Heist';g.siren=g.capture=g.place=g.phase=g.calm=g.timer=g.score=0
 g.goalX=g.contract.x;g.goalZ=g.contract.z
 for(let i=0;i<5;i++)g.cops[i].alive=false
 teleport(g,name==='Drag'?2:name==='Drift'?1:0,true)
}
import {castSolids} from './solid-contact.js'
export function action(g,k,tap){
 if(k==='KeyQ'||k==='KeyE')shift(g,k==='KeyQ'?-1:1)
 if(k==='KeyV'){g.driver=1-g.driver;g.character.zoom=1;g.alert=g.drivers[g.driver].name.toUpperCase()+'   /   DRIVER '+(g.driver+1);g.alertTime=1.2}
 if(k==='KeyF'){
  if(g.mode==='Heist'&&g.phase===1){g.alert='ESCAPE FIRST';g.alertTime=1.2;return}
  if(g.walking){
   if(hypot(g.park.x-g.x,g.park.z-g.z,(g.character.floorY??heightAt(g.x,g.z))-(g.vehicleY??heightAt(g.park.x,g.park.z)))>4){g.alert='MOVE CLOSER TO YOUR CAR';g.alertTime=1.4;return}
   const offset=(g.character.yaw??g.a)-g.park.a
   g.lookYaw=Math.atan2(Math.sin(offset),Math.cos(offset))
   g.lookPitch=Math.max(-.27,Math.min(.83,(g.character.pitch??.19)-.19))
   g.walking=false;resetChassis(g);g.turn=g.slide=0;beginTransfer(g);g.x=g.park.x;g.z=g.park.z;g.a=g.park.a;g.speed=g.v=0
  }else{
   const speed=hypot(g.v,g.slide),p=g.character,age=tap-p.exitTap
   p.exitTap=undefined
   // Only two explicit, non-repeating button presses can arm an exit at
   // speed. Scripted interactions and all automatic transfer calls omit tap.
   const armed=Number.isFinite(tap)&&!g.airborne&&!g.garage&&!g.room&&speed>=balanceLimits.bail
   const bail=armed&&age>0&&age<=balanceLimits.tapMs
   if(!bail&&(speed>2||g.airborne)){
     if(armed)p.exitTap=tap
     g.alert=armed?'STOP TO GET OUT   /   TAP F AGAIN TO BAIL':'STOP TO GET OUT'
     g.alertTime=1.4;return
   }
   const forward=g.speed,lateral=g.slide
   const y=g.vehicleY??heightAt(g.x,g.z)
   function clear(side){
     const x=g.x+cos(g.a)*side,z=g.z+sin(g.a)*side
     if(!g.surfaces)return walkable(x,z)
     const cache=g.surfaces.roadside?.(g.x,g.z)
     if(cache&&castSolids({},cache,g.x,g.z,y,x-g.x,z-g.z,0,.305,1.62,.39))return false
     const hit=g.surfaces.probe(x,z,y,g.x-x,g.z-z,.65)
     return hit.wall<=y+.47&&hit.above>y+1.6&&hit.floor>=y-1.22&&(!bail||!hit.water)
   }
   let side=-1.86
   if(!clear(side)){
     side=1.86
     if(!clear(side)){
       g.alert='MOVE AWAY FROM THE WALL';g.alertTime=1.4;return
     }
   }
   g.character.yaw=g.a+(g.lookYaw||0);g.character.pitch=.19+(g.lookPitch||0);g.walking=true;g.park.x=g.x;g.park.z=g.z;g.park.a=g.a;g.speed=g.v=g.slide=g.throttle=g.brake=g.turn=0;g.gear=1;g.boosting=false
   resetChassis(g);g.x+=cos(g.a)*side;g.z+=sin(g.a)*side;g.alertTime=0;beginTransfer(g)
   g.character.floorY=g.surfaces?.probe(g.x,g.z,y,0,0,.65).floor??heightAt(g.x,g.z)
   if(bail){
     p.entry=0;g.exit=1
     const across=Math.sign(side)*(1.56+min(4,max(0,Math.sign(side)*lateral)))
     tumble(g,'bail',forward*sin(g.a)+across*cos(g.a),-forward*cos(g.a)+across*sin(g.a))
   }
  }
 }
}
export const walk=locomotion
export function score(g,dt){
 if(g.mode==='Drift'&&g.v>6&&abs(g.slipAngle)>.124&&!g.hit)g.score+=dt*abs(g.slipAngle)*g.v*12
 if(g.mode==='Drag'&&g.score===0){
  if(g.timer||g.v>1)g.timer+=dt
  if(g.dragStart-g.z>=402&&abs(g.x+264)<10.8){g.score=g.timer;g.alert='FINISH   /   '+g.timer.toFixed(3)+' s';g.alertTime=4.2}
 }
}
export {equip,roster}

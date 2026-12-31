import {addresses,makeDirectory,addressId} from './addresses.js'
import {equip,roster} from './sandbox-physics.js'
import {inRiver,riverSample,riverRoads,nearRiverRoad} from './river-plan.js'
import {heightAt} from './terrain.js'
import {career,commit} from './save.js'
const {round,floor,ceil,abs,min,max,hypot,sin,cos}=Math
// The roadside pad sits on the same side as the workshop's walk-in door.
// Lane centres are 3.6 m from the road axis. Leave them open for traffic.
let bays,byLot
export function serviceZones(){
 if(!bays){
   makeDirectory()
   bays=[];byLot=[]
   for(const door of addresses)if(door?.type==='workshop'){
     const bay={x:door.x-4.25,z:door.z,a:0,id:door.id,r:4,name:door.name+' · Drive-in'}
     byLot[door.id]=bay;bays.push(bay)
   }
 }
 return bays
}
export function nearbyBays(x,z,radius,visit){
 if(!bays)serviceZones()
 const x0=max(-50,ceil((x-radius-7.55)/132)),x1=min(49,floor((x+radius-7.55)/132))
 const z0=max(-50,ceil((z-radius-66)/132)),z1=min(49,floor((z+radius-66)/132))
 for(let j=z0;j<=z1;j++)for(let i=x0;i<=x1;i++){
   const a=byLot[addressId(i,j)]
   if(a)visit(a)
 }
}
function busy(g){
 return g.activity?.active||g.place>0||g.mode==='Drag'||g.mode==='Heist'&&g.phase>0||g.coop?.active
}
export function serviceStep(g,dt){
 if(!g.openGarage||g.garage)return
 if(!bays)serviceZones()
 const i=round((g.x-7.55)/132),j=floor(g.z/132)
 const bay=i>=-50&&i<50&&j>=-50&&j<50&&byLot[addressId(i,j)]
 if(!bay||abs(g.x-bay.x)>3.1||abs(g.z-bay.z)>9){
   g.driveIn=g.bayNotice=null;g.bayWait=0
   return
 }
 if(g.driveIn===bay||busy(g)||g.room||g.walking||g.airborne||g.photo||g.radial||
    g.director?.active||abs((g.vehicleY??0)-heightAt(g.x,g.z))>.6){
   g.bayWait=0;return
 }
 if(g.bayNotice!==bay&&g.alertTime<=0){
   g.bayNotice=bay;g.alert='PITLANE   /   STOP IN THE MARKED BAY';g.alertTime=2
 }
 if(abs(g.x-bay.x)>1.64||abs(g.z-bay.z)>3.55||hypot(g.speed,g.slide)>.65||g.throttle>.05){
   g.bayWait=0;return
 }
 g.bayWait=(g.bayWait||0)+dt
 if(g.bayWait<.42)return
 g.driveIn=bay;g.speed=g.slide=g.v=g.yawRate=g.alertTime=0
 g.openGarage(3)
}
function unobstructed(g,p){
 const {x,z,a}=p
 const y=heightAt(x,z),s=sin(a),c=cos(a)
 if(y<-.5||abs((g.character?.floorY??y)-y)>2)return false
 const dx=x-g.x,dz=z-g.z
 if(abs(dx*s-dz*c)<3.12&&abs(dx*c+dz*s)<1.85)return false
 for(const actor of [g.traffic,g.cops,g.crowd])if(actor)for(const obj of actor){
   if(obj.alive===false||obj.active===false)continue
   const u=x-obj.x,v=z-obj.z
   if(abs(u*s-v*c)<5.5&&abs(u*c+v*s)<2.7)return false
 }
 if(g.surfaces)for(const f of [-2.35,0,2.35])for(const r of [-1.03,1.03]){
   const q=g.surfaces.probe(x+f*s+r*c,z-f*c+r*s,y,-2*r*c,-2*r*s,.5,1.55)
   if(abs(q.floor-y)>.5||q.above<y+1.65||q.wall>y+.35)return false
 }
 p.y=y
 return true
}
function deliverySpot(g){
 const {x,z}=g,p={}
 if(inRiver(x,z)){
   const road=nearRiverRoad(x,z)
   if(road.id<0||road.edge>9)return null
   const path=riverRoads()[road.id]
   riverSample(path,road.s,0,p)
   const side=(x-p.x)*cos(p.a)+(z-p.z)*sin(p.a)>0?1:-1
   for(const d of [0,4,-4,8,-8,12,-12]){
      riverSample(path,road.s+d,side*(path.width*.5-1.7),p)
      if(side<0)p.a+=Math.PI
      if(unobstructed(g,p))return p
   }
 }else{
   const X=132*round(x/132),Z=132*round(z/132)
   if(max(abs(x),abs(z))>6600||min(abs(x-X),abs(z-Z))>16)return null
   const north=abs(x-X)<=abs(z-Z)
   const side=(north?x-X:z-Z)>=0?1:-1
   p.a=north?side>0?0:Math.PI:side*Math.PI*.5
   for(const d of [0,4,-4,8,-8,12,-12,16,-16]){
     const along=north?z+d:x+d
     if(abs(along-132*round(along/132))<13||abs(along)>6590)continue
     p.x=north?X+side*7.36:along;p.z=north?along:Z+side*7.36
     if(unobstructed(g,p))return p
   }
 }
 return null
}
// Delivery changes the selected build only after finding a clear location.
// Walkers stay on foot. The same parked car and boarding checks apply.
export function deliverCar(g,id){
 if(!Number.isInteger(id)||!roster[id])return 'Choose a vehicle from your collection'
 if(busy(g))return 'Finish the job or lose your tail first'
 if(g.room||g.wheelTrip||g.airborne||g.director?.active||g.character?.entry>0||
    !g.walking&&(hypot(g.speed,g.slide)>1.5||g.vehicleY<-.5))return 'Stop on dry land to take delivery'
 const p=g.walking?deliverySpot(g):null
 if(g.walking&&!p)return 'Move near a clear stretch of road for delivery'
 equip(g,id)
 if(p){
   Object.assign(g.park,{x:p.x,z:p.z,a:p.a})
   g.vehicleY=g.groundY=p.y;g.roadBank=g.roadPitch=g.verticalV=0
 }
 g.spark=g.hit=g.shake=0
 if(g.career&&g.career===career())commit()
 return g.vehicle.name+' delivered'+(p?' · '+round(hypot(g.x-p.x,g.z-p.z))+' m away':'')
}

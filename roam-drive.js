import {bodyContacts,prepareCrowd} from './street-bodies.js'
import {workzone} from './workzone-contact.js'
import {coastHeading} from './geography.js'
import {cutwayAt} from './cutways.js'
const shortcut={}
import {serviceStep} from './vehicle-service.js'
import {blockType} from './exterior-grid.js'
import {gravel} from './elevation.js'
import {travel,tyreSamples} from './vehicle-contact.js'
import {Surfaces} from './surfaces.js'
import {LIMIT,ROAD} from './districts.js'
import {driveStreet,prepareDriver,alertDriver} from './street-driver.js'
import {closedLane,expressSeed,expressStep} from './traffic-roads.js'
import {TrafficAI} from './traffic-worker.js'
import {createCrowd,resetCrowd,updateCrowd} from './city-traffic.js'
import {inRiver,nearRiverRoad,riverRoads,riverSample} from './river-plan.js'
import {resetRiverTraffic,updateRiverTraffic} from './river-traffic.js'
import {eventCars} from './street-rival.js'
import {createDirector} from './city-director.js'
import {convoyContact} from './player-contact.js'
import {wallImpact,vehicleImpact,moveContact,sweptImpact} from './impacts.js'
import {initPatrol,patrolStep} from './city-pursuit.js'
import {initSandbox,weather,walk,score} from './sandbox.js'
import {dynamics} from './sandbox-physics.js'
// Vesper's street grid uses world-space metres. Vehicles are never projected
// onto a race spline. Intersections are shared by routing, traffic and patrols.
export const pitch=ROAD, extent=LIMIT, span=3*pitch, curb=10.8
export const PI=Math.PI,TAU=PI*2,abs=Math.abs,sin=Math.sin,cos=Math.cos
export const clamp=(x,a,b)=>Math.max(a,Math.min(b,x))
export const mod=(x,n)=>((x%n)+n)%n
export const center=x=>Math.round(x/pitch)*pitch
export const offset=x=>x-center(x)
const magnitude=Math.sqrt
const east=[0,1,0,-1],south=[-1,0,1,0]
const limit=extent
export const streetNames=['Seabright','Mirage','Garnet','Broadway','Ocean','Sunset','Ember']
export const avenueNames=['North Quay','Marlin Drive','Palm Avenue','Neon Row','Canal Street','Portside','South Quay']
export const contracts=[
 {name:'Diamond run',site:'Pearl Exchange',target:'Marina lockup',x:0,z:-36,tx:2*pitch,tz:-2*pitch,cash:4200},
 {name:'Black box',site:'Hotel Electra',target:'Pier 17',x:pitch,z:-2*pitch,tx:-span,tz:pitch,cash:6200},
 {name:'Deep blue',site:'Customs vault',target:'Grand Hotel',x:-2*pitch,z:2*pitch,tx:2*pitch,tz:-pitch,cash:8000},
 {name:'After hours',site:'Tide Bank',target:'Neon Row',x:span,z:-pitch,tx:-2*pitch,tz:0,cash:9400},
 {name:'Last train',site:'North Quay',target:'South Quay',x:-pitch,z:-span,tx:pitch,tz:span,cash:12800}
]
function spawn(x,z,a,police,id){
 return {x,z,a,v:0,brake:0,police,id,alive:!police,dir:0,nx:0,nz:0,timer:0,react:0,inView:false,steering:0,boosting:false,tag:0,pass:0,lag:0,turnIntent:0,indicator:0,hold:0,yielding:false,role:police?"Patrol":"Traffic"}
}
function setLane(c,x,z,dir,t){
 c.dir=dir;c.nx=x;c.nz=z;c.alive=true;c.timer=0
 c.a=dir*PI*.5
 c.x=x-east[dir]*t-south[dir]*3.6
 c.z=z-south[dir]*t+east[dir]*3.6
}
function plan(c){
 let best=-10000,dir=c.dir
 for(let j=0;j<4;j++){
   if(closedLane(c.nx,c.nz,j))continue
   if(j===(c.dir+2)%4||abs(c.nx+east[j]*pitch)>extent||abs(c.nz+south[j]*pitch)>extent)continue
   // At the outermost corner there is no shoulder or bypass. Divert
   // through-traffic one block early, keeping the end roads usable.
   if(abs(c.nx+east[j]*pitch)===extent&&abs(c.nz+south[j]*pitch)===extent)continue
   const score=(j===c.dir?.25:0)+sin(c.id*713+c.nx*.37+c.nz*.69+j*3.14*.48)
   if(score>best){dir=j;best=score}
 }
 c.turnIntent=dir===c.dir?0:(dir-c.dir+4)%4===1?1:-1
}
// Cars are assigned to actual 132 m street segments, always on the
// approach side of their next junction. Recycle only beyond the renderer’s
// 172 m cut-off. The ring follows the player without a 10,000-block scan.
function seedCar(g,c,initial){
 c.slide=c.yawRate=0
 const i=c.id,seed=i*73+(initial?0:g.frame),n=initial?i:g.count
 let quality=-Infinity,dir=0,x=0,z=0,t=32
 for(let k=0;k<20;k++){
   const a=(initial?g.a:0)+seed*2.39996+k*1.748
   const r=initial?(i<5?38+i*15:78+(seed*11)%147):186+seed%49
   let px=g.x+sin(a)*r,pz=g.z-cos(a)*r
   if(abs(px)>extent)px=Math.sign(px)*(extent*2-abs(px))
   if(abs(pz)>extent)pz=Math.sign(pz)*(extent*2-abs(pz))
   let d=(seed+k)&3
   if(initial&&i<3)d=abs(offset(g.x))<abs(offset(g.z))?(2*i+2)%4:(2*i+1)%4
   const dx=east[d],dz=south[d]
   let nx=dx?dx*pitch*Math.ceil(dx*px/pitch):center(px)
   let nz=dz?dz*pitch*Math.ceil(dz*pz/pitch):center(pz)
   if(abs(nx-dx*pitch)>extent)nx+=dx*pitch
   if(abs(nz-dz*pitch)>extent)nz+=dz*pitch
   // At perimeter roads, use the lane on the map side of the guardrail.
   if(!dx&&abs(nx-dz*3.6)>extent)nx-=Math.sign(nx)*pitch
   if(!dz&&abs(nz+dx*3.6)>extent)nz-=Math.sign(nz)*pitch
   if(abs(nx)===extent&&abs(nz)===extent){
     if(dx)nz-=Math.sign(nz)*pitch
     else nx-=Math.sign(nx)*pitch
   }
   if(closedLane(nx-dx*pitch,nz-dz*pitch,d))continue
   const l=clamp((nx-px)*dx+(nz-pz)*dz,19,pitch-18)
   const sx=nx-dx*l-dz*3.6,sz=nz-dz*l+dx*3.6
   let nearby=(sx-g.x)**2+(sz-g.z)**2
   let clear=nearby>(initial?26:175)**2
   for(let j=0;j<n;j++){
     if(j===i)continue
     const other=g.traffic[j]
     const ds=(sx-other.x)**2+(sz-other.z)**2
     if(ds<100){clear=false;nearby=Math.min(nearby,ds)}
   }
   if(clear||nearby>quality){dir=d;x=nx;z=nz;t=l;quality=nearby}
   if(clear)break
 }
 setLane(c,x,z,dir,t)
 c.hold=c.lag=c.pass=c.react=c.indicator=c.brake=0
 c.yielding=false;c.inView=false
 plan(c);prepareDriver(c,g)
 expressSeed(g,c,initial,n)
}
function choose(g,c){
 if(!c.police){
   const cached=g.trafficAI.valid(c)&&g.trafficAI.current[887+c.id]===c.turnIntent
   c.dir=mod(c.dir+c.turnIntent,4);c.nx+=east[c.dir]*pitch;c.nz+=south[c.dir]*pitch
   if(cached&&!closedLane(c.nx,c.nz,mod(c.dir+g.trafficAI.current[8+c.id*12+11],4)))c.turnIntent=g.trafficAI.current[8+c.id*12+11]
   else plan(c)
   return
 }
 const prev=c.dir
 let best=-1000,dir=0
 const lead=c.role==='Interceptor'?1.4:c.role==='Flank'?2.8:.2
 const targetX=g.patrol.state==='Visual'?g.x+sin(g.a)*g.speed*lead:g.patrol.seenX
 const targetZ=g.patrol.state==='Visual'?g.z-cos(g.a)*g.speed*lead:g.patrol.seenZ
 for(let j=0;j<4;j++){
  const dx=east[j],dz=south[j]
  if(abs(c.nx+dx*pitch)>extent||abs(c.nz+dz*pitch)>extent)continue
    const along=dx*(targetX-c.nx)+dz*(targetZ-c.nz)
    const side=abs(dx*(targetZ-c.nz)-dz*(targetX-c.nx))
    let cost=Math.min(along,pitch)-.6*side+(j===prev?6:0)
    if(j===(prev+2)%4)cost-=17
    // The second and fourth units can flank via the next cross street.
    if(c.id%2&&along>0&&side>70)cost+=48*sin(g.time*.39+1.67*c.id+j)
  if(cost>best){dir=j;best=cost}
 }
 c.dir=dir;c.nx+=pitch*east[dir];c.nz+=pitch*south[dir]
}
function newPatrol(g,c,k){
 c.slide=c.yawRate=c.accel=c.dive=c.tilt=c.steering=c.odometer=0
 c.reach=null
 if(inRiver(g.x,g.z)){
   // Alternate between catching up from behind and approaching in the
   // opposite lane. A road end may only have space in one direction.
   const nearest=nearRiverRoad(g.x,g.z)
   if(nearest.id<0){c.alive=false;return}
   const road=riverRoads()[nearest.id],p=riverSample(road,nearest.s)
   let d=(cos(p.a-g.a)>0?1:-1)*(k%2?-1:1)
   let s=nearest.s-d*(54+32*k)
   if(s<7||s>road.length-7){d=-d;s=2*nearest.s-s}
   for(let i=0;i<10;i++){
     riverSample(road,s,3.35*d,p)
     if(!g.traffic.some(v=>v.alive&&(v.x-p.x)**2+(v.z-p.z)**2<8**2)&&
        !g.cops.some(v=>v.alive&&v!==c&&(v.x-p.x)**2+(v.z-p.z)**2<13**2))break
     s=clamp(s-d*10,7,road.length-7)
   }
   c.x=p.x;c.z=p.z;c.a=p.a+(d<0?PI:0);c.v=22;c.alive=true;c.timer=0
   c.reach={road,s,d,p}
   return
 }
 if(k===0){
   // Pick up the tail on the driver's own street, rather than a distant
   // intersection. Other units will intercept using the next cross street.
   const ns=abs(offset(g.x))<abs(offset(g.z))
   const dir=ns?(cos(g.a)>0?0:2):(sin(g.a)>0?1:3)
   const dx=east[dir],dz=south[dir]
   const lag=clamp(54+g.v*.24-4*g.grade,34,68)
   const nx=(dx?g.x:center(g.x))-dx*lag,nz=(dz?g.z:center(g.z))-dz*lag
   if(abs(nx-dz*3.6)<=extent&&abs(nz+dx*3.6)<=extent){
     const x=dx?dx*pitch*Math.ceil(dx*nx/pitch):nx
     const z=dz?dz*pitch*Math.ceil(dz*nz/pitch):nz
     setLane(c,x,z,dir,(x-nx)*dx+(z-nz)*dz);c.v=24+g.grade*3
     return
   }
 }
 const cur=center(g.x),row=center(g.z)
 let best=-Infinity,x=0,z=0
 // Approach from different roads, preferably from behind the driver.
 for(let i=0;i<8;i++){
   const range=i<4?pitch:pitch*2
   let px=cur+east[i%4]*range,pz=row+south[i%4]*range
   if(abs(px)>extent||abs(pz)>extent)continue
   let dx=px-g.x,dz=pz-g.z,dist=magnitude(dx*dx+dz*dz)
   let score=-(dx*sin(g.a)-dz*cos(g.a))-.6*dist
   if(k===0)score-=110*abs(east[i]*cos(g.a)+south[i]*sin(g.a))
   if(dist<68)score-=280
   if(i>=4)score-=150
   for(let j=0;j<k;j++)if(abs(g.cops[j].x-px)+abs(g.cops[j].z-pz)<40)score-=340
   if(score>best){best=score;x=px;z=pz}
 }
 c.x=x;c.z=z;c.nx=x;c.nz=z;c.alive=true;c.timer=0;c.v=23;c.dir=0
 choose(g,c);c.a=c.dir*PI*.5
}
function routeVehicle(c,g,dt){
 const cop=c.police
 const reach=cop&&c.reach
 const dx=g.x-c.x,dz=g.z-c.z,d2=dx*dx+dz*dz
 if(!cop){
  if(c.express){expressStep(g,c,dt,d2);streetContact(g,c,d2,false);return}
  driveStreet(c,g,dt,d2,choose)
 }else{
 const ox=offset(c.x),oz=offset(c.z)
 // While a patrol has a clear run down the same street, aim for the player.
 const axialX=abs(oz)<11.1&&abs(g.z-center(c.z))<11.1
 const axialZ=abs(ox)<11.1&&abs(g.x-center(c.x))<11.1
 const sight=reach?!g.aboveStreet&&d2<90**2:axialX||axialZ||d2<12*12
 const pursue=sight&&d2<170*170
 if(c.inView&&!pursue)c.react=.86-.1*g.grade
 c.inView=pursue;c.react=Math.max(0,c.react-dt)
 let tx,tz
 if(reach){
   // Project along this road, not whichever segment is nearest at a
   // junction. Use the normal steering, braking and collision model.
   const {road,p,d}=reach
   riverSample(road,reach.s,0,p)
   reach.s=clamp(reach.s+(c.x-p.x)*sin(p.a)-(c.z-p.z)*cos(p.a),0,road.length)
   const ahead=clamp(c.v*.43,6,18)
   riverSample(road,reach.s+d*ahead,3.35*d,p)
   tx=c.nx=p.x;tz=c.nz=p.z
   if(pursue&&d2<22**2){tx=g.x;tz=g.z}
 }else if(pursue){
   // Lead the moving target, including a sideways slide. Keep the
   // prediction short so a patrol can still react to a sudden reversal.
   const lead=clamp(Math.sqrt(d2)*.009,.06,.47)
   tx=g.x+(g.walking?g.character.vx:sin(g.a)*g.speed+cos(g.a)*g.slide)*lead
   tz=g.z+(g.walking?g.character.vz:-cos(g.a)*g.speed+sin(g.a)*g.slide)*lead
   c.nx=center(c.x);c.nz=center(c.z)
   if(axialX&&(!axialZ||abs(dx)>abs(dz)))c.dir=dx>0?1:3
   else c.dir=dz>0?2:0
   if((c.nx-c.x)*east[c.dir]+(c.nz-c.z)*south[c.dir]<3){
    c.nx=clamp(c.nx+pitch*east[c.dir],-extent,extent);c.nz=clamp(c.nz+pitch*south[c.dir],-extent,extent)
   }
 }else{
   if((c.nx-c.x)**2+(c.nz-c.z)**2<6.4*6.4)choose(g,c)
   const lane=1.65
   // Merge into the selected lane within a few metres of the turn.
   const ahead=clamp((c.nx-c.x)*east[c.dir]+(c.nz-c.z)*south[c.dir]-18,0,pitch)
   tx=c.nx-east[c.dir]*ahead-south[c.dir]*lane
   tz=c.nz-south[c.dir]*ahead+east[c.dir]*lane
 }
 const heading=Math.atan2(tx-c.x,c.z-tz)
 const error=mod(heading-c.a+PI,TAU)-PI
 const speed=(c.role==='Interceptor'?35:28)+g.grade*3.6+g.place*1.55+(d2<2500?2:4)
 let desired=speed
 if(reach){
   const ahead=reach.d>0?reach.road.length-reach.s:reach.s
   desired=Math.min(desired,Math.sqrt(12*Math.max(0,ahead-3)),Math.sqrt(74/Math.max(.03,abs(error))))
 }
 if(!pursue){
   const range=magnitude((c.nx-c.x)**2+(c.nz-c.z)**2)
   desired=Math.min(desired,13+.72*range)
 }
 if(c.react>0)desired=Math.min(desired,11+g.grade*1.8)
 if(abs(error)>.59)desired=Math.min(desired,12)
 if(pursue&&d2<38)desired=Math.min(desired,Math.max(3,g.v*.8))
 // Patrols may run lights during pursuit. They still brake for a
 // person in their path, leave a gap to other cruisers, and load the
 // suspension before entering a turn.
 const f=sin(c.a),h=cos(c.a)
 if(g.walking&&d2<40**2&&abs(dx*h+dz*f)<2.7&&dx*f-dz*h>0&&!g.aboveStreet)
   desired=Math.min(desired,Math.max(0,(dx*f-dz*h-4.8)*1.03))
 for(let j=0;j<g.walkers;j++){
   const p=g.crowd[j]
   if(!p.cross)continue
   const x=p.x-c.x,z=p.z-c.z,along=x*f-z*h
   if(along>0&&along<45&&abs(x*h+z*f)<3.4)desired=Math.min(desired,Math.max(0,(along-4.7)*.86))
 }
 for(let j=0;j<g.cops.length;j++){
   const b=g.cops[j]
   if(c===b||!b.alive)continue
   const x=b.x-c.x,z=b.z-c.z,gap=x*f-z*h
   if(gap>0&&gap<27&&abs(x*h+z*f)<2.6)desired=Math.min(desired,Math.max(0,b.v+(gap-7)*.78))
 }
 const prev=c.v,wet=g.wetness??g.rain
 const target=clamp((desired-prev)*2.4,-11.2+1.7*wet,7.6-wet)
 c.accel=(c.accel||0)+clamp(target-(c.accel||0),-dt*39,dt*23)
 c.v+=dt*c.accel
 if(prev>0&&c.v<0||prev<0&&c.v>0)c.v=c.accel=0
 c.brake=+(c.accel<-.65||desired<.3)
 const maxYaw=Math.min(1.64,(12-2*wet)/Math.max(3,abs(c.v)))
 const yaw=clamp(error*4.75,-maxYaw,maxYaw)
 c.steering=Math.atan2(yaw*2.84,Math.max(3,c.v))
 const headingMove=c.a+dt*.5*yaw,dist=dt*.5*(prev+c.v)
 c.a+=dt*yaw;c.odometer=(c.odometer||0)+dist
 c.tilt=(c.tilt||0)+(.0042*yaw*c.v-(c.tilt||0))*Math.min(1,dt*6)
 c.dive=(c.dive||0)+(.0031*c.accel-(c.dive||0))*Math.min(1,dt*8)
 c.x+=sin(headingMove)*dist;c.z-=cos(headingMove)*dist
 if(!reach){c.x=clamp(c.x,-limit,limit);c.z=clamp(c.z,-limit,limit)}
 for(let j=0;j<g.count;j++){
   const o=g.traffic[j]
   if(abs(o.x-c.x)<5.2&&abs(o.z-c.z)<5.2&&!(o.roadY>1.65))vehicleImpact(c,o,g)
 }
 if((sight&&d2<(69+g.grade*5)**2)||d2<23**2)g.spotted=true
 g.closest=Math.min(g.closest,magnitude(d2))
 }
 moveContact(c,dt)
 if(reach){streetContact(g,c,d2,true);return}
 if(!cop){c.x=clamp(c.x,-limit,limit);c.z=clamp(c.z,-limit,limit)}
 const ox=offset(c.x),oz=offset(c.z)
 if(abs(ox)>curb&&abs(oz)>curb){
   if(abs(ox)<abs(oz))c.x=center(c.x)+Math.sign(ox)*curb
   else c.z=center(c.z)+Math.sign(oz)*curb
 }
 streetContact(g,c,d2,cop)
}
function streetContact(g,c,d2,cop){
 if(d2<(g.walking?36:(6+(g.sweepTick||0)*(g.v+abs(c.v)))**2)&&abs((g.walking?g.character?.floorY??0:g.vehicleY||0)-(c.roadY??heightAt(c.x,c.z)))<1.65){
   if(!g.walking){
     if(sweptImpact(g,c,g.sweepTick,g.sweepX,g.sweepZ,c.oldX,c.oldZ)>0)g.sweepTick=0
     if(!g.hit&&!cop&&!c.fixed&&!c.rival&&!g.airborne&&g.v>11&&(!g.nearMiss||g.time-g.nearMiss.time>.72)){
       const x=c.x-g.x,z=c.z-g.z,f=sin(g.a),h=cos(g.a)
       const side=abs(x*h+z*f),gap=side-(c.bike?1.18:1.74)
       const closing=abs(g.speed-c.v*cos(c.a-g.a))
       if(abs(x*f-z*h)<1.5&&gap>.12&&gap<1.9&&closing>11){
         g.nearMiss={time:g.time,x:c.x,z:c.z,speed:closing,clearance:gap}
         if(!g.shared?.following){c.caution=Math.max(c.caution,.68);alertDriver(c,g,d2)}
       }
     }
   }

 }
}
function incident(g,text,duration){
 g.alert=text;g.alertTime=duration
}
function prep(g){
 const job=contracts[g.job%contracts.length]
 g.contract=job;g.lap=1+g.job%contracts.length
 g.goalX=job.x;g.goalZ=job.z;g.phase=0;g.place=0;g.siren=0
 g.capture=0;g.calm=0;g.elapsed=0;g.loot=job.cash
 for(let c of g.cops)c.alive=false
}
function mission(g,dt){
 let dx=g.goalX-g.x,dz=g.goalZ-g.z
 g.remain=magnitude(dx*dx+dz*dz)
 if(g.meet?.active||g.coop?.active){
   if(g.remain<13&&g.alertTime<=0)incident(g,'LEAVE THE CONVOY TO START',2.3)
   patrolStep(g,dt,newPatrol,routeVehicle,prep)
   return
 }
 if(!g.walking&&g.phase===0&&g.remain<13){
  g.phase=1;g.elapsed=0;g.goalX=g.contract.tx;g.goalZ=g.contract.tz
  g.notify('go')
  incident(g,'VAULT HIT   /   LOSE THE COPS',2.4)
 }
 if(g.phase===1)g.elapsed+=dt
 patrolStep(g,dt,newPatrol,routeVehicle,prep)
 if(!g.walking&&g.phase===2&&g.remain<14){
   const amount=Math.round(g.loot*(1+g.grade*.2));g.job++;prep(g)
   g.activity.heist(amount);g.notify('payday',amount)
   incident(g,'DELIVERED   +$'+amount.toLocaleString('en-US'),3.1)
 }
 g.remain=Math.hypot(g.goalX-g.x,g.goalZ-g.z)
}
import {terrainAt,heightAt} from './terrain.js'
import {courtyard} from './courtyards.js'
function contact(g,dt,x,z){
 if(!g.walking&&travel(g,dt,x,z)){g.sweepTick=0;wallImpact(g,g.bumperHit)}
}
function streetZone(g){
 return inRiver(g.x,g.z)?1:Math.max(abs(g.x),abs(g.z))>extent+275?-1:0
}
export function createDrive(level,settings){
 const g=spawn(3.6,87,0,false,0)
 Object.assign(g,{roam:true,p:1,city:false,grid:[],finished:false,time:0,s:0,throttle:0,boost:1,boosting:false,
  stable:settings.stable,shake:0,hit:0,spark:0,sparkSide:0,rpm:.08,gear:0,turn:0,steering:0,speed:0,scrub:0,slide:0,slip:0,
  job:0,alertTime:0,alert:'',cops:[],traffic:[],grade:Math.max(0,['novice','racer','pro','elite','legend'].indexOf(level)),
  difficulty:level,remain:123,notify:null,blocked:false})
 for(let i=0;i<5;i++)g.cops.push(spawn(0,0,0,true,i))
 initSandbox(g)
 g.surfaces=new Surfaces()
 for(let i=0;i<60;i++){
   const c=spawn(0,0,0,false,i)
   g.traffic.push(c)
 }
 g.escapeAfter=3.9+g.grade*.33
 prep(g)
 initPatrol(g);createCrowd(g);createDirector(g,prep)
 const ai=g.trafficAI=new TrafficAI()
 const teardown=g.activity.dispose
 g.activity.dispose=()=>{ai.dispose();teardown()}
 g.cpuPressure=0
 const carCap=new Uint8Array([60,48,32,18])
 const riverProbe={},tangent={}
 let streetX=g.x,streetZ=g.z,zone=0,following=false
 function resetStreet(){
   streetX=g.x;streetZ=g.z
   ai.seeded=false
   if(zone===1)resetRiverTraffic(g)
   zone=streetZone(g);following=!!g.shared?.following
   g.incident=g.jumpWitness=g.nearMiss=null;g.hornAfter=g.draft=0
   if(following)return
   if(zone===1){updateRiverTraffic(g,0);return}
   if(zone<0){
     g.count=g.walkers=0
     for(const c of g.traffic)c.alive=false
     for(const p of g.crowd)p.active=false
     return
   }
   resetCrowd(g)
   g.count=g.mode==='Drag'?0:Math.min(carCap[clamp(g.cpuPressure|0,0,3)],Math.round((g.shared?.density??g.density)*.6))
   for(let i=0;i<g.traffic.length;i++){
     const c=g.traffic[i]
     seedCar(g,c,true);c.alive=i<g.count
   }
 }
 g.resetStreet=resetStreet
 resetStreet()

 function step(dt,keys,event){
  g.notify=event
  weather(g,dt)
  if(g.garage)return
  g.frame++
  g.time+=dt;g.stable=settings.stable
  g.hit=Math.max(0,g.hit-dt);g.shake=Math.max(0,g.shake-dt*2.85)
  g.spark=Math.max(0,g.spark-dt);g.alertTime=Math.max(0,g.alertTime-dt)
  const vertical=keys.has('KeyW')||keys.has('KeyS')?0:keys.touchY||0
  const gas=keys.has('KeyW')||keys.has('ArrowUp')?1:Math.max(0,keys.throttle||0,vertical)
  const back=keys.has('KeyS')||keys.has('ArrowDown')?1:Math.max(0,keys.brake||0,-vertical)
  const drift=keys.has('Space')
  const jet=(keys.has('KeyX')||keys.has('ShiftLeft')||keys.has('ShiftRight'))&&(g.walking||g.mods?.boostEnabled!==false&&!g.airborne&&g.boost>.004&&!back&&g.speed>=0&&!drift)
  const turnOnFoot=g.walking&&!g.flat&&!settings.arrowStrafe&&!g.character.cover&&!g.character.gripWall
  const steer=(keys.has('KeyD')||!turnOnFoot&&keys.has('ArrowRight')?1:0)-(keys.has('KeyA')||!turnOnFoot&&keys.has('ArrowLeft')?1:0)||keys.touchX||keys.steer||(!g.walking&&settings.mouseSteering&&keys.mouse?.axis)||0
  if(turnOnFoot&&!g.character.entry&&!g.character.ragdoll?.active){
    const turn=Number(keys.has('ArrowRight'))-Number(keys.has('ArrowLeft'))
    if(turn){
      const p=g.character
      p.yaw=mod((p.yaw??g.a)+turn*dt*(settings.turnRate||1)*(g.v>5?1.94:2.42)+PI,TAU)-PI
      if(!gas&&!back&&!steer&&!p.height&&!p.vault)g.a=p.yaw
    }
  }
  g.exit+=clamp((g.walking?1:0)-g.exit,-dt*3.2,dt*3.2)
  const lastX=g.x,lastZ=g.z
  prepareCrowd(g)
  g.sweepX=g.x;g.sweepZ=g.z;g.sweepTick=dt
  for(let i=0;i<g.count;i++){const c=g.traffic[i];c.oldX=c.x;c.oldZ=c.z}
  for(const c of g.cops){c.oldX=c.x;c.oldZ=c.z}
  if(g.walking){
   const pad=g.movePad
   if(pad&&(pad.x||pad.y))walk(g,dt,Math.max(0,pad.y),Math.max(0,-pad.y),pad.x,jet||pad.run)
   else walk(g,dt,gas,back,steer,jet)
  }
  else{
  const v=g.speed
  const refill=!g.shared&&!g.meet?.active&&inRiver(g.x,g.z)?1+.05*(g.activity.stations||0):1
  g.boosting=jet;g.boost=clamp(g.boost+dt*(jet?-.29:(drift?.135:.076)*refill),0,1)
  g.throttle=gas||+jet;g.brake=drift?1:back
  const remote=Math.max(abs(g.x),abs(g.z))>extent
  const edge=remote?0:Math.min(abs(offset(g.x)),abs(offset(g.z)))
  const lane=edge>9.5&&courtyard(g.x,g.z)>0
  g.contactDt=dt;tyreSamples(g)
  const ground=remote?-1:terrainAt(g.x,g.z)
  // Include the short apron from the last grid intersection to each
  // connecting road. Below a raised bridge the vehicle is still on shore.
  const road=g.x>extent&&nearRiverRoad(Math.max(6611.5,g.x),g.z,riverProbe)
  g.riverEdge=road&&!(g.vehicleY<road.y-.82)?road.edge:Infinity
  const paved=g.riverEdge<.4
  g.groundType=remote?(paved?'':'Shore'):ground>=0?ground<3?'Red rock':'Sand':gravel(g.x,g.z)?'Gravel':lane?'Courtyard':''
  if(!remote&&ground<0&&edge>11.4&&!lane){
    const land=blockType(Math.floor(g.x/pitch),Math.floor(g.z/pitch))
    if(land==='canyon')g.groundType='Dirt'
    else if(land==='hills'||land==='garden'||land==='park')g.groundType='Grass'
    else if(land==='beach'||land==='strand')g.groundType='Sand'
  }
  const link=!remote&&cutwayAt(g.x,g.z,shortcut)
  if(link)g.groundType=''
  g.airPitch=back-gas;g.airRoll=-steer
  let demand=steer
  // Progressive road steering preserves full lock for evasive manoeuvres.
  // Reduce small thumb movements with speed, leaving countersteer untouched.
  if(keys.touchX&&!drift&&steer*g.yawRate>=0&&!g.airborne){
    demand*=1-.28*clamp((abs(v)-12)/36,0,1)*(1-abs(steer))
  }
  // Lane assist can only request steer. It cannot pivot the car directly
  // or regain traction if the tires are airborne or already sliding.
  if(!steer&&!drift&&!g.airborne&&(edge<9.5||link)&&!g.groundType&&settings.assist!=='off'&&v>1&&abs(g.slipAngle)<.13){
    let error=Math.round(g.a/(PI*.5))*PI*.5-g.a
    if(link){
      error=link.a-g.a
      error-=Math.round(error/PI)*PI
    }else if(paved){
      const path=riverRoads()[road.id]
      const a=riverSample(path,road.s,0,tangent).a
      const lead=clamp(v*.31,3,14)*(cos(g.a-a)>0?1:-1)
      const yaw=riverSample(path,road.s+lead,0,tangent).a-g.a
      error=yaw-Math.round(yaw/PI)*PI
    }
    const full=settings.assist==='full'
    if(abs(error)<(full?.42:.27))demand=clamp((error-.21*g.yawRate)*(full?1.8:1.18),-.36,.36)
  }
  const counter=g.turn*demand<0
  g.turn+=(demand-g.turn)*(1-Math.exp(-dt*(counter?16:demand?10*(settings.turnRate||1):13)))
  g.steering=g.turn
  const wheel=dynamics(g,dt,gas,back,drift,jet,lane||link?0:edge)
  g.a=mod(g.a+wheel*dt+PI,TAU)-PI
  g.x+=dt*(sin(g.a)*g.speed+cos(g.a)*g.slide)
  g.z+=dt*(-cos(g.a)*g.speed+sin(g.a)*g.slide)
  g.s+=abs(g.speed)*dt;g.v=abs(g.speed)
  }
  const wasFlying=g.airborne
  contact(g,dt,lastX,lastZ)
  if(g.shared&&!g.walking){
    const x=g.x,z=g.z
    convoyContact(g,performance.now())
    if(g.x!==x||g.z!==z)contact(g,0,x,z)
  }
  workzone(g,dt)
  // Resolve swept contacts before transporting to the final road frame.
  if(!g.walking&&g.mode==='Cruise'&&settings.assist==='off'&&!g.airborne&&abs(g.speed)>.5&&!(g.hit>0)){
    const angle=coastHeading(lastX,lastZ,g.x,g.z,g.a)-g.a
    // Tyre loads settle over several frames rather than instantaneously
    // applying the entire frame change to the front of the chassis.
    const target=Math.atan2(sin(angle),cos(angle))/dt
    g.curveRate+=(target-g.curveRate)*(1-Math.exp(-dt*9))
    g.a=mod(g.a+g.curveRate*dt+PI,TAU)-PI
  }else g.curveRate=0
  if(!wasFlying&&g.airborne&&!g.walking&&g.v>7)g.jumpWitness={time:g.time,x:g.x,z:g.z}
  const beforeX=g.x,beforeZ=g.z
  const replica=!!g.shared?.following,nextZone=streetZone(g)
  // A snapshot owns the actor slots while following. Drop cached route
  // distances at a change of authority, without reseeding a guest's cars.
  const handoff=replica!==following&&(zone!==0||!replica&&g.count&&g.traffic[0].x>extent+10)
  const relocated=!replica&&(g.x-streetX)**2+(g.z-streetZ)**2>80**2
  if(zone!==nextZone||handoff||relocated)resetStreet()
  following=replica
  streetX=g.x;streetZ=g.z
  if(zone<0&&!replica)return
  const cpuStart=performance.now()
  const pressure=clamp(g.cpuPressure|0,0,3)
  if(!replica&&!zone){
    g.count=g.mode==='Drag'?0:Math.min(carCap[pressure],Math.round((g.shared?.density??g.density)*.6))
    for(let i=0;i<g.count;i++){
      const c=g.traffic[i]
      if((c.x-g.x)**2+(c.z-g.z)**2>292**2)seedCar(g,c,false)
    }
  }
  const groundY=heightAt(g.x,g.z)
  g.aboveStreet=abs((g.walking?g.character.floorY??groundY:g.vehicleY??groundY)-groundY)>2.2
  g.parkAbove=g.walking&&abs((g.vehicleY??heightAt(g.park.x,g.park.z))-heightAt(g.park.x,g.park.z))>2.2
  if(!replica){
    if(zone===1)updateRiverTraffic(g,dt)
    else {updateCrowd(g,dt);ai.tick(g,pressure)}
  }
  g.draft=0
  const fx=sin(g.a),fz=cos(g.a)
  for(let i=0;i<g.traffic.length;i++){
    const c=g.traffic[i]
    c.alive=i<g.count
    if(!c.alive){c.lag=0;continue}
    const dx=c.x-g.x,dz=c.z-g.z,ds=dx*dx+dz*dz
    if(replica||zone===1)streetContact(g,c,ds,false)
    else routeVehicle(c,g,dt)
    // Broad rejection precedes the oriented collision test. Each unordered
    // pair advances once, even when a driver's decision rate is reduced.
    if(!replica)for(let j=0;j<i;j++){
      const o=g.traffic[j]
      if(abs(o.x-c.x)<5.2&&abs(o.z-c.z)<5.2&&abs((o.roadY||0)-(c.roadY||0))<1.65)vehicleImpact(c,o,g)
    }
    const ahead=fx*dx-fz*dz
    if(ahead>2&&ahead<35&&abs(dx*fz+dz*fx)<2.45&&cos(g.a-c.a)>.7&&
        (c.express?abs(g.vehicleY-c.roadY)<2.2:!g.aboveStreet))g.draft=Math.max(g.draft,1-ahead/35)
  }
  if(!g.coop?.active)g.activity.step(dt)
  const activity=g.activity
  if(activity.active){
    const opponent=activity.rival
    if(opponent.visible)streetContact(g,opponent,(opponent.x-g.x)**2+(opponent.z-g.z)**2,false)
    for(const v of eventCars(activity))streetContact(g,v,(v.x-g.x)**2+(v.z-g.z)**2,false)
  }
  if(g.mode==='Heist')mission(g,dt)
  else {score(g,dt);patrolStep(g,dt,newPatrol,routeVehicle,prep)}
  bodyContacts(g,dt)
  ai.cpuMs+=(performance.now()-cpuStart-ai.cpuMs)*.12
  if(beforeX!==g.x||beforeZ!==g.z)contact(g,0,beforeX,beforeZ)
  serviceStep(g,dt)
 }
 return {g,step}
}

import test from 'node:test'
import assert from 'node:assert/strict'
import {createDrive} from './roam-drive.js'
import {missionMode,relocate} from './sandbox.js'
import {packStreet,streetPlayback} from './street-snapshot.js'
import {prepareDriver,trafficSpeed} from './street-driver.js'
import {closedLane} from './traffic-roads.js'
import {createCrowd,updateCrowd} from './city-traffic.js'
import {streetPlan} from './street-scene.js'
import {routeHeight} from './infrastructure.js'

function session(t){
 const {g,step}=createDrive('pro',{assist:'off'})
 t.after(()=>g.activity.dispose())
 missionMode(g,'Cruise')
 g.density=100;g.qualityLevel=2;g.clock='Day';g.wetness=g.rain=0
 const keys=new Set(),sounds=[]
 function tick(n=1){for(let i=0;i<n;i++)step(1/60,keys,a=>sounds.push(a))}
 return {g,tick,sounds}
}
test('Four elevated lanes, graded approaches, interchange turns and deck identity survive playback',t=>{
 const {g,tick}=session(t),guest=session(t).g
 const playback=streetPlayback(guest),slots=g.traffic.slice()
 relocate(g,1581,-4173,Math.PI,true)
 const lanes=new Set()
 let grade=false,onRamp=false,turn=false,fast=false
 for(let i=0;i<850;i++){
   tick()
   for(const c of g.traffic){
     if(!c.express)continue
     assert.equal(c,slots[c.id]);assert.ok(Number.isFinite(c.roadY+c.roadGrade+c.a+c.v))
     assert.ok(Math.abs((routeHeight(c.x,c.z,Infinity)??0)-c.roadY)<.04)
     if(c.roadY===8)lanes.add(Math.round(c.z+4092))
     if(Math.abs(c.roadGrade)>.06)grade=true
     if(c.z< -4110&&c.roadY>.25)onRamp=true
     if(Math.abs(c.steering)>.15)turn=true
     if(c.v>21)fast=true
   }
   if(i===24){
     const packet=packStreet(g)
     assert.equal(packet.cars.length,360)
     assert.ok(playback.receive(packet,1700000000000,20,0))
     for(const c of g.traffic){
       const other=guest.traffic[c.id]
       assert.equal(other.express,c.express)
       if(c.express)assert.ok(Math.abs(c.roadY-other.roadY)<.05)
     }
   }
 }
 for(const lane of [2,-2,6,-6])assert.ok(lanes.has(lane))
 assert.ok(grade&&onRamp&&turn&&fast)
})
test('Gantry Works closure diverts northbound cars and preserves the open lane',t=>{
 assert.ok(closedLane(1452,-4224,0)&&!closedLane(1452,-4356,2))
 const {g,tick}=session(t)
 relocate(g,1445,-4216,0,true)
 let west=0
 for(let i=0;i<1350;i++){
   tick()
   for(const c of g.traffic){
     if(c.z< -4250&&c.z> -4334&&Math.abs(c.x-1452)<8.8){
       assert.ok(c.x<1452,'Entered closed lane at '+c.x+', '+c.z);west++
     }
   }
 }
 assert.ok(west>0)
})
test('A passing event uses closing speed, separation and cooldown rather than damage',t=>{
 const {g,tick,sounds}=session(t)
 g.density=2;g.speed=g.v=29
 const c=g.traffic[0]
 Object.assign(c,{x:g.x+2.52,z:g.z-.4,dir:0,nx:0,nz:0,v:3,a:0,turnIntent:0})
 tick()
 assert.ok(g.nearMiss?.speed>20&&g.nearMiss.clearance>0)
 assert.ok(!g.hit&&!g.impact)
 assert.equal(sounds.filter(a=>a==='horn').length,1)
})
test('Drivers signal a fast overtake from behind and slow before a predicted landing',()=>{
 const g={x:3.6,z:69,speed:35,slide:0,a:0,rain:0,time:0,count:1,traffic:[],cops:[],walkers:0}
 const c={x:3.6,z:54,a:0,dir:0,nx:0,nz:0,id:0,v:13,turnIntent:0,pass:0,hold:0,alive:true}
 prepareDriver(c,g);g.traffic=[c]
 trafficSpeed(c,g,.03,16,225)
 assert.ok(c.swerving>0&&c.indicator===1)
 Object.assign(g,{aboveStreet:true,airborne:true,vehicleY:4.905,groundY:0,verticalV:0,speed:24,jumpWitness:{time:0}})
 assert.ok(trafficSpeed(c,g,.03,16,225)<8&&c.hazards>0)
})
test('Transit seats use real shelters, synchronize, then release the walker. Other slots jog and talk',t=>{
 const {g,tick}=session(t),peer=session(t).g
 const stop=streetPlan(0,0).find(item=>item.name==='bus')
 tick(30)
 const p=g.crowd[8]
 assert.ok(p.sit>.99&&p.gait==='Sit'&&Math.hypot(stop.x-p.x,stop.z-p.z)<1.5)
 const snap=packStreet(g)
 assert.ok(streetPlayback(peer).receive(snap,500,100,0))
 assert.equal(peer.crowd[8].sit,1)
 let jog=false,talk=false
 for(let i=0;i<780;i++){
   tick()
   jog||=g.crowd.some(p=>p.gait==='Jog'&&p.speed>2.1)
   talk||=g.crowd.some(p=>p.social&&p.talk>.5)
 }
 assert.ok(jog&&talk&&!p.sit&&!p.stop)
})
test('An uncovered pedestrian hurries through rain, then looks at an airborne driver',()=>{
 const g={x:0,z:70,a:0,v:0,speed:0,slide:0,density:2,time:0,frame:0,rain:0,count:0,cops:[]}
 createCrowd(g)
 const p=g.crowd[0]
 p.umbrellaUser=false
 function advance(n){
   for(let i=0;i<n;i++){g.frame++;g.time+=1/60;updateCrowd(g,1/60)}
 }
 advance(100)
 const dry=p.speed
 g.rain=1;advance(100)
 assert.ok(p.speed>dry*1.15)
 g.jumpWitness={time:g.time};g.airborne=g.aboveStreet=true
 advance(20)
 assert.ok(p.startle>.2&&p.notice>.5&&p.watchX===g.x)
})

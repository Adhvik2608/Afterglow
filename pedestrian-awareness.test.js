import {amberAt,halfCycle} from './street-signals.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import {createCrowd,updateCrowd,resetCrowd} from './city-traffic.js'

function street(n=1){
 const g={x:0,z:28,a:0,v:0,speed:0,slide:0,density:n*2.08,qualityLevel:2,time:0,frame:0,
   traffic:[],cops:[],count:0,rain:0,walking:false,character:{vx:0,vz:0}}
 createCrowd(g)
 return g
}
function walk(g,index,u,dir=1,axis=true){
 const p=g.crowd[index],line=-12.92
 return Object.assign(p,{u,x:axis?line:u,z:axis?u:line,axis,line,side:-1,dir,
   partner:-1,pairOffset:0,speed:0,offset:0,angle:axis?(dir>0?Math.PI:0):dir*Math.PI/2})
}
function advance(g,n=1){
 for(let i=0;i<n;i++){g.time+=1/60;g.frame++;updateCrowd(g,1/60)}
}
test('A green walk signal still requires a clear zebra, including an unoccupied parked car',()=>{
 const g=street(),p=walk(g,0,-13)
 g.traffic=[{x:-37,z:-3.6,a:Math.PI/2,v:10,alive:true}];g.count=1
 advance(g,20);assert.ok(p.wait&&!p.cross)
 g.walking=true;g.park={x:-12,z:4};g.count=0
 advance(g,45);assert.ok(p.wait&&!p.cross)
 g.park.x=-26
 advance(g,45);assert.ok(!p.wait&&p.cross)
})
test('Both walk directions respect amber and all-red. A crash halfway across cannot stop a crossing',()=>{
 for(const axis of [false,true]){
   const g=street(),p=walk(g,0,-13,1,axis)
   g.time=amberAt+.01+(axis?0:halfCycle)
   advance(g,Math.floor(60*(halfCycle-amberAt))-2);assert.ok(p.wait&&!p.cross)
   advance(g,60*(halfCycle+7))
   assert.ok(p.cross&&Math.abs(p.u)<4)
   assert.ok(p.speed>1.45&&p.speed<2.2)
   g.incident={x:p.x+1,z:p.z+1,time:g.time,deltaV:19}
   let ticks=0
   while(p.cross&&ticks++<600){
     const prev=p.u;advance(g)
     assert.ok(p.u>prev&&p.dir===1)
   }
   assert.ok(!p.cross&&p.u>=12.5)
 }
})
test('A lateral drift is hazardous even with zero forward speed. A runner gets a calm sidestep',()=>{
 const g=street(),p=walk(g,0,42)
 g.z=42;g.slide=-16;g.v=16
 advance(g);assert.ok(p.panic>0&&p.gait==='Flee')
 advance(g,9);assert.ok(p.startle>.33&&p.brace>.4)
 g.slide=0;g.walking=true;g.v=8;g.x=-8;g.character.vx=-8
 advance(g,145)
 assert.equal(p.panic,0)
 g.z=p.z
 advance(g,12)
 assert.ok(p.sidestep>.57&&p.offset>.26&&!p.panic)
})
test('A local collision produces staggered surprise, avoidance and recovery without teleporting',()=>{
 const g=street(3),p=walk(g,0,32),q=walk(g,1,51),r=walk(g,2,85)
 g.incident={x:-9,z:34,time:0,deltaV:14}
 advance(g,5)
 assert.ok(p.notice&&!q.notice&&!r.notice)
 let peak=0
 for(let i=0;i<400;i++){
   const x=p.x,z=p.z,a=p.angle
   advance(g);peak=Math.max(peak,p.startle)
   assert.ok(Math.hypot(p.x-x,p.z-z)<.105&&Math.abs(a-p.angle)<.15)
   if(i===22)assert.ok(q.notice>0&&q.startle<p.startle&&!r.notice)
 }
 assert.ok(peak>.47&&p.dir===-1)
 assert.ok(p.startle<.001&&!p.notice&&!p.retreat&&p.speed<1.8)
 resetCrowd(g)
 assert.ok(!p.startle&&!p.brace&&!p.panic)
})
test('Opposite walkers open separate passing lanes. Following walkers hold a gap at red',()=>{
 const g=street(2),p=walk(g,0,33),q=walk(g,1,39,-1)
 g.time=3
 let closest=Infinity
 for(let i=0;i<245;i++){
   advance(g)
   closest=Math.min(closest,Math.hypot(p.z-q.z,p.x-q.x))
 }
 assert.ok(p.u>q.u&&closest>.76)
 const h=street(2),lead=walk(h,0,-13),rear=walk(h,1,-16)
 h.time=halfCycle
 advance(h,300)
 assert.ok(lead.wait&&lead.u-rear.u>.83&&rear.speed<.12)
})
test('Pedestrians walk around a bumper protruding into their crossing after release',()=>{
 const g=street(),p=walk(g,0,-13)
 advance(g,168)
 assert.ok(p.cross&&p.u<-6)
 g.traffic=[{x:-10.1,z:-1,a:-Math.PI/2,v:0,alive:true}];g.count=1
 let stride=0
 while(p.u<3&&stride++<510){
   const previous=p.u
   advance(g)
   assert.ok(p.u>previous)
   if(Math.abs(p.z+1)<1.45)assert.ok(p.x< -12.79&&p.x> -14.35)
 }
 assert.ok(p.u>2.9)
})

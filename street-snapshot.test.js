import test from 'node:test'
import assert from 'node:assert/strict'
import {createDrive} from './roam-drive.js'
import {missionMode} from './sandbox.js'
import {packStreet,streetPlayback} from './street-snapshot.js'

const keys=new Set(),quiet=()=>{},epoch=1850000000000
const near=(a,b,epsilon=.01)=>assert.ok(Math.abs(a-b)<epsilon,`${a} vs ${b}`)
function drive(t){
 const d=createDrive('pro',{assist:'partial'})
 t.after(()=>d.g.activity.dispose())
 missionMode(d.g,'Cruise')
 d.g.density=100;d.g.qualityLevel=2
 d.step(1/60,keys,quiet)
 return d
}
test('All 108 identities and reactions survive a single compact JSON packet, even off camera',t=>{
 const host=drive(t).g,local=drive(t).g,replica=streetPlayback(local)
 const c=host.traffic[59],p=host.crowd[47]
 Object.assign(c,{x:-6444.219,z:5831.984,a:-.075,v:-9.81,dir:3,turnIntent:-1,nx:-6468,nz:5808,
    steering:-.493,tilt:-.483,dive:-.028,slide:-13.24,yawRate:-3.4,brake:1,indicator:-1,
    hazards:6.3,stunned:4.58,corner:true,committed:true,pass:.52,hold:1.04,yielding:true,change:1})
 Object.assign(p,{x:-6455.16,z:5802.18,axis:true,side:1,dir:-1,offset:-.08,cross:true,gait:'Flee',
    angle:6.2,speed:4.21,look:-.68,turn:-1.1,umbrella:true,panic:.57,startle:.76,brace:.8,
    wave:.65,phone:.14,talk:.76,retreat:1.63,notice:2.1,recover:.82,phase:11.36})
 const wire=JSON.stringify(packStreet(host))
 assert.ok(wire.length<6144)
 const snapshot=JSON.parse(wire)
 assert.equal(snapshot.cars.length,360);assert.equal(snapshot.people.length,288)
 assert.ok(replica.receive(snapshot,epoch,42,125))
 assert.deepEqual(packStreet(local),snapshot)
 for(let i=0;i<60;i++){
   const a=local.traffic[i],b=host.traffic[i]
   assert.equal(a.id,i);assert.equal(a.bike,b.bike);assert.equal(a.mass,b.mass)
   assert.equal(a.dir,b.dir);assert.equal(a.turnIntent,b.turnIntent)
   near(a.x,b.x);near(a.z,b.z);near(Math.sin(a.a),Math.sin(b.a));near(a.v,b.v,.016)
 }
 const d=local.traffic[59]
 for(const key of ['tilt','steering','dive','pass'])near(d[key],c[key])
 for(const key of ['slide','yawRate','hazards','stunned','hold'])near(d[key],c[key],.07)
 for(const key of ['nx','nz','corner','committed','yielding','brake','indicator'])assert.equal(d[key],c[key])
 for(let i=0;i<48;i++){
   const a=local.crowd[i],b=host.crowd[i]
   for(const key of ['slim','hat','skin','jacket','cover','pants','hair','carry','gait','partner'])assert.equal(a[key],b[key])
 }
 const r=local.crowd[47]
 for(const key of ['speed','look','offset','startle','brace','wave','talk','phone','phase'])near(r[key],p[key])
 for(const key of ['turn','retreat','panic','recover','notice'])near(r[key],p[key],.05)
 near(r.line,-6455.08);near(r.target,5808);near(r.u,5802.18)
})
test('Buffered motion follows server time, wraps headings and limits extrapolation to a quarter second',t=>{
 const host=drive(t).g,local=drive(t).g,replica=streetPlayback(local)
 const c=host.traffic[0],p=host.crowd[0]
 Object.assign(c,{x:0,z:20,v:10,a:-.03,steering:0,odometer:2})
 Object.assign(p,{axis:true,dir:-1,x:13,z:20,angle:-.03,speed:2,startle:0})
 replica.receive(packStreet(host),epoch,3000,25)
 c.z-=2;c.a=.03;c.odometer+=2;p.angle=.03;p.z-=.4;p.startle=1
 replica.receive(packStreet(host),epoch+200,3200,25)
 const d=local.traffic[0],r=local.crowd[0]
 near(d.z,19);near(Math.sin(d.a),0);near(d.odometer,3)
 near(r.z,19.8);near(Math.sin(r.angle),0);near(r.startle,.5)
 replica.step(.05);near(d.z,18.5);near(r.z,19.7)
 replica.step(.05);near(d.z,18)
 replica.step(1);near(d.z,15.5);near(r.z,19.1)
 replica.step(1);near(d.z,15.5);near(r.z,19.1)
 replica.clear()
 assert.equal(replica.step(.2),false)
 replica.receive(packStreet(host),epoch,5300,325)
 near(d.z,16)
})
test('Recycling snaps without a cross-map sweep, and dropped slots retire immediately',t=>{
 const host=drive(t).g,local=drive(t).g,replica=streetPlayback(local)
 replica.receive(packStreet(host),epoch,100,50)
 const d=local.traffic[0],r=local.crowd[0]
 d.recheck=10;d.honked=3;r.chatUntil=500;r.detour=1
 host.traffic[0].x=1040;host.crowd[0].z=-286
 host.count=2;host.walkers=1
 replica.receive(packStreet(host),epoch+150,250,50)
 near(d.x,1040);near(r.z,-286)
 assert.equal(0,d.recheck+d.honked+r.chatUntil+r.detour)
 assert.equal(local.traffic.filter(c=>c.alive).length,2)
 assert.equal(local.crowd.filter(p=>p.active).length,1)
 replica.receive({cars:[],people:[]},epoch+300,400,50)
 assert.equal(local.count+local.walkers,0)
})
test('Out-of-order, fractional, corrupt and oversized frames cannot replace known state',t=>{
 const g=drive(t).g,p=streetPlayback(g),snapshot=packStreet(g)
 assert.ok(p.receive(snapshot,epoch,35))
 assert.equal(p.receive({cars:[],people:[]},epoch,40),false)
 assert.equal(p.receive({cars:[],people:[]},epoch-3,40),false)
 for(const cars of [null,[1],[0,0,1.1,0,0,0],[0,0,0,0,0,2**31],[2200001,0,0,0,0,0],[0,1000001,0,0,0,0],new Array(366).fill(0)]){
   assert.equal(p.receive({cars,people:[]},epoch+25,60),false)
 }
 assert.equal(p.receive({cars:[],people:new Array(294).fill(0)},epoch+25,60),false)
 assert.equal(p.receive(null,NaN,45),false)
 assert.deepEqual(packStreet(g),snapshot)
})
test('A new authority resumes the same routes and advances without a local reseed',t=>{
 const host=drive(t),client=drive(t),g=client.g,p=streetPlayback(g)
 for(let i=0;i<90;i++)host.step(1/60,keys,quiet)
 g.time=host.g.time
 p.receive(packStreet(host.g),epoch,700,125)
 p.clear()
 assert.equal(g.trafficAI.seeded,false)
 const start=g.traffic.map(c=>[c.x,c.z])
 client.step(1/60,keys,quiet)
 for(const c of g.traffic)assert.ok(Math.hypot(c.x-start[c.id][0],c.z-start[c.id][1])<1)
 for(let i=0;i<90;i++)client.step(1/60,keys,quiet)
 for(const c of g.traffic)assert.ok(Number.isFinite(c.x+c.z+c.v+c.a+c.steering+c.pass+c.nx+c.nz))
 for(const a of g.crowd)assert.ok(Number.isFinite(a.x+a.z+a.u+a.speed+a.angle+a.line+a.offset+a.panic))
})

test('Sustained 750 ms polling coasts through delayed updates, eases corrections and holds stopped actors',t=>{
 const host=drive(t).g,local=drive(t).g,p=streetPlayback(local)
 host.count=host.walkers=2
 const [car,parked]=host.traffic,[runner,waiting]=host.crowd
 Object.assign(car,{x:3,z:90,a:0,v:12,steering:0,dive:0,slide:0,yawRate:0})
 Object.assign(parked,{x:9,z:7,a:0,v:0,slide:0,yawRate:0,brake:1})
 Object.assign(runner,{x:13,z:90,axis:true,dir:-1,angle:0,speed:2,wait:false})
 Object.assign(waiting,{x:13,z:8,axis:true,speed:0,wait:true})
 let holds=0,jump=0,footJump=0,lastCar,lastWalker
 for(let frame=0;frame<450;frame++){
   if(frame%45===0){
     const poll=frame/45,seconds=poll*.75
     // Small lane and speed corrections make packet boundaries observable.
     car.z=90-12*seconds+.52*Math.sin(poll*1.8);car.odometer=12*seconds
     runner.z=90-2*seconds+.1*Math.sin(poll*1.7)
     p.receive(packStreet(host),epoch+750*poll,100+750*poll,610)
   }
   const [c,idle]=local.traffic,[r,w]=local.crowd
   if(frame>=135){
     if(Math.abs(c.z-lastCar)<.005||Math.abs(r.z-lastWalker)<.001)holds++
     jump=Math.max(jump,Math.abs(c.z-lastCar));footJump=Math.max(footJump,Math.abs(r.z-lastWalker))
     near(c.z,90-12*(frame/60+.485),1.5)
     near(r.z,90-2*(frame/60+.485),.3)
   }
   near(idle.z,7);near(idle.x,9);near(w.z,8);near(w.x,13)
   lastCar=c.z;lastWalker=r.z
   p.step(1/60)
 }
 assert.equal(holds,0)
 assert.ok(jump<.29&&footJump<.055,`largest frame deltas ${jump} m / ${footJump} m`)
 p.step(2)
 const stopped=local.traffic[0].z
 p.step(1)
 near(local.traffic[0].z,stopped)
})

test('Reused sparse frames drop their correction on stopping and recover the fast-link loss cutoff',t=>{
 const host=drive(t).g,local=drive(t).g,p=streetPlayback(local)
 host.count=host.walkers=1
 const c=host.traffic[0],r=host.crowd[0],d=local.traffic[0],w=local.crowd[0]
 Object.assign(c,{x:2,z:70,a:0,v:8,steering:0,dive:0,slide:0,yawRate:0})
 Object.assign(r,{x:13,z:70,axis:true,dir:-1,angle:0,speed:1.5,wait:false})
 for(let i=0;i<7;i++){
   c.z=70-i*6;r.z=70-i*1.125
   p.receive(packStreet(host),epoch+750*i,i*750,0)
   p.step(.75)
 }
 // The next frames reuse correction slots from the sparse history. A
 // stationary target can become eligible for blending again between polls.
 c.v=0;c.z-=3;r.speed=0;r.wait=true;r.z-=.5
 p.receive(packStreet(host),epoch+5250,5250,0)
 p.step(.75)
 near(d.z,c.z);near(w.z,r.z)
 // Just above the movement thresholds after the 125 ms interpolation.
 c.v=3/32;c.z-=.04;r.speed=3/64;r.wait=false;r.z-=.02
 p.receive(packStreet(host),epoch+6000,6000,0)
 p.step(.125)
 near(d.z,c.z);near(w.z,r.z)
 c.v=8;r.speed=1.5
 for(let i=1;i<=5;i++){
   p.step(.125);c.z-=1;r.z-=.1875
   p.receive(packStreet(host),epoch+6000+125*i,6000+125*i,0)
 }
 p.step(1)
 near(d.z,c.z-2);near(w.z,r.z-.375)
})

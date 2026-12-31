import test from 'node:test'
import assert from 'node:assert/strict'
import {createDrive} from './roam-drive.js'
import {missionMode} from './sandbox.js'
import {crime,patrolStep,respray} from './city-pursuit.js'
import {events} from './city-director.js'
import {trafficSpeed,updateCrowd} from './city-traffic.js'
function drive(){
 const {g,step}=createDrive('pro',{assist:'partial'})
 missionMode(g,'Cruise')
 const keys=new Set(),money=[]
 const notify=(tag,n)=>{if(tag==='payday')money.push(n)}
 g.notify=notify
 return {g,keys,money,step:()=>step(1/60,keys,notify)}
}
test('Event checkpoints, retries, records, ghosts, cooldown and all activities',()=>{
 const {g,money}=drive(),a=g.activity
 for(let i=0;i<events.length;i++){
   assert.ok(a.select(i,true));g.v=2;a.step(.05)
   assert.equal(a.gate,1)
   if(i===0){
    g.x=g.goalX;g.z=g.goalZ;a.step(1)
    assert.equal(a.gate,2)
    a.fail('test');a.retry();assert.equal(a.gate,2);g.v=3;a.step(.04)
   }
   for(let n=0;n<80&&a.active;n++){
    g.x=g.goalX;g.z=g.goalZ
    g.v=i===4?58:i===5?45:0
    g.slipAngle=.56
    if(a.event.kind==='Photo')a.photo()
    a.step(.55)
   }
   assert.equal(a.active,false,a.event.name)
   if(i===9){assert.equal(g.mode,'Heist');assert.ok(a.heisting);a.heist();g.mode='Cruise'}
   assert.ok(a.records[i]?.medal>0)
   assert.ok(a.cool[i]>0);assert.equal(a.select(i),false)
 }
 assert.equal(money.length,events.length-1)
 a.cool[0]=0;a.select(0,true);g.v=4;a.step(.1);a.step(.12)
 assert.ok(a.ghost.visible)
})
test('Ambient heat, alert cap, interceptors, obstacle warning, helicopter and respray',()=>{
 const {g}=drive()
 const spawn=(g,c)=>{c.alive=true}
 const see=(c,g)=>{g.spotted=true;g.closest=34}
 crime(g,'TEST',5);assert.equal(g.patrol.offence,0)
 g.heat=true;g.qualityLevel=2;crime(g,'TEST',5)
 g.z=67;g.v=31;g.x=3.6;g.a=0
 for(let i=0;i<260;i++)patrolStep(g,1/60,spawn,see)
 assert.equal(g.place,5)
 assert.equal(g.cops[1].role,'Interceptor')
 assert.ok(g.patrol.helicopter&&g.patrol.spike&&g.patrol.delay>0)
 assert.equal(respray(g),false)
 g.qualityLevel=0
 patrolStep(g,.5,spawn,()=>{})
 assert.equal(g.cops.filter(c=>c.alive).length,3)
 assert.ok(!g.patrol.helicopter&&respray(g))
 assert.equal(g.place,0)
 g.meet={active:true};g.patrol.cool=0;crime(g,'TEST',3)
 patrolStep(g,.1,spawn,see);assert.equal(g.place,0)
})
test('Walkers stop, cross on green, react to rain and trigger a yield',()=>{
 const {g}=drive()
 g.rain=1;g.density=100;g.qualityLevel=2
 g.frame=8;g.time=10;g.z=30
 const p=g.crowd[1]
 p.u=-13;p.dir=1;p.axis=true
 updateCrowd(g,.1)
 assert.ok(p.wait&&p.umbrella)
 g.time=.01;updateCrowd(g,.1)
 assert.ok(p.cross)
 const c=g.traffic[0]
 c.dir=c.a=0;c.x=p.x;c.z=p.z+5;c.nx=c.x;c.nz=c.z-55
 g.count=1
 assert.equal(trafficSpeed(c,g,.1,12,0),0)
 g.cops[0].alive=true;g.cops[0].x=c.x;g.cops[0].z=c.z+9
 trafficSpeed(c,g,.1,12,0)
 assert.ok(c.yielding)
})

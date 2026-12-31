import test from 'node:test'
import assert from 'node:assert/strict'
import vm from 'node:vm'
import {createDrive} from './roam-drive.js'
import {trafficKernel,workerSource} from './traffic-worker.js'
import {updateCrowd} from './city-traffic.js'
import {patrolStep} from './city-pursuit.js'
const noop=()=>{},input=new Set()
const fresh=()=>createDrive('racer',{assist:'partial'})
test('Classic worker protocol runs without imports, including cross-cell edge cases',()=>{
 const sent=[],realm={performance,postMessage:v=>sent.push(v)}
 vm.runInNewContext(workerSource(),realm)
 assert.deepEqual(sent,[0])
 const data=new Float32Array(1024)
 data.set([9,2,1,1,0,0,0,0])
 data.set([39.5,0,1,0,1,17,0,132,0],8)
 data.set([44,0,1,0,1,7,0,132,0],20)
 data.set([46,0,1,47,0,1],728)
 const expected=data.slice()
 trafficKernel()(expected)
 realm.onmessage({data})
 assert.equal(sent[1],data)
 data[6]=expected[6]=0
 assert.deepEqual(data,expected)
 assert.equal(data[18],0)
 assert.ok(data[17]&4)
 assert.equal(data[947],2)
 assert.ok(data[7]>0)
})
test('Delayed worker result never changes fixed-tick traffic state or queues extra work',()=>{
 const local=fresh(),lagged=fresh(),ai=lagged.g.trafficAI
 const solve=trafficKernel()
 let packet=null,queued=0,terminated=false
 ai.open=()=>{
  ai.mode='Worker';ai.ready=true
  ai.worker={postMessage(data){assert.equal(packet,null);packet=data;queued++},terminate(){terminated=true}}
 }
 for(let j=0;j<660;j++){
   if(j%13===0&&packet){
     solve(packet);ai.busy=false;ai.returned=packet[0];ai.out=packet;packet=null
   }
   local.step(1/60,input,noop);lagged.step(1/60,input,noop)
   for(let i=0;i<lagged.g.count;i++){
    const a=local.g.traffic[i],b=lagged.g.traffic[i]
    assert.equal(a.x,b.x);assert.equal(a.z,b.z);assert.equal(a.dir,b.dir)
   }
 }
 assert.ok(ai.fallbacks>0&&queued>3)
 lagged.g.activity.dispose();lagged.g.activity.dispose()
 assert.ok(terminated);assert.equal(ai.mode,'Closed')
})
test('Worker construction and transfer failures fail closed and keep local steering active',()=>{
 const {g,step}=fresh(),ai=g.trafficAI
 ai.open=()=>{
  ai.ready=true;ai.mode='Worker'
  ai.worker={postMessage(){throw Error('transfer disabled')},terminate(){}}
 }
 for(let i=0;i<40;i++)step(1/60,input,noop)
 assert.equal(ai.mode,'Local');assert.ok(!ai.worker)
 assert.ok(Number.isFinite(g.traffic[0].x+g.traffic[0].z))
 assert.ok(ai.current[0]>1)
})
test('Pressure limits cars, crowds and live pursuit without changing the density slider or heat',()=>{
 const {g,step}=fresh()
 g.mode='Cruise';g.density=100;g.qualityLevel=2;g.heat=true;g.patrol.offence=5
 function spawn(game,c){c.alive=true}
 function see(c,game){game.spotted=true}
 for(let i=0;i<=3;i++){
   g.cpuPressure=i;step(1/60,input,noop)
   assert.equal(g.count,[60,48,32,18][i]);assert.equal(g.walkers,[48,32,18,10][i])
   g.calm=0;patrolStep(g,1/60,spawn,see)
   assert.equal(g.cops.filter(c=>c.alive).length,5-i)
   assert.equal(g.place,5);assert.equal(g.density,100)
 }
 g.density=0;step(1/60,input,noop)
 assert.equal(g.count+g.walkers,0)
 g.activity.dispose()
})
test('Pedestrians react to a predicted near miss and resume after a clear gap',()=>{
 const {g}=fresh(),p=g.crowd[2]
 g.qualityLevel=2;g.density=100;g.speed=g.v=21;g.x=p.x;g.z=p.z+15;g.a=0
 updateCrowd(g,1/60);assert.equal(p.gait,'Flee')
 g.speed=g.v=0;g.z=p.z+7
 for(let i=0;i<120;i++)updateCrowd(g,1/60)
 assert.equal(p.panic,0);assert.ok(p.wave>0)
 for(let i=0;i<225;i++)updateCrowd(g,1/60)
 assert.equal(p.wave,0);assert.ok(p.speed>0)
})

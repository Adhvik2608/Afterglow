import test from 'node:test'
import assert from 'node:assert/strict'
import {equip,dynamics,roster} from './sandbox-physics.js'
import {newSlot,attachWallet} from './save.js'
import {service} from './shop.js'
import {wallImpact} from './impacts.js'
const {abs,hypot,max}=Math
function car(speed,id=0,rain=0){
 const g={gearbox:'Auto',tcs:true,absOn:true,stm:true,rain,s:0,tune:'Street',x:0,z:0,a:0}
 equip(g,id)
 g.speed=g.v=speed; g.tire=g.vehicle.tire.target
 return g
}
function run(g,gas,back,turn,hand=false,hz=60){
 g.turn=turn
 g.a+=dynamics(g,1/hz,gas,back,hand,false,3)/hz
 g.v=abs(g.speed);g.s+=g.v/hz
}
function stop(id=0,wet=0,hz=60,options={}){
 const g=Object.assign(car(100/3.6,id,wet),options)
 for(let i=0;i<10*hz&&g.speed>.1;i++)run(g,0,1,0,false,hz)
 assert.ok(g.speed<=.1&&g.speed>-.1,g.vehicle.name+' failed to stop')
 return g.s
}
test('All vehicles travel further under wet braking. Hot discs, wear and locked wheels cost stopping distance',()=>{
 for(const v of roster){
   const dry=stop(v.id),wet=stop(v.id,1)
   assert.ok(dry>20&&dry<50&&wet>dry,v.name)
 }
 const dry=stop()
 assert.ok(dry>27&&dry<31)
 for(const o of [{wear:1},{disc:1100},{absOn:false},{groundType:'Sand'}])assert.ok(stop(0,0,60,o)>dry+1,JSON.stringify(o))
 for(const hz of [30,120])assert.ok(abs(stop(0,0,hz)-dry)<.5)
})
test('Steering angles follow inner and outer radii and the two force components share tire capacity',()=>{
 const g=car(20),n=[...g.wheelLoads]
 run(g,1,0,1)
 assert.ok(g.wheelAngleRad[1]>g.wheelAngleRad[0]&&g.wheelAngleRad[0]>0&&g.wheelAngleRad[2]===0)
 assert.ok(g.ay>0&&g.yawRate>0)
 for(const v of roster){
   const q=car(21,v.id,1)
   for(let i=0;i<180;i++){
     for(let k=0;k<4;k++)n[k]=q.wheelLoads[k]
     run(q,+(i<100),+(i>=100),Math.sin(i/29),i>=50&&i<70)
     for(let k=0;k<4;k++){
       const force=hypot(q.longForce[k],q.lateralForce[k])
       assert.ok(force<=n[k]*q.grip*1.055+.01,v.name+' exceeds tire capacity')
     }
   }
 }
})
test('Handbrake rotates the rear and a countersteered exit recovers progressively at three tick rates',()=>{
 for(const hz of [30,60,120]){
   const g=car(19)
   g.tune='Drift'
   let peak=0
   for(let j=0;j<2.5*hz;j++){
     const i=j*60/hz
     run(g,.43,0,i<38?.62:i<80?-.4:0,i>=18&&i<35,hz)
     peak=max(peak,abs(g.slipAngle))
   }
   assert.ok(peak>.23&&peak<.46)
   assert.ok(abs(g.yawRate)<.02&&abs(g.slipAngle)<.01&&g.speed>15)
 }
})
test('Assisted motorcycle trail braking keeps the bike upright through a hard turn under heavy weight transfer',()=>{
 for(const hz of [30,60,120])for(const wet of [0,1]){
   const g=car(41,25,wet)
   let peak=0
   for(let k=0;k<hz*8&&g.speed>1;k++){
      run(g,0,1,Math.min(1,k/hz*1.2),false,hz)
      peak=max(peak,abs(g.slipAngle))
   }
   assert.ok(g.speed<=1&&peak<.32)
 }
})
test('Airborne yaw rotates the chassis but leaves the world velocity alone, even with all controls pressed',()=>{
 const g=car(36)
 g.airborne=true;g.slide=4;g.yawRate=1.3
 for(let i=0;i<45;i++){
   run(g,1,1,1,true)
   const vx=Math.sin(g.a)*g.speed+Math.cos(g.a)*g.slide
   const vz=-Math.cos(g.a)*g.speed+Math.sin(g.a)*g.slide
   assert.ok(abs(vx-4)<1e-8&&abs(vz+36)<1e-8)
   assert.ok(g.wheelLoads.every(n=>n===0)&&g.tireUse.every(n=>n===0))
 }
})
test('Engine limiter eases off without deleting boost or spin momentum. The reverse pedal stops before backing up',()=>{
 for(const speed of [93,-23]){
    const g=car(speed)
    run(g,0,0,0)
    assert.ok(abs(g.speed-speed)<.4&&abs(g.speed)<abs(speed))
 }
 const g=car(13)
 for(let i=0;i<180&&g.speed>.1;i++)run(g,0,1,0)
 assert.ok(g.reverseWait>.09&&abs(g.speed)<.11)
 for(let i=0;i<5;i++)run(g,0,1,0)
 assert.equal(g.speed,0)
 for(let i=0;i<240;i++)run(g,0,1,0)
 assert.ok(g.speed>=-12&&g.speed< -8&&g.gear==='R')
})
test('Front-right panel impact follows its own garage slot through reload and clears on paid service',()=>{
 let money=2500
 attachWallet(()=>money,amt=>money+=amt)
 const g={career:newSlot(),x:0,z:0,a:0}
 equip(g,0);g.speed=32
 wallImpact(g,{x:.84,z:-1.94,nx:0,nz:1})
 assert.ok(g.dents[1]>0&&g.dents[0]===0&&g.dents[2]===0&&g.dents[3]===0)
 const mark=g.dents[1]
 equip(g,1)
 assert.equal(g.damage,0);assert.deepEqual(g.dents,[0,0,0,0])
 const h={career:newSlot(JSON.parse(JSON.stringify(g.career)))}
 equip(h,0)
 assert.equal(h.dents[1],mark)
 assert.equal(service(h,false),'Service complete')
 assert.ok(money<2500)
 assert.deepEqual(h.career.cars[0].dents,[0,0,0,0])
 assert.equal(newSlot({cars:[{damage:.2}]}).cars[0].damage,.2)
})

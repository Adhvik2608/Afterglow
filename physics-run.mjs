// A reproducible flat skidpad, no traffic, 60 Hz. All metrics are simulated.
import {equip,dynamics} from './sandbox-physics.js'
const dt=1/60
const round=v=>Math.round(v*1000)/1000
function testCar(id,wet,start=0){
 const g={gearbox:'Auto',tcs:true,absOn:true,stm:true,rain:wet,s:0,tune:'Street'}
 equip(g,id);g.speed=g.v=start;g.tire=g.vehicle.tire.target
 return g
}
function tick(g,gas,brake,turn,hand=false){
 g.turn=turn
 const rate=dynamics(g,dt,gas,brake,hand,false,3)
 g.v=Math.abs(g.speed);g.s+=g.v*dt
 return rate
}
export function lap(id,wet=0){
 const a=testCar(id,wet),stop=testCar(id,wet,100/3.6),turn=testCar(id,wet,24)
 let launch=0,quarter=0,peak=0,glide=0,peakYaw=0
 for(let n=1;n<=1800;n++){
   tick(a,1,0,0)
   if(!launch&&a.speed>=100/3.6)launch=round(n*dt)
   if(a.s>=402.336){quarter=round(n*dt);break}
 }
 for(let n=0;n<900&&stop.speed>.1;n++){tick(stop,0,1,0);peak=Math.max(peak,-stop.ax)}
 const drift=testCar(id,wet,19)
 drift.tune='Drift'
 for(let i=0;i<150;i++){
   const rate=tick(turn,.26,0,i<72?.54:0)
   peakYaw=Math.max(peakYaw,Math.abs(rate))
   tick(drift,.43,0,i<38?.62:i<80?-.4:0,i>17&&i<35)
   glide=Math.max(glide,Math.abs(drift.slipAngle)*180/Math.PI)
 }
 return {id,name:a.vehicle.name,wet,zeroTo100_s:launch,quarter_s:quarter,stop_m:round(stop.s),peakStopG:round(peak/9.81),peakYaw_rad_s:round(peakYaw),drift_deg:round(glide),exit_kmh:round(drift.speed*3.6)}
}
console.log(JSON.stringify(Array.from({length:31},(_,id)=>[lap(id),lap(id,1)]).flat(),null,2))

// Eight gears, limit speeds in m/s. Keep the original automatic envelopes
// for ghost compatibility; shifting manually interrupts drive at the wheels.
import {clamp} from './circuit.js'
const limits=new Float32Array([0,23,33,44,55,65,76,86,99])
export function shiftRace(g,sign,keys){
 if(!g||g.auto||g.roam||keys.transmission==='auto'||g.cut>0)return false
 if(keys.transmission==='clutch'&&!keys.has('KeyB'))return false
 const next=clamp(g.manualGear+sign,1,8)
 if(next===g.manualGear||g.v>limits[next]*1.015)return false
 g.manualGear=next;g.cut=.062
 return true
}
export function wheelTorque(g,keys,v,dt){
 g.cut=Math.max(0,g.cut-dt)
 if(g.auto||!keys.transmission||keys.transmission==='auto')return 1
 if(g.cut>0||keys.transmission==='clutch'&&keys.has('KeyB'))return 0
 const rpm=v/limits[g.manualGear]
 if(rpm>=1)return 0
 return clamp(.25+rpm*1.24+.75/g.manualGear,.32,1)
}
export function dash(g,keys){
 if(g.auto||!keys.transmission||keys.transmission==='auto'){
   g.gear=g.v<.92?0:Math.min(8,1+Math.floor(g.v/11.6))
   g.rpm=g.gear?clamp(.51+.47*(g.v/11.6+1-g.gear),0,1):g.throttle?.49:.065
 }else{
   g.gear=g.manualGear
   g.rpm=keys.transmission==='clutch'&&keys.has('KeyB')?.12+.87*g.throttle:clamp(g.v/limits[g.gear],.12,1)
 }
}
export function contactPatch(g,dt,wet,keys){
 const water=wet?(g.p===1?1:.68):0
 const hydro=water*clamp((g.v-71)/24,0,1)
 const spin=keys.tcs===false?g.throttle*clamp((27-g.v)/27,0,1)*(.11+.28*water):0
 const lock=keys.abs===false?g.brake*clamp((g.v-22)/34,0,1)*(.12+.26*water):0
 const slide=g.scrub+spin+lock
 g.tyreC=clamp(g.tyreC+dt*((.011*g.v+slide*4.8+g.brake*1.9)*Math.min(g.v/9,1)-(.019+.000064*g.v+.007*water)*(g.tyreC-28)),24,166)
 g.wear=Math.min(1,g.wear+dt*g.v*(1+4*slide)*.000011)
 g.driveFactor=1-spin
 g.stopFactor=(1-lock)*(1-.36*clamp((g.rotorTemp[0]-.85)/.15,0,1))
 return (1-.11*hydro-.07*g.wear-.19*lock-.09*spin-.0015*Math.max(0,Math.abs(g.tyreC-81)-28))
}

// P-indexed ceilings. A single race field must stay intact across tier changes.
// The final column bounds the longest axis of the one wet reflection target.
function cap(draws,cars,rain,spray,sparks,reflection){
 return Object.freeze({draws,cars,rain,spray,sparks,reflection})
}
export const tiers=Object.freeze([
 null,cap(620,8,728,96,56,512),cap(560,8,648,88,48,448),
 cap(530,8,600,80,40,416),cap(510,8,540,72,0,384),
 cap(480,8,490,0,0,320),cap(360,8,430,0,0,0),
 cap(340,8,0,0,0,0),cap(320,8,0,0,0,0),cap(310,8,0,0,0,0),
 cap(300,8,0,0,0,0),cap(290,8,0,0,0,0),cap(280,8,0,0,0,0),
 cap(270,8,0,0,0,0),cap(260,8,0,0,0,0),cap(250,8,0,0,0,0),
 cap(240,8,0,0,0,0),cap(0,8,0,0,0,0),cap(0,8,0,0,0,0),
 cap(0,8,0,0,0,0),cap(0,8,0,0,0,0)
])
export const profileNames={auto:'Auto',eco:'iGPU-Survival',balanced:'High-Upscale',mp:'Balanced-MP',showcase:'Ultra-Ref'}
export const FIXED_DT=1/60,MAX_STEPS=2
export function frameDelta(ms){return Math.min(.05,Math.max(0,ms*.001))}

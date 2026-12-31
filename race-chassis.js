import {clamp,wrap} from './circuit.js'
// Four wheel contacts under a sprung formula chassis. Coordinates are metres,
// +x right, +s downtrack. Sample a rounded serrated kerb at each axle.
export function raceSuspension(){
 return {road:new Float32Array(4),heights:new Float32Array(4),rates:new Float32Array(4),
   loads:new Float32Array([1,1,1,1]),roll:0,pitch:0,heave:0,loss:0,impact:0,kick:0,ax:0,ay:0}
}
export function raceRide(b,dt,s,x,v,ax,ay,edge){
 const f=1-Math.exp(-dt*11)
 b.ax+=f*(clamp(ax,-48,32)-b.ax);b.ay+=f*(clamp(ay,-54,54)-b.ay)
 let loss=0,shock=0
 for(let i=0;i<4;i++){
   const front=i<2,side=i%2?1:-1
   const offset=Math.abs(x+side*(front?.85:.811))-edge
   const at=s+(front?1.77:-1.74)
   const rim=clamp(Math.min(offset,1-offset)*7,0,1)
   const crest=.5+.5*Math.cos(wrap(at,2.4)*Math.PI/1.2)
   const h=rim*(.028+.026*crest)
   const delta=h-b.road[i];b.road[i]=h
   // The outside pair carries extra load. Braking compresses the front.
   const transfer=(front?-1:1)*b.ax*.008-side*b.ay*.007
   const target=h-transfer*.042-Math.min(.014,v*v*.0000018)
   const acc=(target-b.heights[i])*575-b.rates[i]*34
   b.rates[i]+=acc*dt;b.heights[i]+=b.rates[i]*dt
   b.loads[i]=clamp(1+transfer+delta*7,0,2)
   shock=Math.max(shock,Math.abs(delta)*Math.min(1,v/35))
   loss+=.013*transfer*transfer+rim*.018+Math.max(0,-delta)*.44
 }
 b.loss=clamp(loss,0,.16)
 b.impact=Math.max(shock*16,b.impact*Math.exp(-dt*16))
 const fl=b.heights[0],fr=b.heights[1],rl=b.heights[2],rr=b.heights[3]
 b.heave=(fl+fr+rl+rr)*.25
 b.pitch=(fl+fr-rl-rr)/7.02
 b.roll=(fr+rr-fl-rl)/3.32
 b.kick*=Math.exp(-dt*8)
 return 1-b.loss
}
// A wake fades toward the sides and far edge. The slipstream builds up
// progressively as a following driver tucks behind a faster car.
export function wake(gap,offset,speed){
 const width=1.25+gap*.054
 return clamp((speed-10)/28,0,1)*clamp((34-gap)/23,0,1)*clamp((gap-4)/2,0,1)*clamp(1-(offset/width)**2,0,1)
}

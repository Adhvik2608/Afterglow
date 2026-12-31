// Remote cars stay in unwrapped course coordinates. Maintain forward flow across
// packet gaps, coast to rest once the forecast expires and bleed out the error.
const limit=(v,a,b)=>Math.max(a,Math.min(b,v))
export function followCircuit(c,s,x,v,vx,age,dt,direct,grid){
 if(grid){c.s=s;c.x=x;c.netRate=0;c.netSide=0;return}
 const fade=limit((.58-age)/.32,0,1)
 const flow=v*fade, error=s-(c.s+flow*dt)
 const rate=direct?16:9
 // A hard resync is reserved for a long disconnection. Normal delayed
 // updates only change the target velocity, never the displayed position.
 if(Math.abs(error)>120){c.s=s;c.x=x;c.netRate=0;c.netSide=0;return}
 const correction=limit(error*rate,-Math.max(2,flow*.52),Math.min(48,9+Math.abs(error)*1.45))
 const blend=1-Math.exp(-dt*(direct?34:24))
 c.netRate=(c.netRate||0)+(correction-(c.netRate||0))*blend
 c.s=Math.max(0,c.s+Math.max(v>1?0:-1.4,flow+c.netRate)*dt)
 const side=limit(vx*fade+(x-c.x-vx*dt*fade)*rate,-17,17)
 c.netSide=(c.netSide||0)+(side-(c.netSide||0))*blend
 c.x=limit(c.x+c.netSide*dt,-8.2,8.2)
}

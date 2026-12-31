// Integrate a capped acceleration followed by a soft approach to the
// requested velocity. The cap applies to the whole vector, including turns.
// Integrating travel over both intervals keeps starts and stops independent
// of the simulation frequency. All distances are metres, times are seconds.
const {min,max,hypot,exp,sqrt}=Math
export function resetMotion(p){
 p.vx=p.vz=p.moveX=p.moveZ=p.sideLoad=p.slope=p.impact=0
}
export function accelerate(p,dt,tx,tz,cap,response){
 const dx=tx-p.vx,dz=tz-p.vz,error=hypot(dx,dz)
 if(error<.00001){
   p.vx=tx;p.vz=tz;p.moveX=tx*dt;p.moveZ=tz*dt
   return
 }
 const linear=min(dt,max(0,error/cap-1/response))
 const tail=error-cap*linear
 const final=tail*exp(-response*(dt-linear))
 const lag=((error+tail)*.5*linear+(tail-final)/response)/error
 p.moveX=tx*dt-dx*lag;p.moveZ=tz*dt-dz*lag
 if(final<.009){p.vx=tx;p.vz=tz}
 else{p.vx=tx-dx*final/error;p.vz=tz-dz*final/error}
}
export function gradePace(slope){
 // Horizontal projection of the path speed. A gentle descent helps, while
 // a steep descent requires braking and shorter, more deliberate steps.
 const rise=max(-1,min(1,slope)),down=max(0,-rise)
 return (1-.45*max(0,rise)+min(.049,down*.21)-.23*max(0,down-.28))/sqrt(1+rise*rise)
}
export function land(p,verticalSpeed){
 p.impact=min(1,max(.075,verticalSpeed/15))
 p.land=p.landTime=.127+.12*p.impact
}

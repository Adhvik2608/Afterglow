// The relay uses the same closed-form trajectory as the two renderers.
// Client frames can skip straight to a bounce or the resting pose.
export function conePose(out,row,age){
 const a=row[6]*.001,speed=Math.abs(row[7])*.01
 const vx=Math.sin(a),vz=-Math.cos(a),side=Math.sign(row[7])
 const t=Math.min(2,Math.max(0,age)),kick=Math.min(13,speed*.81)
 const up=Math.min(4.85,speed*.295),flight=up/4.905
 const wet=row[10]*.001
 const air=Math.min(flight,t),ground=Math.max(0,t-flight)
 const drag=4.7-1.45*wet
 const run=kick*(-Math.expm1(-air*1.68)/1.68+Math.exp(-air*1.68)*.71*(-Math.expm1(-drag*ground))/drag)
 const slide=side*Math.min(.82,kick*.088)*(1-Math.exp(-4*t))
 let lift=up,local=t
 for(let i=0;i<3&&local>lift/4.905;i++){local-=lift/4.905;lift*=.31}
 out.x=row[3]*.01+run*vx-slide*vz;out.z=row[4]*.01+run*vz+slide*vx
 out.y=t===2?0:Math.max(0,local*(lift-4.905*local))
 out.turn=Math.min(1.57,(5.4+kick*.88)*t)
 const yaw=a+side*Math.min(1.5,kick*.14)*(1-Math.exp(-3.2*t))
 out.vx=Math.sin(yaw);out.vz=-Math.cos(yaw)
 return out
}

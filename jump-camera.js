import {Camera} from 'three'
// Blend the chase framing into an oblique tracking shot. The ordinary POV
// keeps running so landing never has to rewind or rebuild camera state.
export function jumpShot(){
 const side=new Camera()
 return (cam,g,dt,enabled)=>{
   const target=enabled&&g.cinematicJump?1:0
   const weight=g.shotBlend=enabled?target+((g.shotBlend||0)-target)*Math.exp(-dt*(target?4.9:7)):0
   if(weight<.003){g.shotBlend=0;return}
   const a=g.a+.77,x=-Math.sin(a)*9.1,z=Math.cos(a)*9.1,y=g.vehicleY||0
   const reach=g.surfaces.probe(g.x,g.z,y+1.15,x,z,.35,.62)
   const m=Math.max(.18,Math.min(1,reach.wallT-.06))
   const floor=g.surfaces.probe(g.x+x*m,g.z+z*m,y+2).floor
   side.position.set(g.x+x*m,Math.max(floor+.6,y+2.16),g.z+z*m)
   side.lookAt(g.x+Math.sin(g.a)*2.6,y+.63,g.z-Math.cos(g.a)*2.6)
   cam.position.lerp(side.position,weight)
   cam.quaternion.slerp(side.quaternion,weight)
   cam.fov+=(49-cam.fov)*weight;cam.updateProjectionMatrix()
 }
}


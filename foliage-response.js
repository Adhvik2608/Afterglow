import {Vector4} from 'three'
// The most recent compression leaves a short wake behind the vehicle.
// Use identical world-space falloff for ground cover and river shrubs.
export function brushUniforms(){
 return {wakeCount:{value:0},traces:{value:Array.from({length:8},()=>new Vector4())},axes:{value:Array.from({length:8},()=>new Vector4())},brushCentre:{value:new Vector4()},brushAxis:{value:new Vector4()}}
}
export function updateBrush(u,g){
 let n=0
 const patches=g.shared?.props?.patches
 if(patches)for(let i=patches.length-1;i>=0&&n<8;i--){
   const p=patches[i],age=Math.max(0,g.shared.time-p.at)
   if(p.id!==19||age>=18||(g.x-p.x)**2+(g.z-p.z)**2>95**2)continue
   const sag=p.strength*Math.min(.54,(18-age)*.069)
   const spring=(.44+.42*p.strength)*Math.exp(-4.3*age)*Math.cos(6*age)
   u.traces.value[n].set(p.x,p.y,p.z,sag+spring)
   u.axes.value[n++].set(p.vx,p.vz,0,0)
 }
 u.wakeCount.value=n
 const e=g.foliage,t=e?g.time-e.time:1
 const wake=u.brushCentre.value
 if(t<0||t>.82||g.walking||(e.x-g.x)**2+(e.z-g.z)**2>400){wake.w=0;return}
 const age=Math.max(0,t-.095)
 wake.set(e.x,e.y,e.z,(.52+.48*e.strength)*Math.exp(-4.1*age)*Math.cos(5.8*age))
 u.brushAxis.value.set(e.vx,e.vz,g.x,g.z)
}
export const brushGLSL=`
uniform vec4 brushCentre,brushAxis,traces[8],axes[8];
uniform int wakeCount;
vec3 foldLeaves(vec3 world,float height){
 vec3 residual=vec3(0.);
 for(int i=0;i<8;i++){
   if(i>=wakeCount)break;
   vec3 d=world-traces[i].xyz;
   float w=traces[i].w*(1.-smoothstep(.22,5.3,dot(d.xz,d.xz)))*(1.-smoothstep(1.,2.2,abs(d.y)));
   if(w>-residual.y)residual=vec3(axes[i].x*.77,-1.,axes[i].y*.77)*w;
 }
 residual*=clamp(height,0.,1.35);
 if(brushCentre.w==0.)return residual;
 vec2 centre=brushCentre.xz;
 vec2 a=world.xz-centre,b=world.xz-brushAxis.zw;
 float level=1.-smoothstep(1.25,2.65,abs(world.y-brushCentre.y));
 float load=brushCentre.w*level*(1.-smoothstep(.25,7.5,min(dot(a,a),dot(b,b))));
 vec2 side=vec2(-brushAxis.y,brushAxis.x);
 vec2 push=brushAxis.xy*.83+side*clamp(dot(b,side),-1.,1.)*.74;
 vec3 folded=vec3(push.x,-.71,push.y)*load*clamp(height,.0,1.4);
 return folded.y<residual.y?folded:residual;
}
`


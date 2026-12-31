// Three existing-resolve uniforms, no additional scene pass or texture taps.
// Rows are RGB channel gain offsets in shadows, highlights, then the local
// atmospheric colour bias. A neutral profile leaves the output untouched.
import * as T from 'three'
import {REGION,themes} from './districts.js'

const palette={
 downtown:  [-.014, .003, .035,  .017,-.003, .014, -.02, .01, .06],
 hills:     [-.025, .068, .012,  .023, .042,-.026, -.07, .13,-.03],
 canyon:    [ .041,-.012,-.023,  .067, .011,-.052,  .17,-.02,-.12],
 suburban:  [-.011, .028, .013,  .028, .015,-.014,  .02, .07,-.02],
 port:      [ .004, .009, .024,  .082, .026,-.059,  .16, .03,-.13],
 industrial:[ .017,-.008, .034,  .042, .013,-.021,  .06,-.03, .06],
 coast:     [-.036, .033, .066, -.015, .019, .046, -.11, .05, .14],
 islands:   [-.038, .054, .043, -.019, .025, .035, -.13, .11, .13],
 beach:     [-.024, .019, .047,  .038, .011,-.022,  .04, .02, .05],
 river:     [-.017, .012, .025,  .008, .004, .017, -.03, .03, .05]
}
const {max,min,floor}=Math
const sat=a=>max(0,min(1,a))
function seam(t){
 // Smoothstep on either side of each boundary, 360 m each way.
 const f=sat(.5+(t-.5)*REGION/720)
 return f*f*(3-2*f)
}
function swatch(i,j){
 if(i>4)return palette.river
 return palette[themes[max(0,i)+5*min(4,max(0,j))]]
}
export function districtUniforms(){
 return {districtShade:{value:new T.Vector3()},districtKey:{value:new T.Vector3()},districtAir:{value:new T.Vector4(0,0,0,0)}}
}
export function districtLight(g,u,q){
 const shadow=u.districtShade.value,key=u.districtKey.value,air=u.districtAir.value
 if(g.room&&!g.wheelTrip||g.garage&&!g.netMenu||q?.options?.grade===false||!Number.isFinite(g.x+g.z)){
   shadow.setScalar(0);key.setScalar(0);air.set(0,0,0,0);return
 }
 const x=g.x/REGION+2,z=g.z/REGION+2,i=floor(x),j=floor(z)
 const sx=seam(x-i),sz=seam(z-j)
 const a=swatch(i,j),b=swatch(i+1,j),c=swatch(i,j+1),d=swatch(i+1,j+1)
 const day=sat(g.day||0),gold=sat(g.sunset||0),dark=sat(1-day-gold)
 const rain=sat(g.rain||0),mist=sat(g.mist||0)
 const strength=(1-.43*rain-.37*mist)*(q?.level===0?.8:1)
 const low=strength*(.81+.39*dark+.1*gold),high=strength*(.84+.23*day+.39*gold)
 for(let n=0;n<9;n++){
   const top=a[n]+(b[n]-a[n])*sx,bottom=c[n]+(d[n]-c[n])*sx
   const gain=top+(bottom-top)*sz
   if(n<3)shadow.setComponent(n,gain*low)
   else if(n<6)key.setComponent(n-3,gain*high)
   else air.setComponent(n-6,1+gain*strength)
 }
 // Keep distant haze cool and faint at night, warmer in low sun. During
 // heavy weather the scene's real fog already dominates atmospheric colour.
 air.x*=.023+.37*day+.47*gold
 air.y*=.044+.42*day+.18*gold
 air.z*=.081+.49*day+.077*gold
 air.w=(.021+.01*dark+.009*gold)*strength
}
export const districtShader=`
 uniform vec3 districtShade,districtKey;
 uniform vec4 districtAir;
 vec3 localGrade(vec3 colour,float luminance,float metres){
   // Keep paint samples, cockpit instruments and near-black detail stable.
   float nearWeight=.43+.57*smoothstep(2.,14.,metres);
   vec3 gain=mix(districtShade,districtKey,smoothstep(.033,.54,luminance));
   colour*=1.+nearWeight*gain;
   return mix(colour,districtAir.rgb,districtAir.a*smoothstep(42.,265.,metres));
 }`

// Saved destinations, collision cells and room snapshots use local survey coordinates.
// Convert them to the bay's east/north coordinates before drawing and map picking.
// Use the same waves in JS and in the vertex stage, including the Aurora seam.
const {sin,atan2,cos}=Math
function west(x){
 if(x<=5270)return 1
 const t=(6600-x)/1330
 return t*t*(3-2*t)
}
export function locate(x,z,out={}){
 if(x>=6600){out.x=x;out.z=z;return out}
 const k=west(x)
 out.x=x+k*(91*sin(.00261*z+.00131*x+.7)+28*sin(.00543*z-.00217*x-.3)+11*sin(.01067*z+.00365*x+1.7)+36*sin(.00362*x+.00128*z))
 out.z=z+k*(84*sin(.00285*x-.00112*z-.5)+31*sin(.00523*x+.00213*z+.3)+12*sin(.0101*x-.00378*z-.3)+34*sin(.00384*z-.00103*x))
 return out
}
const p={},q={},r={}
export function bearing(x,z,a){
 if(x>6601)return a
 locate(x,z,p);locate(x+sin(a)*.25,z-cos(a)*.25,q)
 return atan2(q.x-p.x,p.z-q.z)
}
export function basis(x,z,out={}){
 locate(x,z,p);locate(x+.05,z,q);locate(x,z+.05,r)
 const a=(q.x-p.x)*20,b=(r.x-p.x)*20,c=(q.z-p.z)*20,d=(r.z-p.z)*20
 out.det=a*d-b*c
 out.a=d/out.det;out.b=-b/out.det;out.c=-c/out.det;out.d=a/out.det
 out.x=p.x;out.z=p.z
 return out
}
const inv={}
export function unmap(x,z,out={}){
 let u=x,v=z
 if(x<6600)for(let i=0;i<10;i++){
   basis(u,v,inv)
   const dx=x-inv.x,dz=z-inv.z
   if(Math.abs(dx)+Math.abs(dz)<1e-8)break
   u+=inv.a*dx+inv.b*dz;v+=inv.c*dx+inv.d*dz
 }
 out.x=u;out.z=v;return out
}
export const surveyShader=`
vec2 surveyPoint(vec2 p){
 vec4 v=p.yyxx;vec4 w=p.xxyy;
 vec4 x=sin(v*vec4(.00261,.00543,.00365,.00362)+w*vec4(.00131,-.00217,.01067,.00128)+vec4(.7,-.3,1.7,0.));
 vec4 z=sin(p.xxxy*vec4(.00285,.00523,.0101,.00384)+p.yyyx*vec4(-.00112,.00213,-.00378,-.00103)+vec4(-.5,.3,-.3,0.));
 return p+(1.-smoothstep(5270.,6600.,p.x))*vec2(dot(x,vec4(91.,28.,11.,36.)),dot(z,vec4(84.,31.,12.,34.)));
}
`

// Parallel-transport an unassisted car's heading between two successive
// local road frames. With no rack input its compass heading should persist
// instead of getting free cornering from the bend in the survey lines.
const old={},next={}
export function coastHeading(x,z,u,v,a){
 if((x===u&&v===z)||x>6600&&u>6600)return a
 basis(x,z,old);basis(u,v,next)
 const dx=sin(a),dz=-cos(a)
 // The determinant scales both components and cancels in atan2.
 const east=old.d*dx-old.b*dz,north=-old.c*dx+old.a*dz
 return atan2(next.a*east+next.b*north,-next.c*east-next.d*north)
}

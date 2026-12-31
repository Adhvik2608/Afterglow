// Project geometry in the vertex stage, after instancing, animation and road elevation.
// The frame follows the player in local metres. Its first derivative is identity
// at the origin so steering response, camera boom length and body proportions
// don't change when the route sweeps from one neighbourhood into the next.
import {Vector4} from 'three'
import {basis,locate,surveyShader} from './geography.js'
const block=`
uniform vec4 agCenter;
uniform vec4 agFrame;
${surveyShader}
`
const place=`
 if(agFrame.x!=0.){
    // Recover the final animated position for both perspective and sun cameras.
    vec4 agClip=gl_Position;
    float agZ=projectionMatrix[2].w<-.5 ? -agClip.w : (agClip.z-projectionMatrix[3].z)/projectionMatrix[2].z;
    vec2 agXY=(agClip.xy-projectionMatrix[3].xy-agZ*projectionMatrix[2].xy)/vec2(projectionMatrix[0].x,projectionMatrix[1].y);
    vec2 agWorld=(vec3(agXY,agZ)*mat3(viewMatrix)).xz+cameraPosition.xz;
    vec2 agLocal=agWorld-agCenter.xy;
    float agD=dot(agLocal,agLocal);
    if(agD>100.){
      vec2 agMapped=surveyPoint(agWorld)-agCenter.zw;
      vec2 agDelta=vec2(dot(agFrame.xy,agMapped),dot(agFrame.zw,agMapped))-agLocal;
      gl_Position+=projectionMatrix*(viewMatrix*vec4(agDelta.x,0.,agDelta.y,0.))*smoothstep(100.,1024.,agD);
    }
 }
`
// Multiple meshes often share a material, and the garage can keep it across trips.
const installed=new WeakSet(),agCenter={value:new Vector4()},agFrame={value:new Vector4(0,0,0,0)}
function install(mat){
 if(installed.has(mat)||mat.isRawShaderMaterial)return
 const compile=mat.onBeforeCompile,signature=mat.customProgramCacheKey()
 mat.onBeforeCompile=function(shader,render){
   compile.call(this,shader,render)
   shader.uniforms.agCenter=agCenter;shader.uniforms.agFrame=agFrame
   shader.vertexShader=block+shader.vertexShader.replace(/}\s*$/,place+'}')
 }
 mat.customProgramCacheKey=()=>signature+':city-bay-1'
 mat.needsUpdate=true;installed.add(mat)
}
function register(o){
 if(!o.material||o.userData.horizon)return
 if(Array.isArray(o.material))o.material.forEach(install)
 else install(o.material)
}
const ax={},point={}
export function projectScene(scene,x,z){
 const c=agCenter.value,f=agFrame.value
 if(x>6950){f.x=0;return}
 basis(x,z,ax)
 c.set(x,z,ax.x,ax.z);f.set(ax.a,ax.b,ax.c,ax.d)
 scene.traverseVisible(register)
}
export function projectMarker(x,z,out){
 const f=agFrame.value,c=agCenter.value
 if(!f.x){out.x=x;out.z=z;return}
 const dx=x-c.x,dy=z-c.y,t=Math.min(1,Math.max(0,(dx*dx+dy*dy-100)/924)),weight=t*t*(3-2*t)
 locate(x,z,point)
 const u=point.x-c.z,v=point.z-c.w
 out.x=x+(u*f.x+v*f.y-dx)*weight;out.z=z+(u*f.z+v*f.w-dy)*weight
}
export function projectShadow(caster){install(caster)}
export function resetProjection(){agFrame.value.x=0}


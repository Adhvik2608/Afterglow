import * as T from 'three'

// A shared material design for both instanced street crowds and the driver.
// The detailed version places two small contact patches at the IK soles.
// It fits the same single draw as a blob shadow without textures or a light pass.
export function contactMaterial(soles=false,instanced=false){
 return new T.ShaderMaterial({
   transparent:true,depthWrite:false,
   defines:instanced?{SOLE_CONTACT:1,INSTANCED_CONTACT:1}:soles?{SOLE_CONTACT:1}:{},
   uniforms:{left:{value:new T.Vector3()},right:{value:new T.Vector3()},opacity:{value:1}},
   vertexShader:`
    varying vec2 ground;
    #ifdef INSTANCED_CONTACT
      attribute vec3 soleL,soleR;
      varying vec3 left,right;
    #endif
    void main(){
     ground=position.xz;
     vec4 p=vec4(position,1.);
     #ifdef USE_INSTANCING
       p=instanceMatrix*p;
       #ifdef SOLE_CONTACT
         left=soleL;right=soleR;
       #endif
     #endif
     gl_Position=projectionMatrix*modelViewMatrix*p;
    }`,
   fragmentShader:`
    varying vec2 ground;
    #ifdef INSTANCED_CONTACT
      varying vec3 left,right;
    #else
      uniform vec3 left,right;
    #endif
    uniform float opacity;
    float spot(vec2 d){return max(0.,1.-dot(d,d));}
    float sole(vec3 foot){
      vec2 p=(ground-foot.xy)*vec2(7.65,4.4);
      float contact=spot(p);
      return contact*contact*foot.z;
    }
    void main(){
     float core=spot(ground*vec2(1.96,1.73));
     float shade=spot((ground-vec2(.075,.10))*vec2(1.52,1.41));
     float a=core*core*.42+shade*shade*.31;
     #ifdef SOLE_CONTACT
       a+=.54*(sole(left)+sole(right));
     #endif
     gl_FragColor=vec4(.002,.003,.008,min(.86,a)*opacity);
     #include <colorspace_fragment>
    }`
 })
}

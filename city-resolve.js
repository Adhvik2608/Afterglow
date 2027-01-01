// The indoor and outdoor scenes share the colour target and a depth-aware
// fullscreen resolve. All taps operate in linear space, before sRGB output.
import * as T from 'three'
import {districtUniforms,districtShader} from './district-light.js'
export function screenPass(scene,target){
 target.stencilBuffer=true
 target.depthTexture=new T.DepthTexture(16,16,T.UnsignedInt248Type)
 target.depthTexture.format=T.DepthStencilFormat
 const uniforms={...districtUniforms(),contactLevel:{value:2},edgeAA:{value:1},photoTone:{value:0},farPlane:{value:420},depthMap:{value:target.depthTexture},focus:{value:0},frame:{value:target.texture},jet:{value:0},heat:{value:0},bloom:{value:0},grade:{value:0},px:{value:new T.Vector2()},sunFade:{value:0},sunTex:{value:null},sunClip:{value:new T.Matrix4()},detail:{value:0}}
 const mat=new T.ShaderMaterial({uniforms,depthTest:false,depthWrite:false,vertexShader:'varying vec2 v; void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:`
 varying vec2 v;
 uniform float edgeAA,contactLevel,photoTone,farPlane,jet, heat, bloom, grade, focus, sunFade, detail;
 uniform vec2 px;
 uniform sampler2D frame,depthMap,sunTex;
 uniform mat4 sunClip;
 ${districtShader}
 float meters(float z){return .085*farPlane/(farPlane-z*(farPlane-.085));}
 float luma(vec3 c){return dot(c,vec3(.2126,.7152,.0722));}
 float shadowAt(vec2 uv,float z){
   vec4 proj=sunClip*vec4(uv*2.-1.,z*2.-1.,1.);
   vec3 p=.5+.5*proj.xyz/proj.w;
   float fade=1.-smoothstep(.36,.49,max(abs(p.x-.5),abs(p.y-.5)));
   if(fade<=0.)return 0.;
   float blocked=0.;
   const vec2 tap=vec2(.84,.35)/768.;
   blocked+=step(texture2D(sunTex,p.xy+tap).x,p.z-.0011);
   blocked+=step(texture2D(sunTex,p.xy-tap).x,p.z-.0011);
   blocked+=step(texture2D(sunTex,p.xy+vec2(tap.y,-tap.x)).x,p.z-.0011);
   blocked+=step(texture2D(sunTex,p.xy-vec2(tap.y,-tap.x)).x,p.z-.0011);
   return blocked*.25*fade;
 }
 float contact(vec2 offset,float eye){
   float a=eye-meters(texture2D(depthMap,v+offset).r);
   float b=eye-meters(texture2D(depthMap,v-offset).r);
   float radius=.3+.023*eye;
   // Opposite taps cancel a continuous planar grade. Suppress foreground
   // silhouettes across large depth gaps, such as a car against the sky.
   return smoothstep(.015*radius,.4*radius,a+b)*
        (1.-smoothstep(.57*radius,2.1*radius,max(abs(a),abs(b))));
 }
 void main(){
   vec3 c=texture2D(frame,v).rgb;
   float z=texture2D(depthMap,v).r,eye=meters(z);
   if(focus>.5){
     float at=focus>2.5?(focus>3.5?2.06:.91):meters(texture2D(depthMap,vec2(.5)).r);
     vec2 stepSize=px*min(2.2,abs(eye-at)/max(at,.1))*(focus>1.5?1.7:.78);
     if(focus>2.5)stepSize=px*(6.*smoothstep(.26,1.9,eye-at));
     vec3 sum=c;
     for(int j=0;j<10;j++){
       float a=float(j)*2.39996;
       sum+=texture2D(frame,v+vec2(cos(a),sin(a))*stepSize*sqrt(.1*float(j+1))).rgb;
     }
     c=sum/11.;
   }else if(detail>.5){
     vec2 dx=vec2(px.x,0.),dy=vec2(0.,px.y);
     vec3 l=texture2D(frame,v-dx).rgb,r=texture2D(frame,v+dx).rgb;
     vec3 t=texture2D(frame,v+dy).rgb,b=texture2D(frame,v-dy).rgb;
     vec2 grad=vec2(luma(l-r),luma(t-b));
     float power=max(abs(grad.x),abs(grad.y));
     float edge=smoothstep(.045,.21,power);
     vec2 axis=vec2(grad.y,-grad.x)/max(power,.01)*px*.74;
     if(edgeAA>.5&&(detail>.9||edge>.14)){
       vec3 aa=.5*(texture2D(frame,v+axis).rgb+texture2D(frame,v-axis).rgb);
       c=mix(c,aa,.68*edge);
     }
     vec3 soft=(l+r+t+b)*.25;
     c=max(vec3(0.),c+(c-soft)*(.095*(1.-edge)));
     if(bloom>.5){
       vec3 glow=texture2D(frame,v+px*3.).rgb+texture2D(frame,v-px*3.).rgb
           +texture2D(frame,v+vec2(-3.,3.)*px).rgb+texture2D(frame,v+vec2(3.,-3.)*px).rgb;
       c+=max(soft*.58+glow*.105-.32,vec3(0.))*.16;
     }
     if(contactLevel>.5&&eye<46.&&(detail>.9||eye<18.)){
       vec2 d=px*clamp(48./max(eye,1.),2.4,13.);
       float ao=contact(d*vec2(-.28,.9),eye);
       if(detail>.9)ao+=contact(d*vec2(.9,.28),eye);
       else ao*=1.42;
       if(contactLevel>1.5&&detail>1.5)ao+=.68*(contact(d*vec2(.47,-.23),eye)+contact(d*vec2(.23,.47),eye));
       c*=1.-min(.46,ao*.17)*(1.-smoothstep(22.,46.,eye));
     }
   }
   if(sunFade>.01&&eye<94.){
     float dark=shadowAt(v,z)*sunFade*(1.-smoothstep(54.,94.,eye));
     c*=1.-dark*vec3(.53,.46,.35)*(1.-smoothstep(.56,.98,luma(c)));
   }
   float y=luma(c);
   // Retain traffic signal and paint hues while keeping the brightest
   // neon out of the flat white part of the display response.
   c=mix(vec3(y),c,.865);
   c*=vec3(.956,.993,1.01)+vec3(.106,.026,-.055)*smoothstep(.13,.86,y);
   c=c*(.81+.39*smoothstep(.0,.29,y))/(1.+.24*c);
   if(grade>.5)c=c*vec3(1.06,1.032,1.017)+vec3(.0004,.001,.0016);
   if(districtAir.a>0.)c=localGrade(c,y,eye);
   vec2 f=v-.5;
   float edge=dot(f,f);
   c*=1.038-edge*.65;
   // A faint cool toe keeps road detail under high contrast lighting.
   c+=vec3(.0003,.0012,.0022)*(1.-smoothstep(.0,.06,y));
   c+=(jet*vec3(.04,.24,.49)+heat*vec3(.52,.01,.06))*edge;
   if(photoTone>.5){
     float tone=luma(c);
     if(photoTone<1.5)c=vec3(tone)*vec3(.94,1.,1.08);
     else if(photoTone<2.5)c=mix(c*vec3(.63,.97,1.27),c*vec3(1.45,1.,.61),smoothstep(.06,.55,tone));
     else c=mix(c,vec3(tone),.25)*vec3(1.25,.76,1.2)+vec3(.005,.002,.02);
   }
   gl_FragColor=vec4(c,1.);
   #include <colorspace_fragment>
 }`})
 const screen=new T.Mesh(new T.PlaneGeometry(2,2),mat)
 screen.frustumCulled=false;scene.add(screen)
 return uniforms
}

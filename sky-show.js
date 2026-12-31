import * as T from 'three'
import {riverRoads,bridgeMid,riverSample} from './river-plan.js'

// A small, immutable set of directions. One draw animates a shell and its
// cooling embers from absolute game time. There is no per-frame CPU emitter.
export function skyShow(scene){
 const road=riverRoads()[11],mid=riverSample(road,bridgeMid(road))
 const steps=10,count=144
 const samples=new Float32Array(count*steps*3*3)
 let n=0
 for(let i=0;i<count;i++)for(let shell=0;shell<3;shell++)for(let trail=0;trail<steps;trail++){
   samples[n++]=i;samples[n++]=shell;samples[n++]=trail
 }
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.BufferAttribute(samples,3))
 const uniforms={tick:{value:0},anchor:{value:new T.Vector3(mid.x,0,mid.z)},power:{value:0},density:{value:1}}
 const mat=new T.ShaderMaterial({
   uniforms,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
   vertexShader:`
     uniform float tick,power,density;
     uniform vec3 anchor;
     varying vec3 light;
     varying float opacity;
     void main(){
       float i=position.x,shell=position.y,trail=position.z;
       float start=shell<.5?.68:shell<1.5?.18:2.32;
       float t=mod(tick-start+1.5,10.5)-1.5;
       float age=t-trail*.033;
       float r=fract((i+shell*19.3)*.75487766);
       float height=shell<.5?55.:shell<1.5?63.:81.;
       vec3 center=anchor+vec3(shell<.5?-6.:shell<1.5?24.:46.,height,shell<.5?87.:shell<1.5?-62.:28.);
       float angle=i*2.399963+shell+floor((tick-start+1.5)/10.5)*.57;
       float y=fract(i*.41421356+.02*shell)*2.-1.;
       float radial=sqrt(max(0.,1.-y*y));
       vec3 axis=vec3(radial*cos(angle),y,radial*sin(angle));
       float speed=mix(24.,38.,r)*(.76+.24*abs(sin(i*12.91)));
       if(shell>1.5){axis.y*=.64;speed*=1.18;}
       vec3 p=center+axis*speed*(1.-exp(-1.28*max(age,0.)))/1.28;
       p+=vec3(age*1.5,-4.9*age*age,-age*.38);
       float fade=1.-smoothstep(.8,1.65+.87*r,age);
       vec3 hot=shell<.5?vec3(1.,.41,.065):shell<1.5?vec3(.053,.79,1.):vec3(1.,.114,.31);
       light=mix(hot,vec3(1.,.91,.66),.44*exp(-max(age,0.)*2.2)+.14*r);
       opacity=power*fade*(1.-.083*trail)*(.84+.16*sin(i+age*12.));
       float size=trail<.5?4.4:2.88;
       if(age<0.){
         p=center+vec3(0.,age*(height*.72)-4.9*age*age,0.);
         light=vec3(1.,.55,.21);size=3.6;
         opacity*=step(i,.5)*smoothstep(1.,19.,p.y);
       }
       vec4 view=viewMatrix*vec4(p,1.);
       gl_PointSize=clamp(size*density*215./max(20.,-view.z),1.35,8.);
       gl_Position=projectionMatrix*view;
       if(opacity<.012)gl_Position=vec4(0.,0.,2.,1.);
     }`,
   fragmentShader:`
     varying vec3 light;
     varying float opacity;
     void main(){
       vec2 q=gl_PointCoord*2.-1.;
       float a=max(0.,1.-dot(q,q));
       gl_FragColor=vec4(light,opacity*a*a);
       #include <colorspace_fragment>
     }`
 })
 const points=new T.Points(geo,mat)
 points.frustumCulled=false;points.visible=false;points.renderOrder=5
 points.name='Prism · waterfront shells'
 scene.add(points)
 const reduced=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches
 return (g,camera,q,width)=>{
   const distance=Math.hypot(camera.position.x-mid.x,camera.position.z-mid.z)
   const t=g.shared?.time??g.time
   const power=(1-g.day)*(1-g.sunset)*(1-g.rain)*Math.min(1,(570-distance)/210)
   points.visible=!reduced&&power>.035&&t%10.5<5.4&&!q.memoryPressure
   if(!points.visible)return
   uniforms.power.value=power
   uniforms.tick.value=t
   uniforms.density.value=Math.min(1.5,Math.max(.66,width/1150))
   geo.setDrawRange(0,3*steps*(q.level?(q.phone?92:count):56))
 }
}

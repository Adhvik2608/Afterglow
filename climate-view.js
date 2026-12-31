import * as T from 'three'

// A tiny, shared radiance probe for paint and wet asphalt. The static
// building strip contributes local detail. Cache direction cosines, avoid
// allocating textures or drawing six extra cameras as the sun moves.
export function atmosphereProbe(){
 const w=64,h=24,pixels=new Uint8Array(w*h*4),directions=new Float32Array(w*h*3)
 const image=new T.DataTexture(pixels,w,h)
 image.wrapS=T.RepeatWrapping;image.magFilter=image.minFilter=T.LinearFilter
 const {cos,sin,sqrt,max,min,abs}=Math
 for(let j=0;j<h;j++)for(let i=0;i<w;i++){
   const a=((i+.5)/w-.5)*Math.PI*2,y=(j+.5)/h,r=sqrt(1-y*y),k=(j*w+i)*3
   directions[k]=r*sin(a);directions[k+1]=y;directions[k+2]=r*cos(a)
 }
 let updated=-Infinity,dx=-1,dy=-1,day=-1,gold=-1,cloud=-1,mist=-1
 const sun={value:new T.Vector3()},air={value:new T.Vector4()}
 function refresh(g,time,fog,low){
   const s=g.solar
   sun.value.copy(s)
   air.value.set(g.cloud,g.mist,g.rain,g.lampGain)
   const drift=abs(dx-s.x)+abs(dy-s.y)+abs(day-g.day)+abs(gold-g.sunset)+abs(cloud-g.cloud)+abs(mist-g.mist)
   if(time>=updated&&(drift<.038||time-updated<(low?.45:.22)))return
   updated=time;dx=s.x;dy=s.y;day=g.day;gold=g.sunset;cloud=g.cloud;mist=g.mist
   const gray=.76*cloud+.21*mist,bright=.03+.28*day+.19*gold
   const red=(.009+.073*day+.19*gold)*(1-gray)+bright*gray
   const green=(.022+.24*day+.05*gold)*(1-gray)+bright*gray*1.12
   const blue=(.066+.50*day+.087*gold)*(1-gray)+bright*gray*1.32
   for(let i=0,j=0;i<pixels.length;i+=4,j+=3){
     const x=directions[j],y=directions[j+1],z=directions[j+2]
     const d=max(0,x*s.x+y*s.y+z*s.z)
     const scatter=d**14*(.54*gold+.21*day)*(1-.84*cloud)
     const veil=(1-y)**4
     pixels[i]=min(255,255*(red+(fog.r-red)*veil+scatter))
     pixels[i+1]=min(255,255*(green+(fog.g-green)*veil+scatter*.54))
     pixels[i+2]=min(255,255*(blue+(fog.b-blue)*veil+scatter*.26))
     pixels[i+3]=255
   }
   image.needsUpdate=true
 }
 return {refresh,sun,air,probe:{value:image}}
}

export function skyMaterial(road,weather){
 return new T.ShaderMaterial({side:T.BackSide,depthWrite:false,
 uniforms:{fogTint:road.fogTint,weather,grain:road.grain,clock:road.time,solar:road.sun,air:road.air,flash:road.flash},
 vertexShader:`varying vec3 ray;
 void main(){ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 fragmentShader:`
 varying vec3 ray;
 uniform vec3 fogTint,weather,solar;
 uniform vec4 air;
 uniform float clock,flash;
 uniform sampler2D grain;
 float cloudField(vec2 p){
   vec2 f=fract(p);
   vec2 uv=(floor(p)+f*f*(3.-2.*f)+.5)/512.;
   vec2 u=vec2(.77*p.x+.64*p.y,.77*p.y-.64*p.x);
   return .49*texture2D(grain,uv).g+.27*texture2D(grain,u*.0044).b+
     .16*texture2D(grain,p*.011).r+.08*texture2D(grain,u*.029).g;
 }
 void main(){
   vec3 dir=normalize(ray);
   float day=weather.x,gold=weather.y,night=max(0.,1.-day-gold);
   float clouds=air.x,mist=air.y,rain=air.z;
   float h=max(0.,dir.y),mu=dot(dir,solar),sun=max(0.,mu),moon=max(0.,-mu);
   // Single-scattering approximation: wavelength-dependent extinction,
   // Rayleigh phase, and a forward-scattering aerosol lobe.
   float path=1./sqrt(h*h+.026);
   vec3 tau=vec3(.096,.188,.418);
   vec3 skyLight=(1.-exp(-tau*path))*(.79+.39*mu*mu);
   float aerosol=.046/pow(max(.052,1.53-1.48*mu),1.5);
   vec3 sunlight=exp(-tau*(.32/max(.025,solar.y+.026)));
   float above=smoothstep(-.019,.022,solar.y);
   vec3 sky=vec3(.0021,.007,.029)+day*skyLight*vec3(.48,.99,1.31);
   sky+=gold*mix(vec3(.096,.045,.139),vec3(1.05,.263,.043),exp(-4.91*h)*(.18+.82*sun));
   sky+=sunlight*aerosol*above*(1.-clouds*.77);
   sky=mix(sky,vec3(.023,.039,.063)+vec3(.27,.31,.38)*day,clouds*.43);
   vec3 col=mix(fogTint,sky,1.-exp(-h*6.6));
   float disc=1.-smoothstep(.012,.016,length(dir-solar));
   col+=above*(disc*vec3(1.8,1.5,1.1)+sunlight*pow(sun,182.)*.41);
   vec2 layer=dir.xz/(.104+h);
   vec2 wind=vec2(clock*.027,-clock*.009);
   vec2 p=layer*vec2(3.17,4.68)+wind;
   float density=cloudField(p);
   float cover=smoothstep(.641,.967,density+clouds*.529);
   // Sunlit wisps at a higher altitude cross the low cloud layer.
   if(day+gold>.07){
     float high=cloudField(layer*vec2(8.4,2.6)-wind*.46);
     float silk=smoothstep(.525,.828,high)*smoothstep(.05,.26,h)*(1.-clouds);
     col=mix(col,vec3(.89,.87,.85)*day+gold*vec3(1.,.47,.22),silk*.44);
   }
   float alt=smoothstep(.015,.14,h);
   vec3 star=texture2D(grain,dir.xz*.86+dir.yy*.39).rgb;
   float disk=1.-smoothstep(.014,.017,length(dir+solar));
   float crater=.73+.27*texture2D(grain,dir.xz*.63).g;
   float stars=smoothstep(.916,.991,star.r)*star.g*.26;
   col+=night*alt*(vec3(.56,.74,1.)*(pow(moon,97.)*.128+disk*crater)+stars);
   // Two folded sheets over the horizon. Use a continuous projection
   // onto a high atmospheric layer to avoid a seam at the rear of the view.
   float energy=night*(1.-smoothstep(.14,.79,clouds))*alt;
   if(energy>.002){
     vec2 q=dir.xz/(h+.42);
     float phase=clock*.065;
     float wave=.23+.075*sin(q.x*2.5+phase+q.y)+.038*sin(q.y*7.-q.x*3.-phase);
     float sheet=h-wave+.026*(density-.5);
     float rayTex=texture2D(grain,vec2((dir.z+dir.x*.51)*.29+phase*.003,h*.011)).g;
     float beam=(.35+.64*rayTex)*smoothstep(-.028,.032,sheet)*exp(-max(0.,sheet)*9.);
     float veil=exp(-abs(sheet+.051+.026*sin(q.y*13.+phase))*28.);
     float arc=exp(-abs(sheet)*64.);
     vec3 gradient=mix(vec3(.006,.52,.49),vec3(.39,.069,.83),smoothstep(-.33,.37,q.y+.8*sheet));
     col+=energy*(gradient*(beam+.16*arc)+veil*vec3(.046,.072,.21)+vec3(.06,.016,.083)*exp(-h*4.));
   }
   float rim=4.*cover*(1.-cover);
   float edge=clamp(.47+(density-cloudField(p-solar.xz*.54))*2.24,0.,1.);
   vec3 vapor=mix(vec3(.037,.058,.104),vec3(.82,.866,.95),day);
   vapor=mix(vapor,mix(vec3(.154,.071,.132),vec3(.95,.34,.115),sun),gold);
   vapor*=.42+.62*edge+.18*rim;
   vapor+=rim*(.09+.82*pow(sun,21.))*(vec3(1.,.63,.22)*gold+vec3(.8,.86,.96)*day);
   vapor*=1.-.59*rain;
   vapor+=vec3(.19,.25,.37)*flash*edge;
   col=mix(col,vapor,cover*alt*(.83+.17*clouds));
   float ridge=.021+.08*cloudField(dir.xz*11.)+.035*(cloudField(dir.zx*58.)-.5);
   float mass=1.-smoothstep(ridge-.001,ridge+.001,dir.y);
   col=mix(col,fogTint*vec3(.69,.65,.87),mass*.68*smoothstep(-.01,.06,dir.y));
   col=mix(col,fogTint,mist*.83*(1.-.44*h));
   gl_FragColor=vec4(col,1.);
   #include <colorspace_fragment>
 }`})
}

// One quad for both distant wind-driven streaks and beads collecting on
// the lens. Seeds and trajectories are evaluated entirely by the GPU.
export function glassRain(group){
 const geometry=new T.InstancedBufferGeometry()
 geometry.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,1,-1,0,1,1,0,-1,1,0],3))
 geometry.setIndex([0,1,2,0,2,3])
 const params={value:new T.Vector4()},film={value:new T.Vector4()}
 const mat=new T.ShaderMaterial({transparent:true,depthWrite:false,depthTest:false,uniforms:{params,film},
 vertexShader:`
   uniform vec4 params,film;
   varying vec2 local;
   varying vec3 tint;
   float rnd(float i){
     vec3 p=fract(vec3(i)*vec3(.1031,.11369,.13787));
     p+=dot(p,p.yzx+19.19);
     return fract((p.x+p.y)*p.z);
   }
   void main(){
     float i=float(gl_InstanceID)+13.,time=params.x;
     float size=rnd(i),a=rnd(i+7.15),b=rnd(i+.394),speed=params.z;
     local=position.xy;
     float cockpit=film.x,aspect=film.z;
     bool bead=mod(i,6.)<1.;
     vec2 point;
     if(bead){
       float t=time*(.106+.11*size)+a;
       float life=fract(t);
       vec2 center=vec2(rnd(floor(t)*7.+i),b)*2.-1.;
       center.x+=.01*sin(21.*life+i);
       center.y-=smoothstep(.28,.95,life)*size*.33*(1.-.92*speed);
       float edge=smoothstep(.22,.95,length(center*vec2(1.05,1.38)));
       float fade=edge*(.47+.53*cockpit)*smoothstep(.01,.21,life)*(1.-smoothstep(.68,1.,life));
       // Paired wiper arcs periodically clear the driver's side of the glass.
       if(cockpit>.5){
         vec2 arm=vec2(mod(center.x+.91,.91)-.41,center.y+.86);
         float wiper=sin(time*(1.88+film.y*1.62))*.85;
         float swept=abs(atan(arm.x,max(.04,arm.y))-wiper);
         if(length(arm)<1.39&&arm.y>.12)fade*=smoothstep(.09,.51,swept);
       }
       float radius=(.003+.009*size*size)*(.73+.65*cockpit);
       point=center+local*radius*vec2(1./aspect,1.22+.42*life);
       tint=vec3(fade,size,1.);
     }else{
       float v=.89+2.64*size;
       vec2 base=fract(vec2(a-time*.069*v,b-time*.53*v))*2.25-1.125;
       vec2 motion=vec2(-.11-.35*params.y,-1.)+speed*1.39*vec2(base.x,base.y-.18);
       float len=(.009+.033*size)*(.72+.29*film.y);
       point=base-motion*local.y*len+vec2(local.x*.00161/aspect,0.);
       tint=vec3((.14+.25*size)*(.81+.19*cockpit),size,0.);
     }
     gl_Position=vec4(point,0.,1.);
   }`,
 fragmentShader:`
   varying vec2 local;
   varying vec3 tint;
   uniform vec4 params,film;
   void main(){
     if(tint.z<.5){
       float alpha=(1.-abs(local.x))*(.64-.36*local.y);
       gl_FragColor=vec4(vec3(.43,.58,.77)+params.w*.21,tint.x*alpha);
     }else{
       float radius=length(local);
       float shine=1.-smoothstep(.12,.42,length(local-vec2(-.29,.45)));
       float glint=smoothstep(.52,.86,radius)*max(0.,-local.y);
       vec3 col=mix(vec3(.008,.027,.06),vec3(.78,.91,1.),max(shine,glint));
       float coverage=(1.-smoothstep(.77,1.,radius))*(.26+.52*shine+.76*glint);
       gl_FragColor=vec4(col,tint.x*coverage);
     }
     #include <colorspace_fragment>
   }`})
 const mesh=new T.Mesh(geometry,mat);mesh.frustumCulled=false
 geometry.instanceCount=0;mesh.renderOrder=20;mesh.visible=false;group.add(mesh)
 return {draw(renderer,g,t,n,cockpit){
   geometry.instanceCount=n+Math.floor(n*.19)
   mesh.visible=n>0
   const canvas=renderer.domElement
   params.value.set(t,g.wind,Math.min(1,g.v*.013),g.day)
   film.value.set(+!!cockpit,g.rain,canvas.width/Math.max(1,canvas.height),0)
 },dispose(){geometry.dispose();mat.dispose()}}
}

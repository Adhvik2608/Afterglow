// The street plane ends 11.5 m past the outside lane. Keep that edge on a
// shared grid line so adjacent tiles meet the road without an overlapping face.
import * as T from 'three'
import {riverLand} from './river-plan.js'
import {LIMIT} from './districts.js'
const {abs,max,min,floor,sin,cos,fround}=Math
const shore=LIMIT+11.5, spacing=shore/1024, sea=-.92
const count=16,side=count+1,tile=count*spacing,city=1024/count,radius=3,width=radius*2+1
function elevation(i,j){
 const x=i*spacing,z=j*spacing
 const d=max(abs(x),abs(z))-shore
 if(d<=0)return 0
 // Intersecting wave trains form peninsulas, lagoon chains and higher islands.
 const field=.44*sin(.021*x+.014*z)+.38*cos(.026*z-.009*x)+.21*sin(.037*x-.029*z)+.12*cos(.074*z+.045*x)
 const rim=max(0,1-d/48)
 const land=max(0,field-.05)
 return fround(riverLand(x,z,sea+(1-rim)*(15.8*land*land+2.4*land)+rim*(-sea+2.7*(1-rim))))
}
export function outskirtsHeight(x,z){
 if(max(abs(x),abs(z))<=shore)return 0
 const u=x/spacing,v=z/spacing,i=floor(u),j=floor(v),a=u-i,b=v-j
 // Interpolate over exactly the same diagonal as the indexed terrain.
 return (1-max(a,b))*elevation(i,j)+min(a,b)*elevation(i+1,j+1)
   +abs(a-b)*(a>b?elevation(i+1,j):elevation(i,j+1))
}
function surface(scene){
 return new T.ShaderMaterial({
   uniforms:{sky:{value:scene.fog?.color||new T.Color(0x263867)},mist:{value:scene.fog?.density||.006},clock:{value:performance.now()*.001}},
   vertexShader:`
     varying vec3 land;
     void main(){
       land=position+modelMatrix[3].xyz;
       gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
     }`,
   fragmentShader:`
     varying vec3 land;
     uniform vec3 sky;
     uniform float mist,clock;
     void main(){
       vec2 p=land.xz;
       float h=land.y;
       vec3 N=normalize(cross(dFdx(land),dFdy(land)));
       float d=distance(cameraPosition,land);
       float sun=smoothstep(.045,.38,sky.g);
       float a=sin(dot(p,vec2(.47,.71))+.9*clock);
       float b=sin(dot(p,vec2(.76,-1.22))+.53*clock+.8*a);
       float foam=smoothstep(-.90,-.81,h)*(1.-smoothstep(-.81,-.62,h+.05*b));
       vec3 sea=mix(vec3(.003,.056,.089),vec3(.005,.31,.34),sun);
       sea+=vec3(.045,.081,.094)*(.45+.23*a+.24*b);
       sea=mix(sea,sky,.44*smoothstep(5.,94.,d));
       if(p.x>6612.&&p.x<20700.&&abs(p.y)<6549.){
         vec3 V=normalize(cameraPosition-land);
         float shimmer=sin(.65*p.x+.34*p.y+.88*clock+.65*b);
         float glint=pow(max(0.,dot(normalize(vec3(-1.,.14,-.25)),V)),110.);
         float fresnel=pow(1.-abs(V.y),3.);
         float skyline=.5+.5*sin(63.*atan(V.z,V.x)+.86*shimmer);
         sea=mix(sea,sky*(.35+.47*skyline),fresnel*.92);
         sea+=vec3(.87,.44,.17)*glint*(.15+.64*skyline)*(.62+.38*a);
         vec3 signs=mix(vec3(.024,.51,.96),vec3(.98,.068,.32),.5+.5*sin(19.*V.z+.53*a));
         sea+=signs*(1.-sun)*smoothstep(.83,.985,skyline)*(.14+.24*b*b)*fresnel;
         sea+=vec3(.2,.57,.62)*.08*smoothstep(.73,1.,b);
       }
       vec3 sand=mix(vec3(.36,.22,.117),vec3(.88,.64,.34),smoothstep(-.76,.72,h));
       float strata=sin(dot(p,vec2(.091,.13)))+.41*sin(dot(p,vec2(.44,.16)));
       vec3 grass=mix(vec3(.047,.164,.097),vec3(.23,.38,.145),.5+.31*strata);
       vec3 terrain=mix(sand,grass,smoothstep(1.2,3.8,h+.63*strata));
       terrain=mix(terrain,vec3(.38,.215,.145),smoothstep(.11,.26,1.-N.y));
       if(p.x>9400.){
         float east=smoothstep(9400.,10600.,p.x);
         float ridge=smoothstep(2050.,4860.,-p.y);
         float dune=smoothstep(3020.,4790.,p.y);
         float streak=.5+.5*sin(dot(p,vec2(.54,.31))+.62*strata);
         float mineral=.67+.25*streak+.04*b;
         terrain=mix(terrain,vec3(.24,.31,.39)*mineral,ridge*east);
         terrain=mix(terrain,vec3(.7,.38,.19)*mineral,dune*east);
         float snow=smoothstep(43.,58.,h+2.*strata);
         terrain=mix(terrain,vec3(.78,.86,.92),snow*ridge*east);
       }
       float slope=dot(N,vec3(-.52,.78,-.35));
       terrain*=mix(vec3(.38,.41,.59),vec3(1.),sun)*(.56+.56*slope);
       vec3 color=mix(sea,terrain,smoothstep(-.90,-.68,h+.056*b));
       color+=vec3(.45,.67,.68)*foam*(.54+.25*a);
       if(p.x>6612.&&p.x<20700.&&abs(p.y)<6549.){
         // The central quay transitions from riprap to staggered slate
         // pavers. Filter joints in screen space before the horizon.
         float quay=(1.-smoothstep(118.,380.,abs(p.y)))*smoothstep(-.16,.6,h)*smoothstep(7330.,7610.,p.x)*(1.-smoothstep(9080.,9370.,p.x));
         if(quay>.001){
           vec2 slab=p/vec2(1.38,.78);
           vec2 aa=min(vec2(.42),fwidth(slab)*.6+.002);
           slab.x+=.5*mod(floor(slab.y),2.);
           vec2 seam=smoothstep(vec2(-.011)-aa,vec2(.011)+aa,abs(fract(slab+.5)-.5)-.008);
           float tint=fract(sin(dot(floor(slab),vec2(.81,78.22)))*317.4);
           float amber=1.-smoothstep(.006,.04+aa.y,abs(mod(p.y+2.,9.36)-4.68));
           vec3 paving=mix(vec3(.048,.065,.104),vec3(.31,.314,.34),sun)*(.71+.27*tint)*(.56+.44*min(seam.x,seam.y));
           paving+=vec3(.72,.24,.056)*amber*(.46-.38*sun)*(1.-smoothstep(.05,.34,aa.y));
           color=mix(color,paving,quay);
         }
         float shadow=.5+.5*sin(.042*p.x+.056*p.y+strata);
         color*=mix(1.,.62+.28*shadow,smoothstep(1.,3.,h));
       }
       float haze=max(1.-exp(-d*d*mist*mist),mist<.003?smoothstep(570.,960.,d):smoothstep(210.,295.,d));
       gl_FragColor=vec4(mix(color,sky,haze),1.);
       #include <colorspace_fragment>
     }`
 })
}
export function buildOutskirts(scene,distant=false){
 const pool=new Array(width*width)
 let mat,indices,lastX,lastZ,far
 function make(){
   if(!mat){
     mat=surface(scene)
     indices=new T.Uint16BufferAttribute(new Uint16Array(6*count*count),1)
     let n=0
     for(let j=0;j<count;j++)for(let i=0;i<count;i++){
       const a=j*side+i,c=a+side+1
       for(const k of [a,a+side,c,a,c,a+1])indices.array[n++]=k
     }
   }
   const geo=new T.BufferGeometry()
   const attr=new T.BufferAttribute(new Float32Array(3*side*side),3).setUsage(T.DynamicDrawUsage)
   geo.setAttribute('position',attr);geo.setIndex(indices)
   geo.boundingSphere=new T.Sphere(new T.Vector3(tile/2,32,tile/2),Math.hypot(tile*.71,77))
   const mesh=new T.Mesh(geo,mat)
   scene.add(mesh)
   return mesh
 }
 function move(mesh,i,j){
   const attr=mesh.geometry.attributes.position
   for(let v=0;v<=count;v++)for(let u=0;u<=count;u++){
     attr.setXYZ(v*side+u,u*spacing,elevation(i*count+u,j*count+v),v*spacing)
   }
   mesh.position.set(i*tile,0,j*tile)
   attr.needsUpdate=true
 }
 // Coarse supporting terrain under the distant skyline. The high-resolution
 // contact tiles overlap its inner skirt by at least one terrain tile.
 function horizon(i,j){
   const n=88,stride=4,startX=i*count-n*stride/2,startZ=j*count-n*stride/2
   if(!far){
     const geo=new T.BufferGeometry(),indices=[]
     const a=new T.BufferAttribute(new Float32Array((n+1)**2*3),3)
     geo.setAttribute('position',a)
     for(let z=0;z<n;z++)for(let x=0;x<n;x++){
       const k=x+z*(n+1),c=k+n+2
       indices.push(k,c-1,c,k,c,k+1)
     }
     geo.setIndex(indices);far=new T.Mesh(geo,mat);far.frustumCulled=false
     scene.add(far)
   }
   const a=far.geometry.attributes.position
   far.visible=true
   for(let z=0;z<=n;z++)for(let x=0;x<=n;x++){
     const u=startX+x*stride,v=startZ+z*stride
     const skirt=max(abs(u-i*count),abs(v-j*count))
     const drop=skirt<37?max(0,37-skirt)*2.2+.26:.26
     a.setXYZ(x+(n+1)*z,u*spacing,u<1024?-80:elevation(u,v)-drop,v*spacing)
   }
   a.needsUpdate=true
 }
 function slot(i){return (i%width+width)%width}
 return function update(x,z){
   const ix=floor(x/tile),iz=floor(z/tile)
   if(mat){
     mat.uniforms.clock.value=performance.now()*.001
     mat.uniforms.mist.value=scene.fog?.density||.006
   }
   if(ix===lastX&&iz===lastZ)return
   lastX=ix;lastZ=iz
   if(far)far.visible=false
   // Each index in the rolling window is unique modulo width. Moving one
   // tile updates only its entering strip. Three culls by the fixed bounds.
   for(let j=iz-radius;j<=iz+radius;j++)for(let i=ix-radius;i<=ix+radius;i++){
     const k=slot(i)+width*slot(j)
     if(i>=-city&&i<city&&j>=-city&&j<city){
       if(pool[k])pool[k].visible=false
       continue
     }
     const mesh=pool[k]??(pool[k]=make())
     mesh.visible=true
     if(mesh.position.x!==i*tile||mesh.position.z!==j*tile)move(mesh,i,j)
   }
   if(distant&&mat&&x>6130&&x<21300&&abs(z)<7000)horizon(ix,iz)
 }
}

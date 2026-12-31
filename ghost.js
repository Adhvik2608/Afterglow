// The challenge car is a visual trace only. It never enters the grid,
// collision checks, lane planning or the draft/boost calculation.
import * as T from 'three'
import {makeCar} from './car.js'
import {pointTo,yaw,pitch,roll,clamp} from './circuit.js'

// Bake the same wing, bodywork and axle locations as the race cars into
// one indexed mesh. No texture lookup, skeleton or wheel draw per frame.
function silhouette(){
 const car=makeCar({hero:false,stage:13,color:0xff00ff})
 car.updateMatrixWorld(true)
 const positions=[],normals=[],kinds=[],indices=[]
 const temp=new T.Vector3(),materials=new Set()
 car.traverse(mesh=>{
   if(!mesh.isMesh)return
   const geo=mesh.geometry
   const {position,normal}=geo.attributes
   const offset=kinds.length
   const kind=mesh.parent!==car?2:mesh===car.children[0]?1:0
   for(let i=0;i<position.count;i++){
     temp.fromBufferAttribute(position,i).applyMatrix4(mesh.matrixWorld)
     positions.push(temp.x,temp.y,temp.z)
     temp.fromBufferAttribute(normal,i).transformDirection(mesh.matrixWorld)
     normals.push(temp.x,temp.y,temp.z)
     kinds.push(kind)
   }
   for(const index of geo.index.array)indices.push(index+offset)
   materials.add(mesh.material)
 })
 // makeCar shares its source geometry and tyre atlas with the fleet.
 // Only the discarded template's local materials belong to us.
 for(const material of materials)material.dispose()

 // A tapering pool of cyan light pins the car to the asphalt. This quad is
 // the first primitive in the same draw, underneath the translucent shell.
 const base=kinds.length
 positions.push(-1.56,.039,3.7,1.56,.039,3.7,1.56,.039,-3.7,-1.56,.039,-3.7)
 for(let i=0;i<4;i++){normals.push(0,1,0);kinds.push(-1)}
 indices.unshift(base,base+1,base+2,base,base+2,base+3)
 const geometry=new T.BufferGeometry()
 geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3))
 geometry.setAttribute('normal',new T.Float32BufferAttribute(normals,3))
 geometry.setAttribute('part',new T.Float32BufferAttribute(kinds,1))
 geometry.setIndex(indices)
 geometry.computeBoundingSphere()
 return geometry
}

const vertexShader=`
 attribute float part;
 uniform float fade;
 varying vec3 body;
 varying vec4 surface;
 void main(){
   body=position;
   vec4 view=modelViewMatrix*vec4(position,1.);
   vec3 n=normalMatrix*normal;
   float incidence=abs(dot(n,normalize(-view.xyz)));
   float rim=1.-clamp(incidence,0.,1.);
   float eye=length((modelViewMatrix*vec4(0.,.7,0.,1.)).xyz);
   surface=vec4(part,rim*rim,max(0.,normal.y),fade*smoothstep(3.,6.,eye));
   gl_Position=projectionMatrix*view;
 }`

const fragmentShader=`
 uniform float clock;
 varying vec3 body;
 varying vec4 surface;
 void main(){
   float part=surface.x;
   float power=surface.w;
   vec3 color;
   if(part<-.5){
     vec2 p=body.xz*vec2(.65,.28);
     float pool=max(0.,1.-dot(p,p));
     float flank=1.-smoothstep(.02,.15,abs(abs(body.x)-.80));
     color=vec3(.002,.65,.94);
     power*=pool*(.25*pool+.42*flank);
   }else{
     // Pixel-sized low pass suppresses scanline shimmer at distance.
     float line=body.y*22.-clock*.8;
     float width=fwidth(line);
     float bands=(1.-smoothstep(.08,.19,abs(fract(line)-.5)))*
                 (1.-smoothstep(.22,.56,width));
     float sweep=1.-smoothstep(0.,.1,abs(fract(body.y*.59-clock*.36)-.5));
     float edge=surface.y;
     float glint=.49*surface.z+.63*edge;
     if(part>1.5){
       vec2 wheel=body.yz-vec2(.365,body.z>0.?1.74:-1.77);
       float ring=1.-smoothstep(.005,.027,abs(length(wheel)-.236));
       glint+=.93*ring;
     }else if(part>.5){
       glint+=.23;
     }
     float light=glint+.49*bands+.55*sweep;
     color=mix(vec3(.002,.30,.57),vec3(.035,.93,1.),min(1.,light));
     color+=vec3(.48,.07,0.)*smoothstep(.82,1.45,light);
     power*=min(.63,.085+.18*glint+.24*edge+.21*bands+.15*sweep);
   }
   gl_FragColor=vec4(color,power);
   #include <colorspace_fragment>
 }`

export function createGhost(scene){
 let mesh=null
 function update(g,menu){
   const trace=g.ghost
   if(mesh)mesh.visible=false
   if(menu||!trace?.visible||g.p>16||!Number.isFinite(trace.s)||!Number.isFinite(trace.x))return
   // Unwrapped race distance avoids rendering a ghost one lap ahead/behind.
   // pointTo and yaw do their own wrapping for the start/finish seam.
   const gap=Math.abs(trace.s-g.s)
   if(gap>=125)return
   const side=Math.abs(trace.x-g.x)
   const proximity=clamp(Math.max((gap-3.1)/3.4,(side-1.45)/1.55),0,1)
   if(proximity<=0)return
   if(!mesh){
     const mat=new T.ShaderMaterial({
       uniforms:{clock:{value:0},fade:{value:0}},
       vertexShader,fragmentShader,transparent:true,depthWrite:false,toneMapped:false
     })
     mesh=new T.Mesh(silhouette(),mat)
     mesh.name='Challenge ghost'
     scene.add(mesh)
   }
   const u=mesh.material.uniforms
   u.fade.value=proximity*proximity*(3-2*proximity)*clamp((125-gap)/35,0,1)
   u.clock.value=g.time||0
   pointTo(mesh.position,trace.s,trace.x,.016)
   mesh.rotation.set(pitch(trace.s),yaw(trace.s),roll(trace.s),'YXZ')
   mesh.visible=true
 }
 return update
}

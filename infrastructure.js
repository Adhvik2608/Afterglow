// Pearl Keys. The deck, both T junctions and jump ramps share the same
// piecewise-linear grades for vehicle contact, walking and display.
import * as T from 'three'
const {abs,min,max,PI}=Math
const X=1716,Z=-4092,edge=8.9,top=8,base=.035
const jumpZ=-4352.4,launches=[1410,1674,1938],rises=[2.6,3.4,4.2]
// Blend the tangent of the local flat street into each launch plane.
// Both contact and the visible mesh use the same parabolic transition.
const ease=2
const ramps=launches.map((start,i)=>{
 const slope=rises[i]/20,join=start-base/slope
 return {index:i+1,start,end:start+20,z:jumpZ,width:6,slope,
   foot:join-ease,knee:join+ease,height:rises[i]+base}
})
function gradeAt(ramp,x){
 if(x>=ramp.knee)return base+ramp.slope*(x-ramp.start)
 return ramp.slope*(x-ramp.foot)**2/(4*ease)
}
export function jumpZone(x,z){
 if(abs(z-jumpZ)>3||x<ramps[0].foot||x>ramps[2].end)return null
 for(const ramp of ramps)if(x>=ramp.foot&&x<=ramp.end)return ramp
 return null
}
export const routeStops=[
 ['Eastwind Expressway',1318,-4089,PI/2,'Take the four-lane viaduct east over Pearl Keys.'],
 ['Beacon Tunnel',1719,-3987,0,'Drive north beneath the expressway through the amber portals.'],
 ['North Quay ramp',1581,-4217,PI,'Climb south and turn onto the elevated road at the T junction.'],
 ['Gantry Works',1449,-4216,0,'Keep left past the cones to clear the crane and scaffolding.'],
 ['Triple launch',1330,jumpZ,PI/2,'Line up east in the right lane for three progressively higher jumps.']
]
const express=x=>base+(top-base)*min(1,(365-abs(x))/85)
const spur=z=>base+(top-base)*(114-z)/(114-edge)
export function jumpLip(x,z){
 const r=jumpZone(x,z)
 return r&&x>=r.start?r.slope:0
}
export function routeHeight(x,z,previousY=0){
 const u=x-X,v=z-Z
 if(abs(u)>365||abs(v)>269)return null
 let y=null
 if(abs(v)<=edge)y=express(u)
 else if(abs(u+132)<=6&&v>=-114&&v<0||abs(u-132)<=6&&v<=114&&v>0)y=spur(abs(v))
 else if(abs(v)<=48&&abs(u)<=9.5)y=top
 else if(abs(z-jumpZ)<=3){
   const ramp=jumpZone(x,z)
   if(ramp)y=gradeAt(ramp,x)
 }
 // Crossing underneath must not pull a lower-level vehicle onto a bridge.
 return y!==null&&y<=previousY+.8?y:null
}

const asphalt=0x344159,white=0xeeeef2,steel=0x637793,slate=0x283447,coral=0xff551a,amber=0xffb92a,cyan=0x32f6fa
export function buildInfrastructure(scene,surfaces){
 const material=scene&&new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true})
 // Reuse the city's noise, light strip and climate. No extra texture fetch
 // or offscreen render pass is needed to prepare the reflective deck.
 const wet=scene?.userData.street
 if(wet)material.onBeforeCompile=shader=>{
   Object.assign(shader.uniforms,{grain:wet.grain,city:wet.city,weather:wet.climate,car:wet.driver})
   shader.vertexShader='varying vec3 worldPoint;\n'+shader.vertexShader.replace('#include <project_vertex>',`
    worldPoint=(modelMatrix*vec4(transformed,1.)).xyz;
    #include <project_vertex>
   `)
   shader.fragmentShader='varying vec3 worldPoint; uniform sampler2D grain,city; uniform vec3 weather; uniform vec4 car;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
     vec2 p=worldPoint.xz;
     vec3 area=cross(dFdx(worldPoint),dFdy(worldPoint));
     vec3 n=area*inversesqrt(max(1.e-14,dot(area,area)));
     float up=max(n.y,0.);
     float light=max(0.,dot(n,normalize(vec3(-.9,.68,-.4))));
     vec2 noise=texture2D(grain,p*.063).rg-.5;
     vec3 eye=normalize(cameraPosition-worldPoint);
     float sheen=up*weather.z*(1.-abs(eye.y));
     float line=smoothstep(.18,.56,max(outgoingLight.r,max(outgoingLight.g,outgoingLight.b)));
     vec2 uv=vec2(dot(p,vec2(.011,.07))+.35*eye.z+.014*noise.r,.2*eye.y+.05*noise.g);
     vec3 strip=texture2D(city,uv).rgb;
     vec2 d=p-car.xy;
     float along=dot(d,car.zw),side=dot(d,vec2(car.w,-car.z));
     float head=(1.-smoothstep(1.,3.2+.21*max(0.,along),abs(side)))*smoothstep(1.5,3.,along)*(1.-smoothstep(8.,23.,along));
     outgoingLight*=mix(.51+.33*light+weather.x*.83+weather.y*.3,1.,line)+noise.g*.24;
     outgoingLight+=(strip*(.24+noise.r*.19)+vec3(.02,.03,.055))*sheen*(1.-line);
     outgoingLight+=vec3(.06,.086,.12)*head*up*(1.+.47*noise.g);
     #include <opaque_fragment>
   `)
 }
 const rgb=new T.Color()
 let positions=[],colors=[],index=[]
 function quad(a,b,c,d,tint,light=1){
   const n=positions.length/3
   if(scene)rgb.setHex(tint).multiplyScalar(light)
   for(const p of [a,b,c,d]){
     positions.push(...p)
     if(scene)colors.push(rgb.r,rgb.g,rgb.b)
   }
   index.push(n,n+1,n+2,n,n+2,n+3)
 }
 function flush(cones=null){
   const geo=new T.BufferGeometry()
   geo.setAttribute('position',new T.Float32BufferAttribute(positions,3))
   geo.setIndex(index)
   if(cones){
     const end=cones[cones.length-1].end
     geo.userData.movableIndices=end/12*6
     surfaces.cones={items:cones,active:0,vertex:scene?geo.attributes.position:null,base:scene?geo.attributes.position.array.slice(0,end):null}
   }
   surfaces.addCore(geo,X,Z,0)
   if(scene){
     geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
     geo.computeBoundingSphere()
     const mesh=new T.Mesh(geo,material)
     mesh.position.set(X,0,Z);scene.add(mesh)
   }
   positions=[];colors=[];index=[]
 }
 function box(x,y,z,w,h,d,color){
   const l=x-w/2,r=x+w/2,a=z-d/2,b=z+d/2,t=y+h
   quad([l,t,a],[r,t,a],[r,t,b],[l,t,b],color)
   for(const e of [l,r])quad([e,y,a],[e,t,a],[e,t,b],[e,y,b],color,.76)
   for(const f of [a,b])quad([l,y,f],[r,y,f],[r,t,f],[l,t,f],color,.63)
   quad([l,y,a],[r,y,a],[r,y,b],[l,y,b],color,.35)
 }
 function ribbon(a,b,left,right,height,point,paint,dy=0){
   quad(point(a,left,height(a)+dy),point(a,right,height(a)+dy),
        point(b,right,height(b)+dy),point(b,left,height(b)+dy),paint)
 }
 function deck(a,b,half,height,point,main){
   const strip=(l,r,color,dy=0)=>ribbon(a,b,l,r,height,point,color,dy)
   strip(-half,half,asphalt);strip(-half,half,0x192334,-.64)
   strip(-.09,.09,amber,.022)
   for(const s of [-1,1]){
     const margin=s*(half-.38)
     strip(margin-.09,margin+.09,white,.022)
     if(main)for(let k=a;k<b;k+=10)ribbon(k,min(k+4.7,b),s*4.2-.08,s*4.2+.08,height,point,white,.023)
     const lip=s*half
     const junction=main&&abs(a+s*-132)<6.01&&abs(b+s*-132)<6.01
     const side=(low,high,color)=>quad(point(a,lip,height(a)+low),point(a,lip,height(a)+high),
       point(b,lip,height(b)+high),point(b,lip,height(b)+low),color)
     side(-.64,0,steel)
     if(!junction){
       side(0,.61,slate);side(.61,.72,s===1?amber:cyan)
     }
   }
 }
 const along=(x,z,y)=>[x,y,z]
 const cuts=[-365,-280,-208,-138,-126,-66,66,126,138,208,280,365]
 for(let i=1;i<cuts.length;i++){
   deck(cuts[i-1],cuts[i],edge,express,along,true)
   if(i===3||i===6||i===9||i===11)flush()
 }
 for(const s of [-1,1]){
   const spurPoint=(z,x,y)=>[132*s+x,y,s*z]
   deck(edge,114,6,spur,spurPoint,false)
   for(const d of [29,72])for(const f of [-1,1])box(132*s+f*5.5,0,d*s,.64,spur(d)-.61,1.4,steel)
   for(const x of [44,104,171,232,292]){
     const h=express(x)
     for(const f of [-1,1]){
       box(s*x,0,f*8.3,2.2,h-.65,.86,steel)
       box(s*x,h-.99,f*8.3,4.3,.28,1,cyan)
     }
   }
   // Arrows above each approach mark the elevated through lanes.
   const x=s*256
   for(const z of [-8.3,8.3])box(x,8,z,.27,6.4,.27,steel)
   box(x,13.4,0,.33,1,17,0x12716e)
   for(const z of [-6,-2,2,6]){
     const a=x-s*.18
     quad([a,13.52,z],[a,14.18,z-.76],[a,14.18,z+.76],[a,13.52,z],white)
   }
   flush()
 }
 // The rectangular road tunnel has an open east-west crossing at ground level.
 for(const s of [-1,1]){
   box(0,7.36,s*(48+edge)/2,19,.64,48-edge,asphalt)
   for(const f of [-1,1]){
     const x=9.15*f
     box(x,0,30*s,.7,7.36,36,steel)
     box(x-f*.37,1,30*s,.07,.29,36,cyan)
     for(let j=15;j<=48;j+=6){
       box(x-f*.44,0,j*s,.28,7.35,.41,slate)
       box(x-f*.6,2.1,j*s,.08,3,.29,amber)
       box(4.1*f,7.25,j*s,1.5,.12,.64,white)
     }
   }
   box(0,6.17,48*s,19,1.19,.75,slate)
   for(let x=-9;x<=9;x+=1.5){
     const z=s*48.39
     quad([x-.5,6.3,z],[x,7.21,z],[x+.64,7.21,z],[x+.14,6.3,z],amber)
   }
   box(0,6.04,48*s,18,.13,1.1,amber)
 }
 flush()
 // One closed lane at the temporary work zone. The west lane stays open.
 const lane=-264,cones=[]
 for(let i=0;i<19;i++){
   const z=-152-i*5.2,x=lane+max(.45,7.5-min(i,18-i)*1.39)
   const start=positions.length
   box(x,.03,z,.68,.1,.68,slate)
   for(let side=0;side<6;side++){
     const p=(k,y)=>[x+Math.cos(k*PI/3)*(.34-y*.295),y,z+Math.sin(k*PI/3)*(.34-y*.295)]
     for(const [a,b,color] of [[.13,.48,coral],[.48,.64,white],[.64,1.04,coral]])quad(p(side,a),p(side+1,a),p(side+1,b),p(side,b),color)
   }
   cones.push({x:x+X,z:z+Z,cx:x,cz:z,start,end:positions.length,moving:false})
 }
 for(let i=0;i<6;i++){
   const z=-180-8*i
   box(lane+2,0,z,.8,1.08,7.8,steel)
   for(let j=0;j<6;j++)box(lane+1.56,.49,z-3.1+j*1.22,.09,.43,.82,j%2?white:coral)
 }
 const brace=(x,a,y,b,h,w,color)=>quad([x,y,a],[x,y+w,a],[x,h+w,b],[x,h,b],color)
 for(const x of [-260,-255])for(let j=0;j<=5;j++)box(x,0,-185-6*j,.24,14,.24,steel)
 for(let k=0;k<4;k++){
   box(-257.5,k*3.5,-200,5.4,.16,30,0xb79776)
   for(let i=0;i<5;i++){
     const z=-185-6*i
     for(const x of [-260,-255]){
       brace(x,z,k*3.5,z-6,k*3.5+3.4,.14,amber)
       brace(x,z-6,k*3.5,z,k*3.5+3.4,.14,amber)
     }
   }
 }
 // Tower crane with a cantilevered lattice jib and a suspended load.
 for(const x of [-257,-254])for(const z of [-224,-221])box(x,0,z,.36,38,.36,amber)
 for(let j=0;j<12;j++){
   const y=j*3
   box(-255.5,y,-222.5,3.46,.18,3.46,amber)
   for(const x of [-257,-254])brace(x,-224,y,-221,y+3,.26,coral)
 }
 box(-255.5,35,-222,5.2,1.1,6,amber)
 box(-255.5,36,-219.5,3,3.2,3,0x436882)
 for(const y of [39,41.5])box(-255.5,y,-203,2.65,.39,61,amber)
 for(const x of [-256.6,-254.4])for(let j=0;j<20;j++){
   brace(x,-233+j*3,j%2?41.4:39.25,-230+j*3,j%2?39.25:41.4,.3,amber)
 }
 box(-255.5,36,-231,4,3,4.7,slate)
 box(-255.5,15,-187,.14,24,.14,slate)
 box(-255.5,13,-187,3.6,2.1,4.3,coral)
 flush(cones)
 for(let i=0;i<3;i++){
   const ramp=ramps[i],x=ramp.start-X,z=jumpZ-Z,grade=t=>gradeAt(ramp,ramp.start+t)
   const point=(t,v,y)=>[x+t,y,z+v]
   const foot=ramp.foot-ramp.start,knee=ramp.knee-ramp.start
   for(let k=0;k<=8;k++){
     const a=k===8?knee:foot+k*.5,b=k===8?20:foot+(k+1)*.5
     ribbon(a,b,-3,3,grade,point,slate)
     for(const s of [-1,1]){
       ribbon(a,b,s*3,s*2.62,grade,point,coral,.025)
       quad(point(a,s*3,0),point(b,s*3,0),point(b,s*3,grade(b)),point(a,s*3,grade(a)),steel)
     }
   }
   for(const s of [-1,1]){
     for(let d=2;d<=17;d+=4)quad(point(d,s*2.4,grade(d)+.032),point(d+1,s*2.4,grade(d+1)+.032),
        point(d+3,0,grade(d+3)+.032),point(d+2,0,grade(d+2)+.032),i===0?cyan:i===1?amber:coral)
   }
   quad(point(20,-3,0),point(20,3,0),point(20,3,grade(20)),point(20,-3,grade(20)),slate)
   flush()
 }
}

// Roadside details occupy only the outer strip of curb or the broad returns
// beside the original shops. Vehicle contacts share the placement data for hard roadside objects.
import * as T from 'three'
import {blockType,hash} from './exterior-grid.js'
import {kindAt} from './addresses.js'
import {streetPaint} from './street-paint.js'
const {cos,sin,PI,floor,abs}=Math
const white=0xffffff,iron=0x263449,brass=0xb77842,gold=0xffbf72,mint=0x60faea
const stride=11
function buildKits(tiles){
 const paint=new T.Color(),kits={}
 let solid,haze
 function start(){solid=[];haze=[]}
 function save(key){
   const a=new Float32Array(solid),b=new Float32Array(haze)
   kits[key]={a,b};start()
 }
 start()
 function quad(a,b,c,d,color,lit=0,key='plain',alpha=1){
   const out=alpha<1?haze:solid,t=tiles[key],p=paint.setHex(color)
   for(const [point,u,v] of [[a,t[0],t[1]],[b,t[2],t[1]],[c,t[2],t[3]],[d,t[0],t[3]]]){
     out.push(...point,u,v,p.r,p.g,p.b,lit,alpha,t[0]+t[2]-u)
   }
 }
 function panel(x,y,z,w,h,color,lit=0,key='plain',turn=0,alpha=1){
   const u=cos(turn)*w*.5,v=sin(turn)*w*.5,a=y-h*.5,b=y+h*.5
   quad([x-u,a,z-v],[x+u,a,z+v],[x+u,b,z+v],[x-u,b,z-v],color,lit,key,alpha)
 }
 function top(x,y,z,w,d,col,lit=0,key='plain',alpha=1){
   const a=x-w/2,b=x+w/2,l=z-d/2,r=z+d/2
   quad([a,y,l],[b,y,l],[b,y,r],[a,y,r],col,lit,key,alpha)
 }
 function box(x,y,z,w,h,d,col,lit=0){
   panel(x,y,z-d/2,w,h,col,lit);panel(x,y,z+d/2,w,h,col,lit)
   for(const s of [-1,1])panel(x+s*w*.5,y,z,d,h,col,lit,'plain',PI/2)
   top(x,y+h*.5,z,w,d,col,lit);top(x,y-h*.5,z,w,d,col,lit)
 }
 function taper(x,y,z,r,s,h,col,n=8,lit=0,alt=0){
   for(let j=0;j<n;j++){
     const a=j*2*PI/n,b=(j+1)*2*PI/n
     quad([x+r*cos(a),y,z+r*sin(a)],[x+r*cos(b),y,z+r*sin(b)],
       [x+s*cos(b),y+h,z+s*sin(b)],[x+s*cos(a),y+h,z+s*sin(a)],alt&&j%2?alt:col,lit)
   }
 }
 function pool(x,z,w,d,col=0x040a18,lit=0,alpha=.8){
   top(x,.018,z,w,d,col,lit,'halo',alpha)
 }
 // Rim-lit transit shelter, partially glazed sides and a separate roadside
 // timetable. The roof cantilevers over a full-height pedestrian passage.
 pool(0,.56,8.1,3.2);pool(0,.84,6.4,3.1,0x71dcff,.83,.17)
 for(const k of [-1,1]){
   box(k*2.32,1.31,0,.1,2.62,.12,iron)
   box(k*2.32,2.59,.63,.1,.11,1.45,iron)
   box(k*1.45,.224,.18,.13,.448,.295,iron)
   panel(k*1.45,1.45,0,1.64,2.12,white,0,'glass',0,.36)
   panel(k*2.32,1.44,.18,.33,2.18,white,0,'glass',PI/2,.43)
   panel(k*2.55,2.74,.64,1.69,.06,mint,1.2,'plain',PI/2)
 }
 box(0,2.69,.64,5.08,.18,1.69,iron)
 for(const k of [-1,1])panel(0,2.74,.64+k*.856,5.08,.05,mint,1.25)
 top(0,2.589,.71,4.17,.083,white,1.5)
 box(0,2.314,-.035,2.98,.43,.16,iron)
 for(const k of [-1,1])panel(0,2.31,-.035+k*.086,2.89,.393,white,1.16,'timetable')
 box(0,1.178,0,.95,1.65,.15,iron)
 for(const k of [-1,1])panel(0,1.176,.082*k,.886,1.558,white,.96,'transit')
 box(0,.452,.147,3.84,.07,.368,brass)
 top(0,.49,.147,3.84,.37,white,0,'bench')
 panel(0,.783,.104,3.84,.392,white,0,'bench')
 box(2.3,3.09,.012,.07,1,.07,iron)
 box(2.3,3.27,.31,.072,.808,.81,iron)
 for(const k of [-1,1])panel(2.3+.045*k,3.27,.31,.77,.77,white,1.2,'bus',PI/2)
 panel(2.36,3.27,.31,1.69,1.69,mint,1,'halo',PI/2,.14)
 save('bus')
 // Small pole banners, bronze finials and baskets of coastal flowers.
 for(let k=0;k<2;k++){
   const light=k?mint:gold
   pool(0,.13,1.5,1.36)
   taper(0,0,0,.168,.102,.56,iron)
   taper(0,.546,0,.101,.054,5.35,iron,6)
   taper(0,.46,0,.133,.133,.084,brass)
   taper(0,5.84,0,.123,.013,.25,light,7,1.3)
   for(const y of [2.94,5.72])box(0,y,.633,.07,.066,1.66,brass)
   panel(0,4.33,.806,1.31,2.71,white,.75,'banner'+(k%2),PI/2)
   panel(0,4.33,1.458,.027,2.71,light,1.16)
   {
     box(0,2.37,.365,.063,.072,.84,iron)
     for(const s of [-1,1])panel(s*.146,2.24,.68,.013,.285,brass)
     taper(0,1.89,.68,.218,.345,.249,0x924831,8)
     taper(0,2.115,.68,.35,.35,.044,gold,8,.83)
     for(let j=0;j<3;j++)panel(0,2.228,.68,1.23,.676,white,.29,'flowers',PI*j/3)
   }
   save('flag'+k)
 }
 // Fire plugs and a separate meter. The tops are closed even from a rooftop.
 pool(0,.02,1.04,.95)
 taper(0,0,0,.183,.151,.72,0xea3720)
 for(const y of [.082,.695])taper(0,y,0,.191,.191,.063,brass)
 taper(0,.752,0,.165,.005,.143,0xf45129)
 box(0,.89,0,.093,.062,.091,brass)
 for(const s of [-1,1])box(.172*s,.48,0,.121,.152,.178,0xba3226)
 save('hydrant')
 pool(0,.04,.94,.92)
 taper(0,0,0,.061,.055,1.22,0x728090,6)
 box(0,1.32,0,.31,.422,.205,iron)
 panel(0,1.34,.105,.23,.165,0x7be8cd,.66)
 box(0,1.549,0,.318,.042,.204,0x7996a5)
 save('meter')
 // Worn paint of a short stopping bay, with white end bars.
 for(const [k,col] of [[0,0xef4b31],[1,0xffb62e]]){
   panel(0,-.071,-.011,9.87,.134,col,.19,'paint')
   top(0,.012,.086,9.87,.178,col,.19,'paint')
   for(const s of [-1,1])top(4.69*s,.016,.079,.195,.183,white,.25)
   save('curb'+k)
 }
 // The shops' solid sidewall ends at d=20.5. Leave the existing service
 // door, grilles and sconce exposed to the left of this enameled mural.
 panel(0,1.552,0,4.09,2.455,iron,0,'plain',PI/2)
 panel(.012,1.552,0,3.966,2.34,white,.68,'mural',PI/2)
 box(.074,2.838,0,.16,.09,3.92,brass)
 top(.106,2.784,0,.085,3.78,gold,1.25)
 save('mural')
 // Two chairs, a scalloped parasol, a brass bistro table and a lit candle.
 for(let k=0;k<2;k++){
   const linen=k?0x168987:0xeb5327
   pool(0,0,4.74,3.28)
   pool(0,0,3.61,2.84,0xff8836,1,.22)
   taper(0,0,0,.238,.063,.11,iron)
   taper(0,.109,0,.042,.033,2.682,brass,6)
   taper(0,.7,0,.534,.534,.075,brass)
   taper(0,.776,0,.538,0,0,0xe7c39b)
   taper(0,2.296,0,1.47,.104,.49,linen,12,.13,0xffe7b9)
   taper(0,2.153,0,1.47,1.47,.143,linen,12,.13,0xffe7b9)
   taper(0,2.79,0,.112,.005,.162,brass,6)
   for(let n=0;n<12;n++){
     const a=n*PI/6,x=1.436*cos(a),z=1.436*sin(a)
     taper(x,2.104,z,.015,.044,.088,gold,4,1.5)
     panel(x,2.148,z,.42,.425,gold,1.2,'halo',PI/2,.46)
   }
   taper(0,.78,-.26,.074,.062,.149,gold,6,1.3)
   panel(0,.89,-.26,.93,.93,gold,1.5,'halo',PI/2,.42)
   for(const s of [-1,1]){
     const x=s*.849
     box(x,.446,0,.464,.081,.491,brass)
     for(const m of [-1,1]){
       box(s*1.037,.461,m*.202,.049,.912,.042,iron)
       box(s*.665,.216,m*.202,.042,.422,.042,iron)
     }
     panel(s*1.036,.791,0,.51,.299,white,0,'bench',PI/2)
     taper(s*.324,.778,.1,.045,.062,.095,white,6)
     taper(s*.324,.875,.1,.057,0,0,0x593830,6)
   }
   save('bistro'+k)
 }
 // Retractable cloth on the side elevation beneath the existing brand blade.
 quad([.03,2.94,-2.12],[.03,2.94,2.12],[1.35,2.52,2.12],[1.35,2.52,-2.12],white,.15,'awning')
 panel(1.35,2.415,0,4.24,.217,white,.14,'awning',PI/2)
 box(.69,2.48,-1.985,1.37,.036,.044,iron)
 box(.69,2.48,1.985,1.37,.036,.044,iron)
 save('awning')
 return kits
}

// One frame per frontage. Depth is measured from the street centre. The
// unobstructed through lanes begin at d=11.75, except for the original shop
// apron where through traffic curves toward the road between s=51 and 81.
export function streetPlan(i,j){
 const list=[],zone=blockType(i,j),core=zone==='core'
 if(!core&&zone!=='downtown'&&zone!=='suburban')return list
 if(core&&(i===-3&&j<0||i<0&&j===2||i>0&&j>0))return list
 const kind=kindAt(i,j),n=hash(i,j)
 for(let side=0;side<4;side++){
   const dx=[1,-1,0,0][side],dz=[0,0,1,-1][side]
   const shop=!side&&kind>=0
   const y=core?(shop?.148:.15):.106
   const pick=(n>>>(side*6))&63
   const start=i===0&&j===0&&side===0,across=i===-1&&j===0&&side===1
   function put(name,s,d=11.13,r=4){
     const x=i*132+(dx?dx>0?d:132-d:s),z=j*132+(dz?dz>0?d:132-d:s)
     list.push({name,x,y,z,dx,dz,r})
   }
   const urban=zone!=='suburban'
   if(shop&&kind===1&&core){
     put('mural',72.373,18.28)
     put('awning',72.375,18.28)
     put('bistro0',74.67,13.52)
     put('bistro1',56.62,15.28)
   }
   if(urban||pick%3===0){
     const s=across?70.3:shop?90.5:pick%2?62.4:69.6
     if(across||start||pick%4===0){
       put('bus',s,11.015,5)
       put('curb1',s,10.8,6)
     }
     if(urban){
       const flag=pick%2
       put('flag'+(start?0:flag),start?81.38:across?74.8:84.88,11.144,5)
       if(core||pick%3===0)put('flag'+(start?1:1-flag),38.9,11.144,5)
     }
   }
   put('hydrant',26.42)
   put('meter',105.83)
   if(urban)put('curb0',25.31,10.8,6)
 }
 return list
}

function batch(scene,cap,uniforms,alpha){
 const data=new Float32Array(cap*4*stride),ix=new Uint16Array(cap*6)
 const geometry=new T.BufferGeometry(),vertices=new T.InterleavedBuffer(data,stride)
 vertices.setUsage(T.DynamicDrawUsage)
 for(const [id,size,offset] of [['position',3,0],['uv',2,3],['tint',3,5],['mode',3,8]]){
   geometry.setAttribute(id,new T.InterleavedBufferAttribute(vertices,size,offset))
 }
 for(let k=0;k<cap;k++){
   const n=4*k
   ix.set([n,n+1,n+2,n,n+2,n+3],k*6)
 }
 geometry.setIndex(new T.BufferAttribute(ix,1))
 const mat=new T.ShaderMaterial({uniforms,transparent:alpha,depthWrite:!alpha,side:T.DoubleSide,
 vertexShader:`
   attribute vec3 tint;
   attribute vec3 mode;
   varying vec2 fx;varying vec3 tile;
   varying vec3 p,tone;
   void main(){
     p=position;tone=tint;fx=mode.xy;tile=vec3(uv,mode.z);
     gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
   }`,
 fragmentShader:`
   uniform sampler2D sheet;
   uniform vec3 fogTint,weather;uniform vec4 sun;
   uniform float density,reach;
   varying vec2 fx;varying vec3 tile;
   varying vec3 p,tone;
   void main(){
     vec4 tex=texture2D(sheet,gl_FrontFacing?tile.xy:tile.zy);
     float d=distance(cameraPosition,p);
     float visibility=smoothstep(.42,1.04,d)*(1.-smoothstep(reach*.75,reach,d));
     vec3 base=tex.rgb*tone;
     float day=weather.x,dusk=weather.y,wet=weather.z;
     float direct=smoothstep(-.02,.11,sun.y)*(1.-sun.w*.89);
     vec3 normal=normalize(cross(dFdx(p),dFdy(p)));
     float sunlight=max(0.,dot(normal,sun.xyz));
     vec3 shade=vec3(.43,.48,.65)+day*vec3(.22,.24,.2)+dusk*vec3(.34,.08,.01);
     shade*=.78+.26*normal.y+.09*normal.z;
     shade+=vec3(1.,.77,.53)*sunlight*.56*direct;
     vec3 col=mix(base*shade,base,min(1.,fx.x))+base*fx.x*(.19-.16*day);
     // A narrow wet sheen on metal, fabric and sheltered glass. Mask
     // emissive signs, halos and bulbs to keep their lettering readable.
     if(fx.x<.5 && wet>.05){
       vec3 eye=normalize(cameraPosition-p);
       float rim=1.-abs(dot(normal,eye));
       float reflection=max(0.,dot(reflect(-eye,normal),sun.xyz));
       reflection*=reflection;reflection*=reflection;reflection*=reflection;
       col*=1.-wet*.14;
       col+=wet*(vec3(.043,.071,.11)*rim*rim+vec3(.47,.37,.29)*reflection*reflection*direct);
     }
     float haze=1.-exp(-d*d*density*density);
     ${alpha?`
       gl_FragColor=vec4(col,tex.a*fx.y*(1.-haze)*visibility*(1.-.58*day*min(1.,fx.x)));
     `:`
       float noise=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
       if(tex.a<.38||visibility<noise)discard;
       gl_FragColor=vec4(mix(col,fogTint,haze),1.);
     `}
     #include <colorspace_fragment>
   }`})
 mat.forceSinglePass=true
 const mesh=new T.Mesh(geometry,mat)
 mesh.frustumCulled=false;mesh.visible=false
 if(alpha)mesh.userData.skipMirror=true
 else {mesh.layers.enable(1);mesh.layers.enable(2)}
 scene.add(mesh)
 let at=0
 function append(o,a){
   if(at+a.length>data.length)return
   data.set(a,at)
   const {dx,dz,x,y,z}=o
   for(let j=0;j<a.length;j+=stride){
     data[at]=x+dx*a[j+2]-dz*a[j]
     data[at+1]=y+a[j+1]
     data[at+2]=z+dz*a[j+2]+dx*a[j]
     at+=stride
   }
 }
 return {append,reset(){at=0},finish(){
   geometry.setDrawRange(0,at/stride*1.5);mesh.visible=at!==0
   if(at){vertices.clearUpdateRanges();vertices.addUpdateRange(0,at);vertices.needsUpdate=true}
 }}
}

export function streetScene(scene){
 const {tiles,map}=streetPaint(),kits=buildKits(tiles)
 const uniforms={sheet:{value:map},weather:{value:new T.Vector3()},sun:{value:new T.Vector4(-.84,.48,-.25,0)},fogTint:{value:scene.fog.color},density:{value:0},reach:{value:0}}
 const solids=batch(scene,6400,uniforms,false),haze=batch(scene,512,uniforms,true)
 const frustum=new T.Frustum(),clip=new T.Matrix4(),sphere=new T.Sphere()
 let ix,iz,slots=[],shown=0
 return function streets(g,camera,q){
   const p=camera.position,x=floor(p.x/132),z=floor(p.z/132)
   const limit=q.level===0||q.shed||q.memoryPressure?64:q.level===1?92:119
   uniforms.weather.value.set(g.day,g.sunset,g.wetness??g.rain)
   if(g.solar)uniforms.sun.value.set(g.solar.x,g.solar.y,g.solar.z,g.cloud??0)
   uniforms.density.value=scene.fog.density;uniforms.reach.value=limit
   frustum.setFromProjectionMatrix(clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
   let changed=false
   if(ix!==x||iz!==z){
     ix=x;iz=z;slots=[];changed=true
     for(let i=x-1;i<=x+1;i++)for(let j=z-1;j<=z+1;j++)slots.push(...streetPlan(i,j))
   }
   // Keep both GPU pools intact until a prop enters or leaves the frustum.
   for(const o of slots){
     const d=(o.x-p.x)**2+(o.z-p.z)**2
     sphere.center.set(o.x,2.1,o.z);sphere.radius=o.r
     const visible=d<(limit+o.r)**2&&frustum.intersectsSphere(sphere)
     if(visible!==o.visible){changed=true;o.visible=visible}
   }
   if(changed){
     shown=0;solids.reset();haze.reset()
     for(const o of slots)if(o.visible){
       const k=kits[o.name]
       solids.append(o,k.a);haze.append(o,k.b);shown++
     }
     solids.finish();haze.finish()
   }
   q.instances+=shown
 }
}

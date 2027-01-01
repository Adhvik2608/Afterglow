import {apron,benchX,benchDepth} from './terrace.js'
// Aurora Reach. A single instanced shell draws the street, glass banks,
// projecting canopies, lantern crowns and spires across the distant shore.
// Per-instance dimensions stay in metres so windows keep a consistent scale.
import * as T from 'three'
import {riverTowers,riverLand,nearRiverRoad} from './river-plan.js'
import {seeded} from './circuit.js'

function lobbyArt(){
 const page=document.createElement('canvas')
 page.width=page.height=512
 const c=page.getContext('2d'),random=seeded(67113)
 const brass='#dbaf72',cream='#fff4d7'
 function rect(x,y,w,h,col){c.fillStyle=col;c.fillRect(x,y,w,h)}
 const names=['RESIDENCES','ROASTERY','ATELIER','MOTORS','MARKET']
 for(let i=0;i<5;i++){
   const y=i*56,col=['#a4eeff','#ffd297','#ff9ac5','#ff7657','#69f4c2'][i]
   rect(0,y,512,56,'#0b192a')
   c.fillStyle=col;c.textAlign='center';c.font='900 36px Arial'
   c.fillText(names[i],256,y+41,320)
   for(let j=0;j<3;j++){
     rect(7,y+19+j*8,43+16*j,3,col);rect(462-j*16,y+19+j*8,43+16*j,3,col)
   }
 }
 // Back wall of a deep glazed atrium. Small random items on the shelves
 // break up the strip lights as the viewer moves relative to the glass.
 const g=c.createLinearGradient(0,280,0,512)
 g.addColorStop(0,'#1c1723');g.addColorStop(.22,'#bd7b4c');g.addColorStop(.87,'#452839');g.addColorStop(1,'#140f21')
 rect(0,280,512,232,g)
 for(let k=0;k<8;k++){
   const x=k*64
   rect(x,280,4,232,'#150f1d')
   if(k===2||k===5){
     rect(x+5,324,58,145,'#362b31');rect(x+12,332,44,126,'#845639')
     rect(x+14,339,39,110,'#2d1f2e')
     for(let j=0;j<5;j++)rect(x+30,344+j*18,5,12,cream)
   }else for(let j=0;j<3;j++){
     const y=376+j*35
     for(let t=0;t<8;t++){
       const h=random()*20+4
       rect(x+6+t*7,y-h,4,h,[brass,'#7cacaa',cream,'#5d4858'][random()*4|0])
     }
     rect(x+5,y,59,6,'#30201b');rect(x+6,y+5,57,2,'#f5bf76')
   }
   rect(x+28,281,2,38,'#342216')
   c.beginPath();c.arc(x+29,318,6,0,Math.PI*2);c.fillStyle=cream;c.fill()
 }
 rect(0,466,512,3,brass)
 for(const x of [0,323]){
   rect(x,433,186,79,'#614036')
   for(let j=0;j<25;j++)rect(x+6+j*7,438,3,71,'#2e2132')
   rect(x,426,188,9,'#f1c27d')
 }
 const map=new T.CanvasTexture(page);map.colorSpace=T.SRGBColorSpace;map.anisotropy=2
 return map
}

const vertexShader=`
 attribute vec4 facade;
 varying vec3 size,local,world,N,E;
 varying vec4 data;
 varying float front;
 void main(){
   mat3 basis=mat3(instanceMatrix);
   size=vec3(length(basis[0]),length(basis[1]),length(basis[2]));
   vec3 p=position;
   if(facade.y==4.)p.xz*=mix(1.,.16,p.y+.5);
   world=(instanceMatrix*vec4(p,1.)).xyz;
   N=normalize(basis*normal);
   E=normalize(basis[0]);
   front=normal.z;
   data=facade;
   local=position*size;
   gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
 }`
const fragmentShader=`
 varying vec3 size,local,world,N,E;
 varying vec4 data;
 varying float front;
 uniform sampler2D art;
 uniform vec3 weather,fogTint,skySun;uniform vec4 skyAir;
 uniform float tick,limit;
 float rnd(vec2 p){
    vec3 q=fract(p.xyx*vec3(.1031,.1030,.0973));
    q+=dot(q,q.yzx+33.33);
    return fract((q.x+q.y)*q.z);
 }
 float narrow(float x,float r,float aa){
   return (1.-smoothstep(max(0.,r-aa),r+aa,abs(x)))*min(1.,r/aa);
 }
 void main(){
   float day=weather.x,dusk=weather.y,rain=weather.z;
   float direct=(day+dusk)*(1.-.89*skyAir.x);
   float dark=.105+.895*skyAir.w;
   vec3 view=cameraPosition-world;
   float range=length(view);
   view/=max(.01,range);
   vec3 reflectDir=reflect(-view,N);
   float sun=dot(reflectDir,skySun);
   float rim=1.-abs(dot(view,N));
   float k=floor(data.x+.5),kind=floor(data.z+.5),seed=floor(data.w+.5),mode=floor(data.y+.5);
   float family=mod(seed,5.);
   float area=abs(front)>.5?size.x:size.z;
   float x=abs(front)>.5?local.x:local.z;
   float y=local.y+size.y*.5-2.;
   float h=size.y-2.;
   vec2 aa=max(vec2(.001),fwidth(vec2(x,y))*.65);
   vec3 accent=k<1.?vec3(.16,.95,1.):k<2.?vec3(1.,.55,.16):k<3.?vec3(.85,.28,.56):
     k<4.?vec3(.73,.88,1.):k<5.?vec3(.17,1.,.67):vec3(.42,.36,1.);
   float east=smoothstep(9250.,9900.,world.x);
   float region=clamp(floor((world.z+6550.)/2620.),0.,4.);
   vec3 district=region<1.?vec3(.42,.82,1.):region<2.?vec3(1.,.28,.41):
     region<3.?vec3(.25,1.,.84):region<4.?vec3(.75,.49,1.):vec3(1.,.57,.18);
   accent=mix(accent,district,.62*east);
   float neighborhood=floor((world.x-6611.)/2818.);
   if(east>.5)family=mod(floor(seed*.25)+neighborhood+region,5.);
   vec3 key=vec3(1.,.76,.49);
   float slope=clamp(.36+.23*N.z-.38*N.x+.42*N.y,0.,1.);
   vec3 stone=vec3(.062,.079,.106)*(.45+slope)+day*vec3(.18,.21,.25)+accent*.025;
   vec3 sky=mix(vec3(.026,.085,.17),vec3(.21,.47,.72),day);
   sky=mix(sky,vec3(.39,.16,.145),dusk);
   sky=mix(sky,vec3(.075,.149,.217),rain*.56);
   vec3 glass=mix(vec3(.012,.03,.063),sky,.24+.44*rim+.2*reflectDir.y);
   vec3 col=stone;
   if(mode<.5&&abs(N.y)<.5){
     float edge=.5*area-abs(x);
     float pitch=family<1.?3.2:family<2.?4.1:3.62;
     pitch+=east*(region==4.?.81:region==0.?-.33:.0);
     float cols=ceil(area/((family<2.?2.26:3.29)+east*(region==0.?-.42:region==3.?.75:0.)));
     vec2 stepSize=vec2(area/cols,pitch);
     vec2 grid=vec2(x+area*.5,y-5.3)/stepSize;
     vec2 cell=floor(grid);
     vec2 pane=(fract(grid)-.5)*stepSize;
     float group=rnd(vec2(floor(cell.x*.34)+seed,cell.y));
     float room=rnd(cell+seed);
     float bank=rnd(vec2(cell.y,seed));
     float light=smoothstep(.54,.74,.23*bank+.42*group+.35*room);
     vec3 warmth=mix(vec3(1.,.61,.32),vec3(.56,.85,1.),step(.61,group));
     float blind=smoothstep(-.32,.24,room+pane.y*.65-.35);
     float lamp=narrow(pane.y-.68,.091,aa.y)*narrow(pane.x,.73,aa.x);
     // A reflected skyline turns with the observer. Its thin, pale edges
     // are deliberately softer than the physical mullions in the foreground.
     float skyline=dot(reflectDir.xz,vec2(.8,-.61))*19.+seed;
     float tower=rnd(vec2(floor(skyline),1.));
     float shade=1.-smoothstep(.16,.29,reflectDir.y-.41*tower+.1);
     glass*=1.-shade*.43;
     glass+=accent*.014+key*(.006*room+.025*bank);
     glass+=sky*.19*narrow(fract(skyline)-.04,.034,.055)*shade;
     glass+=warmth*light*(.065+.18*blind+.73*lamp)*(.28+dark*.84);
     glass+=direct*key*(pow(max(0.,sun),124.)*.7+.013)*(.3+.53*bank);
     float crossbar=narrow(pane.y-pitch*.22,.053,aa.y);
     float slab=narrow(pitch*.5-abs(pane.y),family==1.?.52:.234,aa.y);
     float post=narrow(stepSize.x*.5-abs(pane.x),family==3.?.19:.087,aa.x);
     float frame=max(max(slab,post),crossbar*.76);
     col=mix(glass,stone*.45+.023*accent,frame);
     float trim=narrow(pitch*.5-abs(pane.y)-.338,.038,aa.y);
     float fin=narrow(stepSize.x*.5-abs(pane.x)-.16,.034,aa.x);
     col+=stone*(trim+fin)*.7;
     float band=1.-smoothstep(0.,1.,mod(cell.y+seed,6.));
     if(family==1.)col+=accent*trim*.61;
     else if(family==2.)col+=accent*fin*(.08+.42*bank);
     else if(family==4.)col+=accent*trim*band;
     // Offset crown lighting, sky lounges and corner fins distinguish
     // the silhouettes at night without adding distant window geometry.
     float crown=h-y;
     float trimLight=narrow(crown-1.16,.14,aa.y)+.38*narrow(crown-1.69,.07,aa.y);
     float floorGlow=narrow(pane.y-.84,.11,aa.y)*step(.89,rnd(vec2(cell.y,seed+9.)));
     float beacon=1.-smoothstep(.12,.39+aa.x,abs(edge-.62));
     col+=accent*dark*(trimLight*.89+.29*floorGlow+beacon*(.11+.39*step(2.,family)));
     col+=accent*dark*.135*exp(-abs(crown-1.25)*.62);
     if(y<5.3){
       vec3 inside=vec3(.024,.017,.014);
       if(range<156.){
         // Trace one ray behind the glass onto floor, ceiling or shelves.
         float lateral=abs(front)>.5?dot(view,E):dot(view,cross(E,vec3(0.,1.,0.)));
         float t=4.6/max(.1,dot(view,N));
         float fy=y-view.y*t;
         vec2 back=vec2(fract((x-lateral*t)/10.+.5),.012+.43*clamp(fy/4.63,0.,1.));
         inside=texture2D(art,back).rgb*.77;
         if(fy>4.63||fy<0.){
           float dist=(y-(fy>4.63?4.63:0.))/view.y;
           float panel=fract((x-lateral*dist)*.38);
           float spot=narrow(panel-.5,.128,.042);
           inside=vec3(.055,.04,.046)+key*spot*(fy>4.63?.53:.065);
         }
       }
       float frameX=abs(fract(x/2.62+.5)-.5)*2.62;
       float rail=narrow(y-3.35,.079,aa.y);
       col=mix(inside,glass,.23+rim*.56);
       float mullion=narrow(frameX,.053,aa.x);
       if(front>.5&&abs(x)<1.56&&y<3.4){
         mullion=max(narrow(abs(x)-1.48,.089,aa.x),narrow(x,.032,aa.x));
         float pull=narrow(abs(x)-.29,.031,aa.x)*narrow(y-1.38,.44,aa.y);
         col+=key*pull*.85+accent*.034;
       }else if(abs(x)<1.62&&front>.5)mullion=0.;
       col=mix(col,stone*.61,max(rail,mullion));
       col+=accent*.74*narrow(y-3.42,.036,aa.y);
       if(y>4.62||y<.09||edge<.48)col=stone*.74;
       if(front>.5)col+=accent*.7*narrow(abs(x)-1.589,.047,aa.x);
     }else{
       float pilaster=narrow(edge-.39,.36,aa.x);
       col=mix(col,stone*.7,pilaster);
       float blade=narrow(edge-.4,.095,aa.x);
       if(family==0.)blade+=narrow(edge-1.68,.102,aa.x);
       col+=accent*blade*(.39+.55*dark);
       col+=accent*narrow(edge-.44,.95,aa.x)*.089*dark;
       col+=accent*(1.-smoothstep(.27,.82+aa.y,h-y))*.82;
     }
     col*=.67+.33*smoothstep(0.,4.,y);
   }else if(mode==1.){
     col=stone*.36;
     if(front>.5){
       vec2 uv=local.xy/size.xy+.5;
       col=texture2D(art,vec2(uv.x,1.-((kind+1.)*56.-uv.y*54.-1.)/512.)).rgb;
     }else if(N.y<-.5)col+=key*(.085+.79*narrow(local.z,.12,aa.x));
     else col+=accent*.23;
   }else if(mode==2.){
     col=accent*(.54+.49*dark);
   }else if(mode==3.){
     col=stone*.63;
   }else if(mode==4.){
     float bar=narrow(abs(fract(local.x*.34)-.5),.097,aa.x*.34);
     col=mix(glass,accent,.17+.34*bar+.35*(local.y/size.y+.5));
   }else if(mode==5.){
     float pulse=smoothstep(.89,.98,sin(tick*3.7+seed));
     col=vec3(.37,.015,.014)+vec3(1.,.34,.16)*pulse;
   }else if(mode==6.){
     col=stone+sky*.13;
     float stripe=narrow(fract(local.y*.38)-.5,.17,aa.y*.38);
     col+=accent*stripe*.55;
   }else if(mode==7.||mode==8.){
     // Thermal-cut paving, staggered half-slabs and two bronze inlays.
     vec2 stoneUV=local.xz/vec2(1.54,.91);
     stoneUV.x+=.5*mod(floor(stoneUV.y),2.);
     vec2 cell=floor(stoneUV),edge=abs(fract(stoneUV+.5)-.5);
     vec2 pix=max(vec2(.001),fwidth(local.xz)*.4);
     float seam=max(narrow(edge.x,.008,pix.x),narrow(edge.y,.012,pix.y));
     float dust=rnd(floor(local.xz*46.));
     vec3 slab=mix(vec3(.104,.124,.156),vec3(.178,.139,.103),step(.5,mod(seed,2.)));
     col=slab*(.76+.26*rnd(cell)+.09*dust-.44*seam)*(.82+.64*day-.17*rain);
     if(mode==7.){
       float entrance=1.-smoothstep(1.4,5.,abs(local.x));
       float spill=1.-smoothstep(-1.6,2.4,local.z);
       col+=accent*entrance*spill*.16*dark;
       col*=.63+.37*smoothstep(-2.5,-.6,local.z);
       col+=key*.32*narrow(local.z-2.23,.043,pix.y);
     }else col+=accent*.5*narrow(abs(local.x)-1.8,.036,pix.x);
     if(N.y<.5)col=stone*.76;
   }else if(mode==9.){
     float slat=N.y>.5?local.z:local.y;
     float gap=narrow(fract(slat*9.6)-.5,.047,max(.001,fwidth(slat)*4.8));
     float grain=sin(local.x*12.+slat*511.+1.5*sin(local.x*4.));
     col=vec3(.45,.17,.063)*(.66+.17*N.y+.29*day-.53*gap+.04*grain);
   }else if(mode==10.){
     col=stone*.89;
     col+=accent*dark*.26*(1.-smoothstep(.071,.28,abs(local.y-.17)));
     col+=accent*narrow(local.y-.17,.022,aa.y);
   }
   float d=range/limit;
   float haze=1.-exp(-d*d*(1.27+rain*.96)-range*range*.000124*pow(skyAir.y,6.));
   haze=max(haze,smoothstep(.84,1.,d));
   gl_FragColor=vec4(mix(col,fogTint,haze),1.);
   #include <colorspace_fragment>
 }`

// Narrow, folded fronds need no alpha cards. All trees share a single small
// silhouette; scale and rotation vary between adjacent tower entrances.
export function palmModel(){
 const positions=[],colors=[],indices=[],color=new T.Color()
 function quad(a,b,c,d,tint,shade){
   const start=positions.length/3
   color.setHex(tint).multiplyScalar(shade)
   positions.push(...a,...b,...c,...d)
   for(let i=0;i<4;i++)colors.push(color.r,color.g,color.b)
   indices.push(start,start+1,start+2,start,start+2,start+3)
 }
 const {sin,cos,PI}=Math
 function ring(k,h,r){
   const a=k*PI/3
   return [r*cos(a)+.53*h/8,h,r*sin(a)]
 }
 for(let k=0;k<6;k++){
   const shade=.76+.35*sin(k*PI/3)
   for(const [a,b,r,t,tint] of [[-1,.45,.3,.23,0x553f39],[.45,7.4,.218,.12,0x896043],[7.4,8,.22,.11,0x34391e]]){
     quad(ring(k,a,r),ring(k+1,a,r),ring(k+1,b,t),ring(k,b,t),tint,shade)
   }
 }
 for(let j=0;j<15;j++){
   const angle=j*2.4,s=sin(angle),c=cos(angle),length=2.26+(j%5)*.26
   const start=j%3===0?1.9:j%3===1?1.2:.45
   function leaf(t,w,h){
     return [.53+t*length*c+w*s,7.9+start*t+2.6*t-4.14*t*t+h,t*length*s-w*c]
   }
   for(let k=0;k<5;k++){
     const t=k/5,u=(k+1)/5,w=.052+.266*sin(PI*u)
     const shade=(.61+.24*s+.32*start)*(.82+.44*t)
     for(const side of [-1,1]){
       quad(leaf(t,0,0),leaf(u,0,0),leaf(u+.062,w*side,-.166),leaf(t+.018,w*side,-.088),side>0?0x438360:0x729657,shade)
     }
   }
 }
 const geometry=new T.BufferGeometry()
 geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3))
 geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 geometry.setIndex(indices)
 return geometry
}

export function riverTowersScene(scene){
 const uniforms={skyAir:scene.userData.street?.air??{value:new T.Vector4()},skySun:scene.userData.street?.sun??{value:new T.Vector3(-1,.22,-.4).normalize()},art:{value:lobbyArt()},weather:{value:new T.Vector3()},tick:{value:0},limit:{value:1030},fogTint:{value:scene.fog.color}}
 const mat=new T.ShaderMaterial({uniforms,vertexShader,fragmentShader})
 const capacity=3072
 const boxes=new T.InstancedMesh(new T.BoxGeometry(),mat,capacity)
 const facade=new T.InstancedBufferAttribute(new Float32Array(capacity*4),4)
 const palms=new T.InstancedMesh(palmModel(),new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true}),192)
 boxes.geometry.setAttribute('facade',facade)
 facade.setUsage(T.DynamicDrawUsage)
 for(const mesh of [boxes,palms]){
   mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
   mesh.frustumCulled=false
   mesh.count=0;mesh.visible=false;mesh.layers.enable(1);mesh.layers.enable(2);scene.add(mesh)
 }
 const matrix=new T.Matrix4(),frustum=new T.Frustum(),sphere=new T.Sphere(),probe={}
 const {abs,sin,cos,max,min}=Math
 let cx=-10000,cz=-10000,lots=[],tiers=new Uint8Array(0),invalid=true
 function raise(b,near,close,street){
   const {h,w,d,a,seed}=b,s=sin(a),c=cos(a)
   const style=(seed>>>12)%6,family=(seed>>>8)%5
   function box(x,y,z,width,height,depth,mode,across=0,along=0){
     if(boxes.count>=capacity)return
     matrix.set(c*width,0,s*depth,b.x+c*x+s*z,across,height,along,b.y+y,-s*width,0,c*depth,b.z-s*x+c*z,0,0,0,1)
     boxes.setMatrixAt(boxes.count,matrix)
     facade.setXYZW(boxes.count++,style,mode,b.kind,seed%1301)
   }
   box(0,h*.5-1,0,w,h+2,d,0)
   if(near){
     box(0,4.045,d*.5+1.22,9.26,1.07,2.64,1)
     box(0,3.504,d*.5+1.22,9.32,.079,2.685,2)
     for(const m of [-1,1]){
       box(m*1.61,1.74,d*.5,.165,3.61,.227,3)
       box(m*1.61,1.74,d*.5+.125,.058,3.47,.035,2)
       box(m*(w*.5-.44),2.52,d*.5,.79,5.18,.64,3)
     }
     if(close){
       const {ground,du,dv,end,rise}=apron(b,s,c)
       const front=d*.5
       if(end>5&&abs(ground)<.62){
         box(0,ground+2.5*dv-.048,front+2.5,w+.5,.22,5,7,(w+.5)*du,5*dv)
         if(end>5.6)box(0,ground+5*dv+rise*.5-.048,front+2.5+end*.5,4.02,.22,end-5,8,4.02*du,rise)
         if(street)for(const m of [-1,1]){
           // Keep a four-metre clear route to the lit double doors. The
           // bench sits outside the customers’ path along the window.
           const shrub=m*(3.65+((seed>>>9)%3)*.24),row=2.71+(seed%3)*.26
           const base=ground+du*shrub+dv*row+.068
           const v=front+row
           box(shrub,base+.288,v,1.82,.604,.876,10)
           box(shrub,base+.596,v,1.676,.049,.728,3)
           for(const k of [-1,0,1]){
             if(palms.count>=palms.instanceMatrix.count)break
             const u=shrub+.51*k,f=k===0?.146:.119
             matrix.makeRotationY(seed%7+k*1.84+m*.72).scale(treeScale.set(.173,f,.157))
             matrix.setPosition(b.x+u*c+v*s,b.y+base+.783-7.45*f,b.z-u*s+v*c)
             palms.setMatrixAt(palms.count++,matrix)
           }
           const seat=benchX(b,m)
           const offset=benchDepth(b)
           const sy=ground+du*seat+dv*offset+.067,sz=front+offset
           box(seat,sy+.472,sz,2.66,.104,.583,9)
           box(seat,sy+.81,sz-.241,2.66,.386,.09,9)
           for(const k of [-1,1]){
             box(seat+k*1.036,sy+.2,sz,.11,.46,.458,3)
             box(seat+k*1.036,sy+.677,sz-.312,.079,.57,.067,3)
           }
           box(seat,sy+.402,sz+.22,2.47,.032,.035,2)
         }
       }
       for(const m of [-1,1]){
         const u=m*(w*.5-2),v=d*.5+4.8,x=b.x+u*c+v*s,z=b.z-u*s+v*c
         if(nearRiverRoad(x,z,probe).edge<2.75||palms.count>=palms.instanceMatrix.count)continue
         const f=.8+((seed>>>4)+(m+1)*17)%43*.01
         matrix.makeRotationY((seed%72)*.087+m*.91).scale(treeScale.setScalar(f))
         matrix.setPosition(x,riverLand(x,z,-.92),z)
         palms.setMatrixAt(palms.count++,matrix)
       }
     }
   }
   const high=h>55
   if(high||near){
     box(0,h-.122,0,w+.45,.314,d+.45,2)
     box(0,h+.63,0,w*.77,1.35,d*.74,3)
   }
   if(!high)return
   const peak=3+min(16,.084*h)
   if(family===0){
     // Luminous pyramid and a narrow mast.
     box(0,h+1.3+peak*.68,0,w*.74,peak*1.4,d*.74,4)
   }else if(family===1||family===2){
     for(let k=0;k<3;k++){
       const height=peak*.36
       box(0,h+1.3+(k+.5)*height,0,w*(.7-k*.19),height,d*(.72-k*.18),6)
       box(0,h+1.3+(k+1)*height,0,w*(.72-k*.19),.29,d*(.73-k*.18),2)
     }
   }else{
     box(0,h+1.32+peak*.44,0,w*.51,.89*peak,d*.51,6)
     for(const k of [-1,1]){
       const crown=k<0?.63:1.2
       box(k*w*.306,h+1+peak*.5*crown,0,w*.114,peak*crown,d*.61,3)
       box(k*w*.306,h+1+peak*crown,0,w*.125,.58,d*.65,2)
     }
   }
   const spire=h+peak*1.41+1.9+(seed%16)
   box(0,(spire+h)*.5,0,.337,spire-h,.337,3)
   box(0,spire,0,.93,.91,.93,5)
 }
 const treeScale=new T.Vector3()
 return function update(g,camera,q){
   const p=camera.position
   const level=!q.level||q.shed||q.memoryPressure?0:q.level
   const prefs=q.options||{}
   const reach=min(camera.far-4,(level===0?738:level===1?944:1064)+(prefs.extension||0)*.65)
   boxes.visible=palms.visible=false
   if(p.x<6650-reach||p.x>20400+reach||abs(p.z)>6250+reach)return
   if(abs(cx-p.x)>52||abs(cz-p.z)>52){
     cx=p.x;cz=p.z
     lots=riverTowers(cx,cz,1192)
     tiers=new Uint8Array(lots.length);invalid=true
   }
   uniforms.limit.value=reach
   uniforms.weather.value.set(g.day,g.sunset,g.wetness??g.rain)
   if(!scene.userData.street)uniforms.skyAir.value.set(g.cloud||0,g.mist||0,g.rain,g.lampGain??(1-g.day))
   uniforms.tick.value=g.shared?.time??g.time
   palms.material.color.setRGB(.63+.49*g.day,.71+.39*g.day,.83+.16*g.day)
   frustum.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
   const foliage=(level===0?102:level===1?172:245)*[.4,.72,1][prefs.grass??2]
   // Only rebuild and upload a skyline if a visible plot changes LOD.
   // Time, light and weather remain independent shader uniforms.
   for(let i=0;i<lots.length;i++){
     const b=lots[i],d2=(p.x-b.x)**2+(p.z-b.z)**2
     let flags=0
     if(d2<=(reach+28)**2){
       sphere.center.set(b.x,b.y+b.h*.5,b.z)
       sphere.radius=max(33,b.h*.51+min(45,b.h*.42)+12)
       if(frustum.intersectsSphere(sphere))
         flags=1|(d2<255**2?2:0)|(d2<foliage*foliage?4:0)|(d2<(level?113:68)**2?8:0)
     }
     if(tiers[i]!==flags){tiers[i]=flags;invalid=true}
   }
   if(!invalid){
     boxes.visible=!!boxes.count;palms.visible=!!palms.count
     q.instances+=boxes.count+palms.count
     return
   }
   boxes.count=palms.count=0
   for(let i=0;i<lots.length;i++){
     const flags=tiers[i]
     if(flags)raise(lots[i],flags&2,flags&4,flags&8)
   }
   invalid=false
   function upload(attribute,count){
     attribute.clearUpdateRanges()
     attribute.addUpdateRange(0,count*attribute.itemSize)
     attribute.needsUpdate=true
   }
   for(const m of [boxes,palms])if(m.count){
     m.visible=true;upload(m.instanceMatrix,m.count)
     q.instances+=m.count
   }
   if(boxes.count)upload(facade,boxes.count)
 }
}

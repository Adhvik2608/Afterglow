import * as T from 'three'
import {heightAt} from './terrain.js'
// Three independent rings in a single batch. Material age and ballistic
// motion use simulation time, so paused frames cannot spawn extra particles.
const marks=192,mist=36,bits=28,localSlots=marks+mist+bits,total=localSlots+128
const {abs,min,max,sin,cos,hypot}=Math
const sat=x=>min(1,max(0,x))
export function contactFX(scene,g){
 const clock={value:0},cityClock={value:0}
 const mat=new T.ShaderMaterial({
  transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
  uniforms:{clock,cityClock},
  vertexShader:`
   uniform float clock,cityClock;
   varying vec2 coord;
   varying vec4 tint;
   varying float kind;
   void main(){
     // Columns store origin + start, vector + life, size + energy and color.
     vec4 origin=instanceMatrix[0],motion=instanceMatrix[1],params=instanceMatrix[2];
     float age=(params.w>=5.?cityClock:clock)-origin.w;
     kind=params.w;
     coord=position.xy*2.;
     tint=instanceMatrix[3];
     if(age<0.||age>=motion.w){gl_Position=vec4(2.,2.,2.,1.);return;}
     float t=age/motion.w;
     vec4 eye;
     if(kind>=5.){
       float flight=kind==5.?1.12:.67;
       float k=clamp(age/flight,0.,1.);
       vec3 p=origin.xyz;
       p.xz+=motion.xz*k*(2.-k);
       p.y+=(1.-k)*motion.y+k*(1.-k)*2.7;
       float a=params.z+k*7.;
       vec2 uv0=position.xy*params.xy;
       vec2 r=mat2(cos(a),sin(a),-sin(a),cos(a))*uv0;
       p+=vec3(r.x,r.y*(1.-k),r.y*k);
       eye=viewMatrix*vec4(p,1.);
       tint.a*=1.-smoothstep(.78,1.,t);
     }else if(kind<.5){
       vec3 lateral=normalize(vec3(-motion.z,0.,motion.x));
       vec3 world=origin.xyz+motion.xyz*uv.y+lateral*position.x*params.x;
       eye=viewMatrix*vec4(world,1.);
       tint.a*=1.-smoothstep(.52,1.,t);
     }else{
       vec3 p=origin.xyz+motion.xyz*age;
       if(kind>1.5)p.y-=4.905*age*age;
       if(kind>3.5){
         p.xz+=vec2(sin(age*17.+params.z),cos(age*13.+params.z))*age*.68;
         p.y+=age*age*2.34;
       }
       eye=viewMatrix*vec4(p,1.);
       if(kind<1.5){
         eye.xy+=position.xy*params.xy*(.45+1.6*t);
         tint.a*=smoothstep(0.,.16,t)*(1.-t)*(1.-t);
       }else{
         vec3 v=motion.xyz-vec3(0.,9.81*age,0.);
         vec2 u=(mat3(viewMatrix)*v).xy;
         vec2 axis=u/max(.01,length(u));
         if(kind>2.5){
           float a=params.z+age*13.;
           axis=vec2(cos(a),sin(a));
         }
         eye.xy+=axis*position.x*params.x+vec2(-axis.y,axis.x)*position.y*params.y;
         tint.a*=1.-smoothstep(.42,1.,t);
         if(p.y<origin.y-(kind>3.5?.75:.37))tint.a=0.;
       }
     }
     tint.a*=smoothstep(.48,1.55,-eye.z)*(1.-smoothstep(44.,84.,-eye.z));
     gl_Position=projectionMatrix*eye;
   }`,
  fragmentShader:`
   varying vec2 coord;
   varying vec4 tint;
   varying float kind;
   void main(){
     float a=tint.a;
     if(kind<.5){
       float x=abs(coord.x);
       a*=(1.-smoothstep(.68,1.,x))*(.82+.18*cos(19.*x));
     }else if(kind<1.5){
       float d=dot(coord,coord);
       float feather=1.-smoothstep(.02,.94,d);
       a*=feather*feather*smoothstep(-.42,.15,coord.y);
     }else if(kind<2.5)a*=(1.-abs(coord.y))*(.59+.41*coord.x);
     if(kind>3.5){
       float edge=abs(coord.y)+coord.x*coord.x;
       a*=1.-smoothstep(.67,1.,edge);
     }
     if(a<.003)discard;
     gl_FragColor=vec4(tint.rgb,a);
     #include <colorspace_fragment>
   }`
 })
 const mesh=new T.InstancedMesh(new T.PlaneGeometry(),mat,total)
 mesh.name='Tire contact and impacts';mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
 mesh.userData.skipMirror=true;mesh.frustumCulled=false;mesh.renderOrder=4;mesh.visible=false
 scene.add(mesh)
 const data=mesh.instanceMatrix.array
 data.fill(0)
 const last=new Float64Array(16)
 let trail=0,cloud=0,burst=0,expires=-1,previous=-1,hitTime=-1,vehicle,dirty=false,seed=542433
 let nextLeaf=-1
 let nextSpray=0,nextDebris=0,nextFumes=0,originX=g.x,originZ=g.z
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)>>>8)/16777216
 function put(slot,x,y,z,dx,dy,dz,life,w,h,phase,kind,red,green,blue,alpha){
   const i=slot*16
   data[i]=x;data[i+1]=y;data[i+2]=z;data[i+3]=clock.value
   data[i+4]=dx;data[i+5]=dy;data[i+6]=dz;data[i+7]=life
   data[i+8]=w;data[i+9]=h;data[i+10]=phase;data[i+11]=kind
   data[i+12]=red;data[i+13]=green;data[i+14]=blue;data[i+15]=alpha
   dirty=true;expires=max(expires,clock.value+life)
 }
 function fragments(hit,y,s,c,low){
   const strength=sat(hit.deltaV*.046)
   const n=low?4:5+Math.floor(16*strength)
   const vx=(s*g.speed+c*g.slide)*.12,vz=(s*g.slide-c*g.speed)*.12
   for(let i=0;i<n;i++){
     const along=(rand()-.5)*(3+9*strength),out=.5+rand()*(2+3*strength)
     const dx=vx+hit.nx*out-hit.nz*along,dz=vz+hit.nz*out+hit.nx*along
     const wood=hit.material==='wood'
     const glass=hit.glass&&i%3===0,chip=glass||wood||i%4===3&&strength>.32
     put(marks+mist+burst++%bits,hit.x,y+(glass?1.04:.28)+.19*rand(),hit.z,
       dx,.36+rand()*(1.54+1.96*strength),dz,.19+rand()*(chip?.55:.28),
       chip?.07:.074+rand()*.154,chip?.042:.027,rand()*6,chip?3:2,
       glass?.48:wood?.48:chip?.097:1.86,glass?.91:wood?.218:chip?.109:.42+.39*rand(),glass?1.17:wood?.061:chip?.141:.049,glass?.69:chip?.86:.96)
   }
 }
 let lastPublic=null,publicCount=0,publicEnd=0
 function sharedBits(){
   const city=g.shared,props=city?.props
   cityClock.value=city?.time||0
   if(lastPublic===props?.patches&&lastPublic!=null&&lastRevision===props.rev&&lastCell===props.cell?.join(','))return
   if(!props&&!lastPublic)return
   lastPublic=props?.patches;lastRevision=props?.rev;lastCell=props?.cell?.join(',')
   publicCount=0;publicEnd=0
   if(!lastPublic)return
   const before=expires
   for(let i=lastPublic.length-1;i>=0&&publicCount<128;i--){
     const e=lastPublic[i],leaf=e.id===19,wood=e.id===20
     const life=leaf?18:30
     if(city.time-e.at>=life)continue
     let seed=e.seq^e.seat
     const next=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)>>>8)/16777216
     for(let j=0;j<8&&publicCount<128;j++){
       const slot=localSlots+publicCount++
       const scatter=(next()-.5)*(1.3+e.strength*2),kick=next()*(1.2+e.strength*2.1)
       const dx=e.vx*kick-e.vz*scatter,dz=e.vz*kick+e.vx*scatter
       const y=leaf?heightAt(e.x+dx,e.z+dz):e.y
       const size=.066+next()*.123,hue=next()
       put(slot,e.x,y+.036,e.z,dx,leaf?.83:.46,dz,life,size,size*.6,next()*6,leaf?5:6,
         leaf?.08+.16*hue:wood?.42:.18+.28*hue,leaf?.22+.35*hue:wood?.16:.19+.25*hue,leaf?.038:wood?.042:.24+.22*hue,.92)
       data[slot*16+3]=e.at;publicEnd=max(publicEnd,e.at+life)
     }
   }
   expires=before
 }
 let lastRevision=-1,lastCell
 return function update(q){
   const t=g.time,car=g.vehicle,low=q.level===0||q.memoryPressure||q.shed
   const hidden=g.garage||g.room||g.photo||g.walking&&!g.shared||g.director?.active||g.wheelTrip
   if(hidden||car!==vehicle||t<previous||t-previous>.35||(g.x-originX)**2+(g.z-originZ)**2>24**2){
     if(expires>=0){data.fill(0,0,localSlots*16);dirty=true}
     expires=-1;last.fill(0);vehicle=car
     nextLeaf=nextSpray=nextDebris=nextFumes=t
   }
   originX=g.x;originZ=g.z;clock.value=t
   mesh.visible=false
   if(hidden){previous=t;hitTime=g.impact?.time??-1;return}
   if(t!==previous&&!g.airborne&&car&&!g.walking){
     const s=sin(g.a),c=cos(g.a),speed=hypot(g.speed,g.slide)
     const wet=g.surface==='Water'?1:sat(g.wetness??g.rain??0)
     const y=g.vehicleY??0,bike=car.shape==='bike'
     const spin=g.burnout||0
     const e=g.foliage
     if(e&&t-e.time<.084&&t>=nextLeaf&&speed>1.3&&!q.shed&&!q.memoryPressure){
       nextLeaf=t+(low?.105:.059)
       const n=low?3:4+Math.floor(e.strength*7)
       for(let j=0;j<n;j++){
         const fan=(rand()-.5)*(2.8+3.3*e.strength),kick=.32+rand()*Math.min(speed*.28,6.8)
         const size=.07+rand()*.105,light=rand()
         put(marks+mist+burst++%bits,e.x+rand()-.5,e.y-.11,e.z+rand()-.5,
           e.vx*kick-e.vz*fan,.67+rand()*2.44,e.vz*kick+e.vx*fan,.52+rand()*.46,
           size,size*.58,rand()*6,4,.064+light*.29,.17+.39*light,.015+.062*light,.96)
       }
     }
     // Short streaks originate at the compressed sill. Use the existing
     // fragment ring so one hard touchdown cannot expand the GPU budget.
     if(g.bottomAt>previous&&t-g.bottomAt<.14&&g.spark>0&&!g.stable&&!q.shed&&!g.loose&&g.surface!=='Water'){
       const power=sat(g.bottomSpeed*.16),n=low?4:7+Math.floor(8*power)
       for(let i=0;i<n;i++){
         const side=(g.bottomMask&5)&&(g.bottomMask&10)?(i%2?1:-1):g.sparkSide
         const r=side*car.track*(bike?.16:.39)
         const f=((g.bottomMask&(side<0?1:2)?1:0)-(g.frontShare??.5))*car.wheelbase*.76
         const back=-Math.sign(g.speed)*(1.4+rand()*3.6),out=side*(.35+rand()*2.3)
         const h=y+f*(g.roadPitch||0)+r*(g.roadBank||0)+.055
         put(marks+mist+burst++%bits,g.x+f*s+r*c,h,g.z-f*c+r*s,
           s*back+c*out,.32+rand()*(.8+power),s*out-c*back,.12+rand()*.19,
           .065+.14*rand(),.022,0,2,2.1,.45+.39*rand(),.08,.96)
       }
     }
     const spray=t>=nextSpray&&(speed>4||spin>.12||g.damage>.74)&&!g.stable&&!q.shed&&!q.memoryPressure
     if(spray)nextSpray=t+(low?.099:.047)
     for(let i=0;i<4;i++){
       const k=i*4,rear=i>1,side=i%2?1:-1
       const load=(g.wheelLoads?.[i]??0)/(car.mass*2.4525)
       if(load<.07||(g.unsupported&(1<<i))||(bike&&i%2)){last[k+3]=0;continue}
       const f=((rear?0:1)-(g.frontShare??.5))*car.wheelbase,r=bike?0:side*.5*car.track
       const x=g.x+s*f+c*r,z=g.z-c*f+s*r
       const h=y+(g.roadPitch||0)*f+(g.roadBank||0)*r+(g.tyres?.[i]||0)+.031
       if(!g.stable&&!q.shed&&t-g.landedAt<.2&&previous<g.landedAt&&(g.landingMask&(1<<i))&&g.landingSpeed>2){
         for(let k=0;k<(low?2:5);k++){
           const power=sat(g.landingSpeed/10)
           put(marks+cloud++%mist,x,h+.135,z,side*c*(1+rand()*2)-s*1.4,rand()*power*2.8,side*s*(1+rand()*2)+c*1.4,
            .28+rand()*.31,.45+power*.6,.32+power*.64,rand()*6,1,.68,.72,.74,.12+.23*power)
         }
       }
       const slip=abs(g.wheelSlip?.[i]||0)
       const slipHeat=max((slip-.103)*3.4,rear?(g.spin||0)*1.37:0,
          rear?(g.handPressure||0)*.92:0,(g.lockAmount||0)*1.34)
       const heat=max(rear?spin:0,sat(slipHeat)*sat(speed/6))*min(1,load*1.23)
       const rubber=heat*(1-.88*wet)*(g.loose?.32:1)
       const dx=x-last[k],dz=z-last[k+2],dy=h-last[k+1],dist=dx*dx+dz*dz
       if(rubber<.085||dist>30||abs(dy)>.85)last[k+3]=0
       if(last[k+3]&&dist>(low?.56:.21)){
         put(trail++%marks,last[k],last[k+1],last[k+2],dx,dy,dz,low?2.1:4.8,
          bike?.143:.286,0,0,0,.009,.011,.014,.6*rubber)
         last[k+3]=0
       }
       if(!last[k+3]){
         last[k]=x;last[k+1]=h;last[k+2]=z;last[k+3]=+(rubber>=.085)
       }
       if(spray&&rear){
         const water=wet*sat((speed-6)/23)*sat(load*1.45)
         const dust=g.loose?(1-wet)*sat(speed*.042+spin)*(.44+.52*heat):0
         const amount=max(water,rubber,dust,.68*spin*(1-.75*wet))
         if(amount>.095){
           const drift=side*(.4+rand()*1.14),wind=.045*g.speed-1.23*spin
           const dirt=dust>water&&dust>rubber
           put(marks+cloud++%mist,x,h+.18,z,drift*c+wind*s,.52+rand()*.64+.64*spin,drift*s-wind*c,
             water>.15?.54:.84+.63*spin,1.44+rand()*.56+spin,1.09+rand()*.45+spin,0,1,
             dirt?.48:.54,dirt?.33:.59,dirt?.18:.65,amount*(water>.15?.33:.51+.13*spin))
           // A stationary line lock leaves a pair of rubber patches even
           // before the tires have rolled far enough to lay a skid segment.
           if(spin>.26&&rubber>.21&&speed<.5&&rand()<.12){
             put(trail++%marks,x-.14*s,h,z+.14*c,.28*s,0,-.28*c,5,bike?.15:.3,0,0,0,.011,.013,.016,.34*rubber)
           }
         }
       }
     }
     if(spray&&g.damage>.74&&!bike&&t>=nextFumes){
       const severe=sat((g.damage-.74)/.26)
       const side=(g.dents?.[0]||0)>(g.dents?.[1]||0)?-.52:.52
       const f=(g.frontShare??.5)<.48?-1.3:1.4
       const wind=.1*g.speed
       put(marks+cloud++%mist,g.x+s*f+c*side,y+.82+f*(g.roadPitch||0),g.z-c*f+s*side,
         s*wind+rand()-.5,1.2+rand(),-c*wind+rand()-.5,.95,1.02,1.2,0,1,.19,.21,.24,severe*.47)
       nextFumes=t+.12
     }
     const hit=g.impact
     if(hit&&hit.time!==hitTime&&t-hit.time<.16&&t>=nextDebris&&(g.spark>0||hit.material==='wood')&&!g.stable){
       hitTime=hit.time;nextDebris=t+.095
       fragments(hit,y,s,c,low)
     }
   }else if(g.airborne||g.walking){last.fill(0);hitTime=g.impact?.time??-1}
   const remote=g.remoteImpact
   if(remote){
     g.remoteImpact=null
     if(t-remote.time<.35&&remote.deltaV>4.2&&!g.stable&&(g.x-remote.x)**2+(g.z-remote.z)**2<95**2)
       fragments(remote,remote.y??heightAt(remote.x,remote.z),0,0,low)
   }
   previous=t
   sharedBits()
   mesh.count=localSlots+(cityClock.value<publicEnd?publicCount:0)
   if(t>=expires&&mesh.count===localSlots)return
   mesh.visible=true
   if(dirty){mesh.instanceMatrix.needsUpdate=true;dirty=false}
   q.instances=(q.instances||0)+mesh.count
 }
}

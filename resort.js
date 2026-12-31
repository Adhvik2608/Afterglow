// Additional interiors reuse the address, interaction desk, lighting, staff,
// collision tables and instanced furniture of the parent room. Only two hero
// displays and a moving lagoon view need their own GPU resources.
import * as T from 'three'
import {shell,vtx,frag} from './roam-cars.js'
import {lightStrip} from './coachwork.js'
const {PI,cos,sin,abs}=Math
const tau=2*PI
const brass=0xdba566,champagne=0xf9deac,ink=0x111b2d,stone=0x333243,plum=0x762049
const jade=0x087c76,velvet=0x164450,coral=0xff7767,ice=0x5effef
export function special(a){
 return a?.id<10000&&a.id%3===1?(a.kind===4?'Aurelia Resort':a.kind===3?'Vesper Collection':''):''
}
// The panorama is generated once on the first visit to a waterfront lounge.
function lagoon(){
 if(typeof document==='undefined')return new T.DataTexture(new Uint8Array([17,59,95,255]),1,1)
 const canvas=document.createElement('canvas'),w=canvas.width=1024,h=canvas.height=512,c=canvas.getContext('2d')
 let seed=731
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)>>>8)/16777216
 const sky=c.createLinearGradient(0,0,0,h)
 for(const [t,color] of [[0,'#151645'],[.17,'#6d4b92'],[.41,'#fa6b78'],[.55,'#ffc38b'],[.562,'#fe996f'],[.565,'#836694'],[.76,'#1d6185'],[1,'#132e54']])sky.addColorStop(t,color)
 c.fillStyle=sky;c.fillRect(0,0,w,h)
 const bloom=c.createRadialGradient(579,229,38,579,229,274)
 bloom.addColorStop(0,'#fff597');bloom.addColorStop(.39,'#ff97616e');bloom.addColorStop(1,'#ff534400')
 c.fillStyle=bloom;c.fillRect(0,0,w,287)
 c.fillStyle='#fff9cc';c.beginPath();c.arc(579,229,54,0,tau);c.fill()
 for(let i=0;i<128;i++){
   const x=rand()*w,y=rand()*130
   c.fillStyle='rgba(255,210,197,'+(.05+rand()*.65)+')';c.fillRect(x,y,1.7,1.7)
 }
 for(let j=0;j<13;j++){
   const x=rand()*w,y=49+rand()*180
   c.fillStyle='#ffa8ad16'
   for(let i=0;i<18;i++){
     c.beginPath();c.ellipse(x+rand()*88,y+rand()*11,31+rand()*74,1+rand()*3,-.06,0,tau);c.fill()
   }
 }
 for(let i=0;i<3;i++){
   c.fillStyle=['#a15883','#6a436a','#363962'][i];c.beginPath();c.moveTo(0,289)
   for(let x=0;x<=w;x+=4){
     const y=(.71+.23*sin(i*3+x*.022)+.14*sin(i*5+x*.047))*(1.22-i*.22)*abs(x-549)*.195
     c.lineTo(x,287-y)
   }
   c.lineTo(w,289);c.fill()
 }
 for(let i=0;i<58;i++){
   const x=rand()*(i<29?402:343)+(i<29?0:681),y=266-rand()*rand()*(x<360?111:68)
   c.fillStyle=i%3?'#202247':'#2e3056';c.fillRect(x,y,15,292-y)
   c.fillStyle='#f09589';c.fillRect(x,y,15,1.7)
   for(let z=y+6;z<287;z+=6){
     c.fillStyle=rand()>.6?'#72bef6':'#ffa487'
     if(rand()>.25)c.fillRect(x+3,z,6,1.7)
   }
 }
 for(let i=0;i<1900;i++){
   const y=rand(),x=rand()*w
   c.fillStyle=abs(x-579)<(18+y*62)*(.4+rand()*1.8)?'#ffbd866e':i%2?'#bb95cd63':'#15335969'
   c.fillRect(x,293+y*216,1+rand()*(7+y*36),.52+rand()*1.18)
 }
 for(let i=0;i<3;i++){
   const x=[302,778,864][i],y=[365,342,375][i],s=[1,.54,.79][i]
   c.save();c.translate(x,y);c.scale(s,s)
   c.fillStyle='#121e39';c.fillRect(0,-64,2,64)
   c.beginPath();c.moveTo(-36,0);c.lineTo(39,0);c.lineTo(31,8);c.lineTo(-23,8);c.closePath();c.fill()
   c.fillStyle='#ffe8cc';c.beginPath();c.moveTo(4,-60);c.lineTo(30,-6);c.lineTo(4,-6);c.closePath();c.fill()
   c.fillStyle='#f89982';c.beginPath();c.moveTo(-2,-53);c.lineTo(-31,-6);c.lineTo(-2,-6);c.closePath();c.fill();c.restore()
 }
 // Backlit palm silhouettes anchor both ends of the view.
 for(let j=0;j<4;j++){
   const x=[92,208,832,991][j],y=[38,145,99,18][j]
   c.fillStyle='#11152a';c.strokeStyle=c.fillStyle
   const lean=x>500?1:-1
   c.beginPath();c.moveTo(x,y);c.bezierCurveTo(x+55*lean,y+132,x+74*lean,410,x+93*lean,515)
   c.lineWidth=17;c.stroke()
   for(let k=0;k<12;k++){
     const dir=k%2?1:-1,l=85+rand()*137,rise=50+rand()*85,end=rand()*131-33
     c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(x+dir*.68*l,y-rise,x+dir*l,y+end)
     for(let n=22;n>=0;n--){
       const t=n/22,u=x+dir*l*(1.36*t-.36*t*t),v=y-2*rise*t*(1-t)+end*t*t
       c.lineTo(u+8*dir,v+28*sin(t*PI)+rand()*14);c.lineTo(u,v+9*sin(t*PI))
     }
     c.closePath();c.fill()
   }
 }
 const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=2
 return map
}
function backdrop(scene){
 const uniforms={image:{value:lagoon()},time:{value:0}}
 const mat=new T.ShaderMaterial({uniforms,vertexShader:`
  varying vec2 p;
  void main(){p=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
 `,fragmentShader:`
  varying vec2 p;uniform float time;uniform sampler2D image;
  void main(){
    vec2 q=p;
    float wave=sin(p.y*251.+time*2.1)+.57*sin(p.x*96.+p.y*619.-time*3.);
    q.x+=wave*.0032*(1.-smoothstep(.29,.431,p.y));
    vec3 col=texture2D(image,q).rgb;
    col+=vec3(.24,.084,.024)*max(0.,wave-.96)*(1.-smoothstep(.423,.431,p.y))*(1.-smoothstep(.03,.113,abs(p.x-.56)));
    gl_FragColor=vec4(col,1.);
    #include <colorspace_fragment>
  }`})
 const panel=new T.Mesh(new T.PlaneGeometry(5.27,3.11),mat)
 panel.position.set(-3.22,1.79,-4.762)
 scene.add(panel)
 return panel
}
function exhibit(scene,left,lights){
 const geo=shell(0,left?'arrow':'formula',left?26:20)
 geo.setAttribute('state',new T.InstancedBufferAttribute(new Float32Array(2),2))
 const uniforms={kit:{value:new T.Vector4(1,left?0:1,left?2:0,0)},motion:{value:new T.Vector4(0,0,0,1.446)},
   chassis:{value:new T.Vector3(.364,0,0)},buildings:{value:lights},weather:{value:new T.Vector4(.41,.08,0,.8)},day:{value:.41},heat:{value:0},wing:{value:0},damage:{value:0}}
 const mat=new T.ShaderMaterial({defines:{HERO:1},uniforms,side:T.DoubleSide,vertexShader:vtx,fragmentShader:frag})
 const model=new T.InstancedMesh(geo,mat,1)
 model.setColorAt(0,new T.Color(left?0xff4632:0x3edce3))
 model.frustumCulled=false;model.instanceMatrix.setUsage(T.DynamicDrawUsage)
 scene.add(model)
 return model
}
export function resort(scene){
 let mode=0,panorama=null,caldera=null,formula=null,lights=null
 const matrix=new T.Matrix4(),scale=new T.Vector3(),position=new T.Vector3(),yaw=new T.Quaternion(),axis=new T.Vector3(0,1,0)
 function hide(){
   mode=0
   if(caldera)caldera.visible=formula.visible=false
   if(panorama)panorama.visible=false
 }
 function rotate(mesh,x,z,size,angle){
   const m=matrix.compose(position.set(x,.193,z),yaw.setFromAxisAngle(axis,angle),scale.setScalar(size))
   mesh.setMatrixAt(0,m);mesh.instanceMatrix.needsUpdate=true
 }
 function update(t){
   if(mode===3){
     rotate(caldera,-3.11,-.04,.882,-2.37+t*.142)
     rotate(formula,3.79,.87,.734,2.6-t*.097)
   }else if(mode===4)panorama.material.uniforms.time.value=t
 }
 function setup(a,box,lit,round,bulb,solid,plant,pendant){
   hide()
   if(!special(a))return false
   mode=a.kind
   const showroom=mode===3,neon=showroom?ice:0xff807e
   // Inlaid stone floor, dark vaulted ceiling and brushed brass coffer.
   box(0,.002,0,11.89,.014,9.85,showroom?0x1b2637:0x2b2434)
   box(0,3.48,0,11.83,.054,9.82,ink)
   for(let i=-6;i<=6;i++)box(.87*i,.011,0,.007,.003,9.83,showroom?0x435069:0x846044)
   for(let i=-5;i<=5;i++)box(0,.011,.89*i,11.85,.003,.008,showroom?0x435069:0x846044)
   for(let j=-1;j<=1;j+=2){
     lit(j*5.47,3.434,0,.062,.031,9.41,neon)
     box(j*5.61,3.392,0,.11,.109,9.44,brass)
     lit(0,3.43,j*4.68,10.92,.042,.062,neon)
     box(j*.986,.016,2.14,.027,.007,5.26,brass)
     lit(j*1.021,.018,2.14,.009,.006,5.26,champagne)
     // Fluted wall panels frame the desk without covering its brand.
     for(let i=0;i<4;i++)box(1.32+j*(1.961+i*.119),1.82,-4.812,.058,3.22,.079,brass)
   }
   box(0,3.398,-4.75,11.82,.094,.15,brass)
   lit(0,3.307,-4.74,11.77,.031,.16,champagne)
   box(5.861,1.786,.127,.114,3.457,9.42,showroom?0x172330:0x263846)
   for(let j=-12;j<=12;j++)box(5.781,1.76,.35*j,.051,3.45,.041,j%3?brass:stone)
   if(showroom){
     if(!caldera){
       if(typeof document==='undefined')lights=new T.DataTexture(new Uint8Array([0,0,0,0]),1,1)
       else{
         const c=document.createElement('canvas');c.width=512;c.height=128
         lightStrip(c.getContext('2d'),c.width,c.height)
         lights=new T.CanvasTexture(c);lights.colorSpace=T.SRGBColorSpace;lights.wrapS=T.RepeatWrapping
       }
       caldera=exhibit(scene,true,lights);formula=exhibit(scene,false,lights)
     }
     caldera.visible=formula.visible=true
     for(let i=0;i<2;i++){
       const x=i?3.79:-3.11,z=i?.87:-.04,r=i?1.988:2.39,tint=i?ice:0xff6635
       solid(x,z,r*1.975,r*1.975)
       round(x,.082,z,2*r,.142,2*r,ink)
       round(x,.153,z,2*r-.15,.04,2*r-.15,0x41505e)
       round(x,.175,z,2*r-.38,.012,2*r-.38,0x202c41)
       round(x,.182,z,1.34*r,.008,1.34*r,0x131729)
       round(x,.186,z,1.09*r,.008,1.09*r,0x0b1021)
       for(let f=0;f<32;f++){
         const t=tau*f/32,s=sin(t),c=cos(t)
         lit(x+s*(r-.035),.143,z+c*(r-.035),r*.206,.047,.049,tint,t)
         lit(x+s*(r-.28),3.33,z+c*(r-.28),(r-.28)*.206,.043,.073,0xe9fbff,t)
         if(f%4===0)box(x+s*(r-.31),.187,z+c*(r-.31),.036,.012,.292,s>0?brass:champagne,t)
       }
       for(let j=0;j<5;j++){
         const zz=z+(j-2)*.461
         lit(x,3.41,zz,1.76-j*.074,.021,.056,tint)
       }
     }
     for(let i=0;i<7;i++)lit(5.688,1.735,-2.96+i*.964,.12,2.63,.056,i%2?ice:0xff8343,0,-.49)
     update(0)
     return true
   }
   if(!panorama)panorama=backdrop(scene)
   panorama.visible=true
   for(let j=-1;j<=1;j+=2){
     box(-3.22+j*2.62,1.79,-4.711,.085,3.18,.07,brass)
     box(-3.22,1.79+j*1.54,-4.711,5.3,.077,.07,brass)
     lit(-3.22,1.79+j*1.485,-4.706,5.18,.018,.074,champagne)
   }
   // Low crescent velvet seating, stepped brass foot rail, marble service
   // tables, stacked flutes and an overhead constellation of teardrops.
   const cx=-3.13,cz=-.4
   round(cx,.018,cz,5.21,.016,5.21,0x82545a)
   round(cx,.03,cz,5.034,.015,5.034,0x412e43)
   for(let j=-7;j<=7;j++){
     const a=PI+j*.166,s=sin(a),c=cos(a)
     const bx=cx+2.18*s,bz=cz+2.18*c
     box(bx,.23,bz,.417,.282,.945,ink,a)
     box(bx,.35,bz,.409,.044,.96,brass,a)
     box(bx,.459,bz,.412,.207,.925,plum,a)
     box(cx+2.602*s,.741,cz+2.602*c,.458,.806,.221,plum,a,-.144)
     lit(cx+2.679*s,1.145,cz+2.679*c,.459,.023,.045,coral,a)
     if(j%3===0)box(cx+2.278*s,.793,cz+2.278*c,.492,.473,.196,j%2?champagne:jade,a+.08,-.23,.16)
     if(j%2===0)solid(bx,bz,.763,.765)
   }
   function marble(x,z,r){
     solid(x,z,r,r)
     round(x,.041,z,r*.92,.013,r*.92,0x282035)
     round(x,.051,z,r*.766,.013,r*.766,0x161621)
     round(x,.105,z,r*.58,.099,r*.58,brass)
     round(x,.354,z,r*.33,.504,r*.33,velvet)
     round(x,.59,z,r,.085,r,brass)
     round(x,.638,z,r*.98,.038,r*.98,0xf3dfbb)
     for(let i=0;i<2;i++){
       const xx=x+.224*i-.1
       round(xx,.664,z,.103,.012,.103,brass)
       round(xx,.727,z,.018,.116,.018,brass)
       bulb(xx,.855,z,.13,.189,.136,i?0xf9986f:jade)
       round(xx,.963,z,.017,.158,.017,champagne,.31,.28)
     }
   }
   marble(cx,cz,1.48)
   solid(4.756,1.32,1.38,3.769)
   box(4.798,.241,1.32,1.445,.386,3.774,brass)
   for(let j=-1;j<=1;j++){
     box(4.773,.533,1.32+1.239*j,1.486,.266,1.221,jade)
     box(5.464,.88,1.32+j*1.239,.255,1.06,1.226,velvet)
     box(5.081,.908,1.32+j*1.239,.208,.527,.46,j?champagne:plum,0,.163,.312)
   }
   marble(3.31,.46,.86);marble(3.31,2.074,.86)
   plant(4.858,-1.25,2.05)
   plant(-1.34,-3.668,1.49)
   pendant(3.31,.46,.926);pendant(3.31,2.074,.93)
   round(cx,3.424,cz,2.64,.068,2.64,brass)
   for(let i=0;i<24;i++){
     const t=tau*i/24,r=i%2?1.171:.673,xx=cx+r*sin(t),zz=cz+r*cos(t)
     const h=.321+.491*(1+cos(t*2))*.5+.17*sin(i*2.1)
     round(xx,3.41-h*.5,zz,.015,h,.015,brass)
     bulb(xx,3.238-h,zz,.134,.365,.134,i%2?champagne:0xff9866)
     lit(xx,3.221-h,zz,.065,.394,.065,i%3?champagne:coral,t)
   }
   // A tall gilded sunburst on the feature wall.
   for(let i=0;i<44;i++){
     const t=tau*i/44,r=i%2?1:.809
     lit(5.612,1.962+cos(t)*r,1.361+sin(t)*r,.052,i%2?.732:.463,.033,i%2?0xffb771:coral,0,t)
   }
   update(0)
   return true
 }
 function dispose(){
   hide()
   if(panorama){
     scene.remove(panorama)
     panorama.material.uniforms.image.value.dispose();panorama.material.dispose();panorama.geometry.dispose()
     panorama=null
   }
   if(caldera){
     for(const m of [caldera,formula]){scene.remove(m);m.geometry.dispose();m.material.dispose();m.dispose()}
     lights.dispose();lights=null;caldera=formula=null
   }
 }
 return {setup,update,dispose,hide}
}

import * as T from 'three'
import {makeBoulevard} from './boulevard.js'
import {V,cityRoute,seeded,wrap} from './circuit.js'
const tau=Math.PI*2
export function buildHarbor(scene,roadMaterial,Batch,tex,radial,windowMap){
 const {L,pt,yaw,bend}=cityRoute,seed=seeded(80004)
 const sectors=[],N=48,lamps=[]
 const solid=new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true})
 const boule=makeBoulevard(scene,cityRoute)
 const pink=0xff317a,ice=0x8defff,amber=0xff8736,navy=0x142033,slate=0x42536b
 const logos=tex(1024,1024,(c,w,h)=>{
  c.fillStyle='#051126';c.fillRect(0,0,w,h)
  function text(s,x,y,f,b,clr='white'){
   c.save();c.translate(x,y);c.transform(1,0,-.18,1,0,0)
   c.font='400 '+f+'px "Archivo Black",Arial';c.fillStyle=clr;c.textAlign='center';c.fillText(s,0,0,b);c.restore()
  }
  for(let i=0;i<8;i++){
   c.save();c.translate(0,128*i)
   const col=['#47dfff','#ff4974','#ff9963','#72ecff','#9e7eff','#ffd29e','#ff4974','#75fded'][i]
   let g=c.createLinearGradient(0,0,1024,0);g.addColorStop(0,col+'3e');g.addColorStop(.5,'#080f21');g.addColorStop(1,col+'3e')
   c.fillStyle=g;c.fillRect(0,0,1024,128)
   c.shadowColor=col;c.shadowBlur=11;c.fillStyle=col;c.fillRect(0,1,1024,6);c.fillRect(0,120,1024,5)
   if(i<5){
     let str=['AFTERGLOW','V E S P E R','EAST  DOCKS','VESPER   BAY','CITY   HEIST'][i]
     text(str,512,97,94,785)
     for(let x of [0,866])for(let j=0;j<3;j++){c.save();c.translate(x+43+j*36,25);c.transform(1,0,-.33,1,0,0);c.fillStyle=col;c.fillRect(0,0,23,78);c.restore()}
   }else if(i<7){
    for(let j=0;j<10;j++){
     c.save();c.translate(j*102+51,64);if(i===6)c.scale(-1,1)
     c.fillStyle=col;c.beginPath();c.moveTo(-40,-47);c.lineTo(-4,-47);c.lineTo(40,0);c.lineTo(-4,47);c.lineTo(-40,47);c.lineTo(3,0);c.fill();c.restore()
    }
   }else{
    for(let j=0;j<4;j++){text('VESPER',130+j*256,92,64,218)}
   }c.restore()
  }
 })
 const markMat=new T.MeshBasicMaterial({side:T.DoubleSide,map:logos,vertexColors:true})
 const atlas=(b,a,q,r,t,n)=>b.quad(a,q,r,t,0xffffff,0,1,1-(n+1)/8+.004,1-n/8-.004)
 function pole(b,a,q,w,col){
   const dir=q.clone().sub(a).normalize(),side=V(0,1,0).cross(dir)
   if(side.length()<.35)side.set(1,0,0)
   side.normalize().multiplyScalar(w*.5)
   const out=side.clone().cross(dir)
   b.quad(a.clone().sub(side),a.clone().add(side),q.clone().add(side),q.clone().sub(side),col)
   b.quad(a.clone().sub(out),a.clone().add(out),q.clone().add(out),q.clone().sub(out),col)
 }
 function box(b,x,y,z,sz,sy,sd,col){
  const a=V(x-sz,y,z-sd),q=V(x+sz,y,z-sd),r=V(x+sz,y,z+sd),d=V(x-sz,y,z+sd),h=V(0,sy,0),u=a.clone().add(h),v=q.clone().add(h),w=r.clone().add(h),t=d.clone().add(h)
  const dark=new T.Color(col).multiplyScalar(.55)
  b.quad(a,q,v,u,col);b.quad(q,r,w,v,dark);b.quad(r,d,t,w,col);b.quad(d,a,u,t,dark);b.quad(u,v,w,t,col)
 }
 for(let k=0;k<N;k++){
  const group=new T.Group(),rad=L/N,mid=(k+.5)*rad,curb=new Batch(),paint=new Batch(),road=new Batch()
  const span=rad/24
  function strip(a,b,d,z,dx,y,col){curb.quad(pt(a,d,z),pt(b,d,z),pt(b,dx,y),pt(a,dx,y),col)}
  for(let j=0;j<24;j++){
   const a=k*rad+j*span,b=a+span,bridge=a>328&&a<639,port=a>1240&&a<1505,tunnel=a>1535&&a<1735
   road.quad(pt(a,-10),pt(a,10),pt(b,10),pt(b,-10),0xffffff,-10,10,a,b)
   for(let side of [-1,1]){
    const turn=bend(a+7),edge=turn*side<-.008
    let tint=bridge?ice:port?amber:tunnel?(j%6?0x734ff9:ice):side===1?pink:0x32dbfc
    let wall=bridge?.76:1.02
    strip(a,b,side*9.82,-.15,side*9.82,wall,j%2?0x192539:0x1c2a3f)
    strip(a,b,side*9.82,wall,side*10.35,wall,0x687a93)
    strip(a,b,side*9.80,wall-.12,side*9.80,wall-.034,tint)
    strip(a,b,side*9.8,.09,side*9.8,.14,0x8294ab)
    if(j%2===0)strip(a,a+.26,side*9.798,.27,side*9.798,.66,0x9ba9bd)
    if(j%6===0){
     const f=a+span*6
     let n=edge?(turn<0?6:5):((j/6+k)%3===0?1:0)
     const d=side*9.783,h=wall-.16
     if(side<0)atlas(paint,pt(a,d,.18),pt(f,d,.18),pt(f,d,h),pt(a,d,h),n)
     else atlas(paint,pt(f,d,.18),pt(a,d,.18),pt(a,d,h),pt(f,d,h),n)
    }
    if(!bridge)strip(a,b,10*side,.13,17*side,.13,0x2d4054)
    else{
     strip(a,b,10*side,.1,12*side,.1,0x1b263e);strip(a,b,11*side,1.36,11*side,1.44,0x50c4ee)
     if(j%2===0)pole(curb,pt(a,11*side,.13),pt(a,11*side,1.39),.12,0x6a8398)
    }
    if(tunnel){
     strip(a,b,side*10.3,.12,side*10.3,4.88,0x1a2235)
     strip(a,b,side*10.3,4.88,side*7.5,7.4,j%3?0x34405e:0x1a2038)
     strip(a,b,side*10.26,2.49,side*10.26,2.73,j%2===0?0xf856ae:0x833ffc)
     strip(a,b,side*10.27,3.56,side*10.27,3.62,0x7e94bd)
     strip(a,b,side*7.5,7.4,0,7.4,0x101b36)
     if(j%3===0)strip(a,b,side*6.3,7.35,side*.12,7.35,0xc1f8ff)
     if(j%6===0){pole(curb,pt(a,side*9.6,1.1),pt(a,side*9.6,5.48),.14,0x8dedff);lamps.push(pt(a,side*9.57,4))}
    }else if(j%12===0){
     const h=bridge?6.7:8.6
     pole(curb,pt(a,side*10.62,0),pt(a,side*10.62,h-1.1),.18,0x5f7491)
     pole(curb,pt(a,side*10.62,h-1.1),pt(a,side*8.2,h),.14,0x667b8b)
     pole(curb,pt(a,side*8.2,h),pt(a,side*5.65,h),.14,0xb4ddf8)
     pole(curb,pt(a,side*8.22,h-.086),pt(a,side*5.62,h-.086),.16,0xffffff)
     lamps.push(pt(a,side*6.91,h-.21))
    }
   }
  }
  group.add(road.mesh(roadMaterial),curb.mesh(solid),paint.mesh(markMat));sectors.push({group,mid});scene.add(group)
 }
 const props=new Batch(),promos=new Batch()
 for(let [s,n] of [[0,4],[94,0],[299,1],[651,3],[933,1],[1242,2],[1529,0],[1737,4],[2025,1],[2240,3]]){
  for(let v of [-10,10]){
    pole(props,pt(s,v,0),pt(s,v,8),.7,0x49627b)
    pole(props,pt(s-.37,v,.8),pt(s-.37,v,8),.12,n%2?ice:pink)
  }
  atlas(promos,pt(s,-10.4,5.65),pt(s,10.4,5.65),pt(s,10.4,8.21),pt(s,-10.4,8.21),n)
  for(let i=-8;i<=8;i+=4){lamps.push(pt(s,i,5.53));pole(props,pt(s,i-.91,5.55),pt(s,i+.91,5.55),.11,0xddffff)}
  if(s===0){
   for(let i=-2;i<=2;i++){let c=pt(s+1,i*.68,5.25);box(props,c.x,c.y-.49,c.z,.32,.93,.28,0x0b1424)}
  }
 }
 // Suspension span over the bay, paired lit pylons and main-cable hangers
 for(let s of [398,569]){
  pole(props,pt(s,-12,0),pt(s,12,0),1.6,0x374066)
  pole(props,pt(s,-11,26),pt(s,11,26),3,0xa3b6ce)
  pole(props,pt(s,-11,40.6),pt(s,11,40.6),2.3,0x6386a4)
  for(let r of [-1,1]){
   let a=pt(s,r*12.8,-3),b=pt(s,r*10,44)
   pole(props,a,b,2.5,0x52668c);pole(props,a.clone().add(V(-.2,0,-r*1.4)),b.clone().add(V(-.2,0,-r*1.4)),.31,ice)
   for(let j=1;j<=10;j++)for(let dir of [-1,1]){
     let base=pt(s+dir*(j*6.8+3),11.45*r,1.2)
     pole(props,pt(s,10.1*r,30+j*1.13),base,.111,j%2?0x7bdffa:0x627cad)
   }
  }
 }
 // Freight terminal, rail cranes and stacked containers.
 for(let i=0;i<34;i++){
   const side=i%2===0?-1:1,s=1255+Math.floor(i/2)*14
   for(let j=0;j<2+Math.sin(i*23)*1.7;j++){
    let base=pt(s,side*(18.6+j*.4),j*3+.1)
    box(props,base.x,base.y,base.z,5.6,2.82,3.1,[0x956334,0x165a6c,0x7e2441,0x1e3762,0x9b421e][(i+j)%5])
    for(let off of [-5.45,5.45])for(let a of [-3.15,3.15])pole(props,V(base.x+off,base.y,base.z+a),V(base.x+off,base.y+2.85,base.z+a),.12,0x97b4c6)
   }
 }
 for(let s of [1280,1350,1410,1490]){
  const a=pt(s,-32),b=pt(s,-32,39),c=pt(s+22,-6,27),d=pt(s-11,-45,27)
  pole(props,a,b,2.4,0xbb540e);pole(props,c,d,2.4,0xff6e14);pole(props,b,c,.19,0x6989ad);pole(props,b,d,.19,0x638ca7)
  box(props,b.x,25,b.z,4,5,4,0x576688);box(props,b.x,30,b.z,3,.34,3,0xfb9a32)
  const crane=c.clone();crane.y=15;pole(props,c,crane,.12,0x7184ab);box(props,c.x,13,c.z,.84,2,.84,amber)
 }
 // Crossing viaducts
 for(let s of [889,1502,1880]){
  for(let v of [-12,12])pole(props,pt(s,v,0),pt(s,v,8.7),1.6,0x425171)
  for(let y of [8.4,10.1])props.quad(pt(s-5,-39,y),pt(s-5,39,y),pt(s+5,39,y),pt(s+5,-39,y),0x16223b)
  for(let j of [-1,1]){
   props.quad(pt(s+5*j,-39,8.4),pt(s+5*j,39,8.4),pt(s+5*j,39,10.1),pt(s+5*j,-39,10.1),0x4f617e)
   pole(props,pt(s+5.1*j,-39,8.49),pt(s+5.1*j,39,8.49),.17,pink)
  }
  for(let x=-8;x<=8;x+=4)pole(props,pt(s-4,x,8.32),pt(s+4,x,8.32),.18,0xc2f5ff)
 }
 scene.add(props.mesh(solid),promos.mesh(markMat))
 const ferris=new Batch()
 for(let i=0;i<108;i++){
   let t=i*tau/108,c=i%5<2?0xff349d:0xb54cff
   const ring=(r,a,d=0)=>V(r*Math.cos(a),r*Math.sin(a),d)
   for(let d of [-1,1])for(let r of [24,25.4])ferris.quad(ring(r,t,d),ring(r,t+tau/108,d),ring(r+.33,t+tau/108,d),ring(r+.33,t,d),c)
   if(i%3===0){
    pole(ferris,ring(1,t),ring(25,t),.154,i%2?0x57d4ea:0x407f9c)
    let a=ring(26,t);box(ferris,a.x,a.y-1,a.z,1,2,1.12,0x90497a);box(ferris,a.x,a.y,a.z,1.02,.64,1.16,0xffe6df)
   }
 }
 const wheel=ferris.mesh(solid);wheel.position.set(-30,29,-204);wheel.rotation.y=-.41;scene.add(wheel)
 const foot=new Batch()
 for(let i of [-1,1])pole(foot,V(-30+i*9,0,-204),wheel.position,.82,0xb154b1)
 scene.add(foot.mesh(solid))
 const blocks=new Batch(),crowns=new Batch()
 const windows=windowMap()
 // Reject lots near the road, keeping the bay open to the north.
 for(let i=0;i<980;i++){
   let x=-194+seed()*987,z=-275+seed()*831,w=8+seed()*18,d=9+seed()*19
   if((z< -160&&x>35&&x<550)||(z<160&&z> -200&&x>565))continue
   let allowed=true
   for(let q of cityRoute.map)if((q.x-x)**2+(q.z-z)**2<(46+Math.max(w,d)*.51)**2){allowed=false;break}
   if(!allowed)continue
   let h=16+seed()**2*94
   const a=V(x,0,z),b=V(x+w,0,z),c=V(x+w,0,z+d),e=V(x,0,z+d)
   let lower=[a,b,c,e],col=[0x7887ac,0xdee7fe,0x9cb8da,0xffbc85][i%4]
   for(let j=0;j<4;j++){
    let m=lower[j],n=lower[(j+1)%4],u=m.clone(),v=n.clone();u.y=v.y=h
    blocks.quad(m,n,v,u,j%2?col:0x53649c,0,w/25,0,h/85)
    let r=u.clone(),s=v.clone();r.y=s.y=h-.67
    crowns.quad(r,s,v,u,[0x43a8e6,0x718dc2,0xaffaff,0xff3a89][i%4])
   }
   if(i%4===0){
    pole(crowns,V(x+w/2,h,z+d/2),V(x+w/2,h+13,z+d/2),.32,0x7e95b2)
    box(crowns,x+w/2,h+13,z+d/2,.41,.61,.41,pink)
   }
 }
 scene.add(blocks.mesh({map:windows}),crowns.mesh(solid))
 const waterMap=tex(512,256,(c,w,h)=>{
  c.fillStyle='#07182e';c.fillRect(0,0,w,h)
  for(let i=0;i<3100;i++){c.fillStyle=seed()<.7?'#103357':'#174c70';c.fillRect(w*seed(),h*seed(),seed()*12,.62)}
 })
 waterMap.repeat.set(46,62)
 const water=new T.Mesh(new T.PlaneGeometry(1800,1800),new T.MeshBasicMaterial({map:waterMap}));water.rotation.x=-Math.PI/2;water.position.set(261,-2.4,0);scene.add(water)
 // One emissive billboard batch for all LED rails and lamps.
 const geo=new T.InstancedBufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute([-.5,-.5,0,.5,-.5,0,.5,.5,0,-.5,.5,0],3));geo.setIndex([0,1,2,0,2,3])
 geo.setAttribute('a',new T.InstancedBufferAttribute(new Float32Array(lamps.flatMap(l=>l.toArray())),3));geo.instanceCount=lamps.length
 const glow=radial('#ffffff',3)
 const lights=new T.Mesh(geo,new T.ShaderMaterial({uniforms:{m:{value:glow}},vertexShader:`attribute vec3 a;varying vec2 uv0;varying float lum;void main(){
  vec4 v=modelViewMatrix*vec4(a,1.);uv0=position.xy+.5;lum=1.-smoothstep(40.,195.,-v.z);v.xy+=position.xy*vec2(14.,8.);v.z+=.35;
  gl_Position=projectionMatrix*v;
 }`,fragmentShader:`varying vec2 uv0;varying float lum;uniform sampler2D m;void main(){float a=texture2D(m,uv0).a;float s=max(0.,1.-abs(uv0.y-.5)*54.);gl_FragColor=vec4(.45,.8,1.,(.63*a+.34*s*(1.-abs(uv0.x-.5)*2.))*lum);}`,transparent:true,depthWrite:false,blending:T.AdditiveBlending}))
 lights.frustumCulled=false;scene.add(lights)
 return function update(s,time,quality){
  const x=wrap(s,L)
  for(let i=0;i<sectors.length;i++){
   let seg=sectors[i],ds=Math.abs(seg.mid-x)
   seg.group.visible=Math.min(ds,L-ds)<quality.distance+43
  }
  lights.visible=quality.floodlights!==false
  wheel.rotation.z=time*.029;waterMap.offset.y=time*.023;boule(s,quality.distance)
 }
}

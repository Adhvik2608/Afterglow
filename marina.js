// Vesper's waterfront landmarks. The sky is generated once per venue, all
// distant architecture lives in the dome. The near precinct uses one atlas.
import * as T from 'three'
import {V,pt,seeded,active,L,bend} from './circuit.js'
const TAU=Math.PI*2
export function horizon(g,w,h,bay){
 const r=seeded(7281)
 const bloom=(x,y,rx,ry,color)=>{
  g.save();g.translate(x,y);g.scale(rx,ry)
  const fill=g.createRadialGradient(0,0,0,0,0,1)
  fill.addColorStop(0,color);fill.addColorStop(.39,color+'64');fill.addColorStop(1,color+'00')
  g.fillStyle=fill;g.fillRect(-1,-1,2,2);g.restore()
 }
 g.globalCompositeOperation='lighter'
 for(let i=0;i<19;i++){
  let x=w*(i+r())/19,y=h*(.485-.064*r()),color=(i%3===0?'#5d1729':i%2?'#084262':'#151535')
  for(let k=-1;k<=1;k++)bloom(x+k*w,y,156,90,color)
 }
 g.globalCompositeOperation='source-over'
 if(!bay)return
 for(let layer=0;layer<2;layer++){
  const base=h*.525
  for(let x=0;x<w;){
   const ww=6+r()*24,ht=h*(.032+r()*.04+(r()**6)*.077)*(1-.29*layer),top=base-ht
   const wall=layer?'#0d1a32':'#1e3252'
   g.fillStyle=wall;g.fillRect(x,top,ww,ht)
   if(r()<.36){
    g.fillRect(x+ww*.18,top-5,ww*.64,6);g.fillRect(x+ww*.5,top-10,1,11)
    g.fillStyle='#ff5654';g.fillRect(x+ww*.5,top-10,1,1.4)
   }
   const key=r()<.31?'#e69969':r()>.53?'#b6f2ff':'#59b4dc'
   g.fillStyle=key
   for(let j=top+2;j<base;j+=3)for(let i=x+1;i<x+ww-1;i+=2.5){
    if(r()>.26)continue
    g.globalAlpha=r()*.72+.16;g.fillRect(i,j,1.75,1)
   }
   if(r()<.25){g.globalAlpha=.82;g.fillRect(x,top,ww,.9);g.fillRect(x+ww-1,top,.8,ht)}
   g.globalAlpha=1
   x+=ww+r()*5
  }
 }
}
function wheel(scene,Batch,skyline){
 const center=V(45,23,-91),segments=128,R=19,angle=-.59
 const b=new Batch()
 const polar=(r,i,z)=>V(Math.cos(i/segments*TAU)*r,Math.sin(i/segments*TAU)*r,z)
 const toBay=(u,v,z)=>V(u,v,z).applyAxisAngle(V(0,1,0),angle).add(center)
 for(const sign of [-1,1])for(const side of [-1,1]){
  const leg=(a,s,h)=>toBay(sign*(a+.44*s),h,side*(1.4+.28*a))
  skyline.quad(leg(0,1,0),leg(0,-1,0),leg(11,-1,-23),leg(11,1,-23),0x465672)
  skyline.quad(leg(0,1,.08),leg(0,.67,.08),leg(11,.67,-22.92),leg(11,1,-22.92),0x8ae2fe)
 }
 for(let i=0;i<segments;i++){
  const tint=new T.Color().setHSL(.47+.15*Math.sin((i+14)/segments*TAU*3),.98,.62)
  if(i%32<6)tint.set(0xff7458)
  const arc=(rad,half,d,color)=>b.quad(polar(rad-half,i,d),polar(rad+half,i,d),polar(rad+half,i+1,d),polar(rad-half,i+1,d),color)
  for(let d of [-.77,.77]){
   arc(R,.21,d,tint)
   arc(R-1.65,.115,d,0xa7dcff)
   arc(1.75,.17,d,tint)
   arc(.79,.79,d,0xd2f6ff)
   const delta=i%2?1:-1
   b.quad(polar(R-1.65,i,d),polar(R-1.65,i+.18,d),polar(R,i+.18+delta,d),polar(R,i+delta,d),tint)
   if(i%4===0)b.quad(polar(1.6,i,d),polar(1.6,i+.75,d),polar(R-1.65,i+.23,d),polar(R-1.65,i,d),i%8?0x516996:0xb8ffff)
  }
  if(i%4===0){
   // Glass capsules and the warm internal lighting run on the outer rail.
   const capsule=(r1,r2,z,color)=>b.quad(polar(r1,i-.95,z),polar(r2,i-.95,z),polar(r2,i+.95,z),polar(r1,i+.95,z),color)
   for(let d of [-1,1]){
    capsule(R-.17,R+1.28,d,0x111e38)
    capsule(R+.18,R+.89,d*1.02,0xff9c66)
    capsule(R+1.01,R+1.23,d*1.02,0xffebcd)
   }
   b.quad(polar(R+1.28,i-.95,-1),polar(R+1.28,i-.95,1),polar(R+1.28,i+.95,1),polar(R+1.28,i+.95,-1),0xf36c47)
  }
 }
 const mesh=b.mesh();mesh.position.copy(center);mesh.rotation.order='YXZ';mesh.rotation.y=angle
 scene.add(mesh)
 return mesh
}
// Trackside graphics and resort facades use a single mipmapped hoarding atlas.
function artwork(tex){
 return tex(1024,512,(g,w,h)=>{
  const grad=g.createLinearGradient(0,0,512,248)
  grad.addColorStop(0,'#08294a');grad.addColorStop(.77,'#20133c');grad.addColorStop(1,'#491930')
  g.fillStyle=grad;g.fillRect(0,0,512,256)
  const sun=g.createLinearGradient(0,14,0,246)
  sun.addColorStop(0,'#ffe695');sun.addColorStop(.53,'#ff6241');sun.addColorStop(1,'#f01166')
  g.fillStyle=sun;g.beginPath();g.arc(245,127,112,0,TAU);g.fill()
  g.fillStyle='#140d37'
  for(let j=102;j<250;j+=13)g.fillRect(128,j,232,(j-90)*.053)
  g.save();g.translate(256,129);g.transform(1,0,-.19,1,0,0)
  g.textAlign='center';g.font='900 76px Arial';g.lineWidth=11;g.strokeStyle='#12132b';g.strokeText('VESPER',0,11)
  g.fillStyle='#f9feff';g.fillText('VESPER',0,11)
  g.fillStyle='#120f28';g.fillRect(-103,22,206,35)
  g.font='900 27px Arial';g.fillStyle='#a4eaff';g.fillText('B A Y   G P',0,49);g.restore()
  g.fillStyle='#080f21';g.fillRect(512,0,512,256)
  for(let i=0;i<4;i++){
   const x=542+116*i
   g.beginPath();g.moveTo(x,36);g.lineTo(x+40,36);g.lineTo(x+96,128)
   g.lineTo(x+40,220);g.lineTo(x,220);g.lineTo(x+56,128)
   g.fillStyle=i%2?'#ffe3c4':'#ff5a23';g.fill()
  }
  for(let i=0;i<4;i++){
   const x=i*256
   g.fillStyle='#081529';g.fillRect(x,256,256,256)
   g.fillStyle=i===3?'#83fbff':'#e4efff';g.fillRect(x+7,263,242,242)
   g.fillStyle='#071424';g.fillRect(x+13,269,230,230)
   g.font='900 108px Arial';g.fillStyle='white';g.textAlign='center';g.fillText(['150','100','50','DRS'][i],x+128,425,210)
  }
 })
}
export function marina(scene,Batch,tex,skyline){
 const ferris=wheel(scene,Batch,skyline)
 const panels=new Batch()
 function board(s,d,bottom,w,h,index,slant=0){
  const u=index<2?index*.5:(index-2)*.25,v=index<2?.5:0,span=index<2?.5:.25
  const p=(a,y)=>pt(s+slant*a,d+a*w,bottom+h*y)
  panels.quad(p(-.5,0),p(.5,0),p(.5,1),p(-.5,1),0xffffff,u+.003,u+span-.003,v+.006,v+.494)
 }
 for(const s of [180,450,630,835,1060,1265,1545]){
  const side=bend(s,39)<0?-1:1
  for(let i=0;i<3;i++)board(s-150+50*i,-side*9.27,2.05,1.72,1.52,i+2,side*.37)
  board(s-26,-side*10.61,1.61,side*2.97,1.62,1,-1.66)
 }

 for(const zone of active.zones)board(L*zone[0],9.24,1.68,1.85,1.6,5,-.23)
 for(const s of [115,595,854,1178,1655]){
  const side=s===595||s===1178?-1:1
  const p=(a,y)=>pt(s+side*3.5*a,side*17.5+a*15,y)
  skyline.quad(p(-.55,4.76),p(.55,4.76),p(.55,13.19),p(-.55,13.19),0x192448)
  skyline.quad(p(-.55,13.19),p(.55,13.19),p(.55,13.36),p(-.55,13.36),0xff6d36)
  for(const d of [-.4,.4])skyline.quad(p(d,5),p(d+.023,5),p(d+.023,0),p(d,0),0x384760)
  board(s-.15,side*17.5,5.19,15,7.5,0,side*3.5)
 }
 const billboards=panels.mesh({map:artwork(tex)});scene.add(billboards)
 return function animate(stage,time){
  ferris.visible=stage<=10;billboards.visible=stage<=10
  if(ferris.visible)ferris.rotation.z=time*.029
 }
}

// Fixed coastal sights are part of the same culled block grid as the rest of
// the map. Local +Z is the front of the pier, beach club and service station.
import * as T from 'three'
import {glaze} from './building-finishes.js'
import {seeded} from './circuit.js'
const {sin,cos,PI}=Math,tau=PI*2
const v=(x,y,z)=>new T.Vector3(x,y,z)
const gold=0xffc068,aqua=0x57fdff,white=0xfff1dd,pink=0xff387f,coral=0xff4b30,indigo=0x1a2540,steel=0x577591
export const landmarkStyles={pier:1,carousel:1,cabin:1,strand:1,deco:2,service:1,summit:2}
export const CABINS=20
export function paintLandmarks(ctx,patch){
 const x=1536,r=seeded(6395)
 ctx.save()
 // Short paired panes in the curved hotels, between the ferry logo and
 // plain-color swatch. Both use the same glass mask as the tower windows.
 for(let i=0;i<2;i++){
   const ox=1410+i*63
   patch('balcony'+i,ox,920,63,34)
   const sky=ctx.createLinearGradient(0,920,0,954)
   sky.addColorStop(0,i?'#412c34':'#0f1a2c')
   sky.addColorStop(.33,i?'#ffdea5':'#324969')
   sky.addColorStop(1,i?'#834335':'#132136')
   ctx.fillStyle=sky;ctx.fillRect(ox,920,63,34)
   for(let k=0;k<3;k++){
     ctx.fillStyle='#13142a78';ctx.fillRect(ox+2+k*3,921,1.5,32)
     ctx.fillRect(ox+59-k*3,921,1.5,32)
   }
   glaze(ctx,ox+1,921,61,32)
   ctx.fillStyle='#102330';ctx.fillRect(ox+30,920,2,34)
   ctx.fillRect(ox,926,63,1)
   ctx.fillStyle='#a2b0b7';ctx.fillRect(ox+32,920,1,34)
   if(i){
     ctx.fillStyle='#ffe9b3';ctx.fillRect(ox+16,937,6,3)
     ctx.fillStyle='#2b2031';ctx.fillRect(ox+18,940,1,13)
   }
 }
 const labels=['STAR TIDE','THE PIER','DRIFT BAR','SUN CLUB','RESCUE  07','IRON SAND','MIRADOR','LUMINA','BISCAY','PALOMA','VOLT  88','MOTOR INN','MISTRAL','MIRAGE','SURF SHOP','FUEL  24H']
 const accents=['#ff7199','#5afaff','#ffcb64','#f7e9bb']
 for(let i=0;i<labels.length;i++){
  const y=i*48,col=accents[i%4],summit=i===12||i===13
  patch('mark'+i,x,y,256,48)
  ctx.fillStyle='#13182e'
  if(!summit){
   ctx.fillRect(x,y,256,48)
   ctx.strokeStyle=col;ctx.lineWidth=2
   ctx.strokeRect(x+4,y+4,248,40)
   for(const u of [x+10,x+246])for(const v of [y+9,y+39]){
     ctx.fillStyle='#a2978e';ctx.fillRect(u,v,1.45,1.45)
   }
   const sheen=ctx.createLinearGradient(0,y,0,y+48)
   sheen.addColorStop(0,'#a7e2ff36');sheen.addColorStop(.54,'#52659a03');sheen.addColorStop(1,'#03081770')
   ctx.fillStyle=sheen;ctx.fillRect(x+6,y+6,244,36)
   ctx.shadowColor=col;ctx.shadowBlur=4
  }else ctx.shadowBlur=0
  ctx.font=(i===10||i===14?'italic ':'')+'900 '+(summit?40:30)+'px Arial'
  ctx.textAlign='center';ctx.fillStyle=summit?'#fff7e1':col
  ctx.fillText(labels[i],x+128,y+(summit?39:35),228)
  ctx.shadowBlur=0
 }
 patch('planks',x,768,256,256)
 for(let i=0;i<32;i++){
  const y=768+i*8
  ctx.fillStyle=['#9a6243','#c0805a','#b37753','#d48f64','#b67248'][i%5]
  ctx.fillRect(x,y,256,8)
  for(let j=0;j<22;j++){
   ctx.fillStyle=r()>.55?'#4f312a33':'#ffe2bf28'
   ctx.fillRect(x+r()*224,y+1+r()*6,7+r()*23,.77)
  }
  ctx.fillStyle='#3c241f';ctx.fillRect(x,y,256,1)
  ctx.fillStyle='#ffe5aa77';ctx.fillRect(x,y+1,256,1)
  for(let k=0;k<3;k++){
   const u=x+8+(i*31%67)+83*k
   ctx.fillStyle='#543833';ctx.fillRect(u,y,1,8);ctx.fillRect(u+3,y+4,1.5,1.5)
  }
 }
 ctx.restore()
}
export function buildLandmark(name,style,{q,face,plane,cube,beam,soft,tree,deck,rock}){
 const label=(x,y,z,w,i)=>face(x-w/2,z,x+w/2,z,y,y+w*.1875,white,'mark'+i)
 const post=(x,z,y,h,c,w=.13)=>beam(x,y,z,x,h,z,w,c)
 function strand(a,b,height,z){
  const p=i=>v(a+(b-a)*i/16,height-1.4*sin(PI*i/16),z)
  for(let i=0;i<16;i++){
   const u=p(i),d=p(i+1),col=[pink,gold,aqua,white][i%4]
   beam(...u,...d,.06,indigo)
   cube(u.x-.13,z-.14,u.x+.13,z+.14,u.y-.36,.32,col)
   soft(u.x,u.y-.22,z,2.4,2.4,col)
  }
 }
 function pier(x,z,X,Z,y){
  const rows=Math.ceil((Z-z)/15),cols=Math.ceil((X-x)/17)
  for(let a=0;a<cols;a++)for(let b=0;b<rows;b++){
   const u=x+(X-x)*a/cols,d=z+(Z-z)*b/rows
   plane(u,d,u+(X-x)/cols,d+(Z-z)/rows,y,white,'planks')
   cube(u,d,u+.48,d+.48,-2,y+2,0x55372d)
  }
  for(let d of [z,Z])face(x,d,X,d,y-.65,y,0x784735)
  for(let u of [x,X])face(u,z,u,Z,y-.65,y,0x724b37)
 }
 function kiosk(x,z,k,c){
  cube(x-6,z-4,x+6,z+4,.22,4.9,c,white,'wall')
  cube(x-6.6,z-4.6,x+6.6,z+4.55,4.92,.5,c,indigo)
  label(x,5.43,z+4.15,11.4,k)
  face(x-4.7,z+4.1,x+4.7,z+4.1,1.4,4.25,white,'lobby0')
  for(const side of [-1,1])cube(x+side*3.16-1.84,z+4,x+side*3.16+1.84,z+5.2,1.36,.14,white)
  for(let i=0;i<12;i++){
   const u=x-5.4+.9*i
   q(v(u,4.9,z+4.4),v(u+.9,4.9,z+4.4),v(u+.9,3.92,z+6.2),v(u,3.92,z+6.2),i%2?c:white)
  }
  soft(x,5.9,z+4.6,15,4,c)
 }
 if(name==='pier'){
  pier(11,54,34,79,.19)
  pier(24,36,108,89,.26)
  pier(54,89,78,121.2,.21)
  for(let z of [42,55]){
   for(let d of [-1,1]){
    beam(66,31,z,66+d*16,.25,z,1.85,steel)
    beam(66,31,z+.12,66+d*16,.25,z+.12,.45,aqua)
   }
  }
  beam(66,31,40,66,31,57,2.1,white)
  soft(66,31,57,15,15,pink)
  for(let d of [-1,1]){
   const x=66+d*30
   kiosk(x,68,d===1?2:14,d===1?aqua:pink)
   for(let z of [89,105,120]){
    const a=66+d*11
    post(a,z,0,5,steel,.21);cube(a-.22,z-.22,a+.22,z+.22,5,.44,gold)
    soft(a,5,z,5,5,gold)
   }
   beam(66+d*11,1.1,89,66+d*11,1.1,120,.18,white)
  }
  for(let x of [26,52,80,106])post(x,80,.25,8,steel,.19)
  strand(26,52,8,80);strand(80,106,8,80)
  for(let x of [54,78])post(x,83,.25,8.2,pink,.38)
  label(66,4.53,83,24,0)
  soft(66,6.2,83.5,32,8,pink)
  for(let z of [37,88])for(let i=0;i<21;i++){
   const x=24+i*4
   if(z===88&&x>=54&&x<=78)continue
   post(x,z,.2,1.33,white)
   beam(x,1.33,z,x+4,1.33,z,.16,aqua)
  }
 }
 if(name==='carousel'){
  // The two rims and spokes are rigid. Gondolas use an independent upright
  // instance transform, so gravity keeps every car level as the rim turns.
  const p=(a,r,z)=>v(r*cos(a),r*sin(a),z)
  const spectrum=[pink,0xfa4164,gold,aqua,0x699bff,0xaa54ff]
  for(let k=0;k<80;k++){
   const a=k*tau/80,b=(k+1)*tau/80,c=spectrum[Math.floor(k/4)%6]
   for(const z of [-1.6,1.6]){
    for(let r of [5.2,21.5,24.8]){
     q(p(a,r,z),p(b,r,z),p(b,r+.44,z),p(a,r+.44,z),r===21.5?white:c)
    }
    if(k%2===0)beam(...p(a,2,z),...p(b,24.8,z),.149,c)
    if(k%4===0)beam(...p(a,5.2,z),...p(a+.31,21.5,z),.132,steel)
    if(k%2===1)beam(...p(a,21.6,z),...p(b,24.8,z),.17,white)
    q(p(a,.25,z),p(b,.25,z),p(b,4.7,z),p(a,4.7,z),k%2?pink:gold)
   }
   if(k%4===0)beam(...p(a,24.9,-1.6),...p(a,24.9,1.6),.31,white)
   if(k%2===0){
    const u=p(a,24.9,1.65)
    soft(u.x,u.y,u.z,4.4,4.4,c)
   }
  }
 }
 if(name==='cabin'){
  for(let s of [-1,1]){
   post(1.02*s,0,-2.53,0,steel,.12)
   beam(1.02*s,-.36,-1.13,1.02*s,-.36,1.13,.14,aqua)
  }
  cube(-1.51,-1.28,1.51,1.28,-.6,.28,gold)
  cube(-1.24,-1.13,1.24,1.13,-2.16,1.56,0x5cccf0,indigo,'lobby1')
  cube(-1.35,-1.16,1.35,1.16,-2.73,.6,pink)
 }
 if(name==='strand'){
  deck(0xffdfa3)
  pier(11,103,121,120,.18)
  for(let i=0;i<8;i++){
   const x=17+i*14
   tree(x,112,8+(i*17)%6,2)
   if(i%2===0)kiosk(x+6,24,14,coral)
  }
  // Rescue cabin on stilts and a short board ramp.
  const x=68,z=88
  for(let dx of [-3.2,3.2])for(let dz of [-2.3,2.3])post(x+dx,z+dz,0,3.2,0xffac68,.4)
  cube(62,84,74,94,3,.35,white)
  cube(63,84,73,91,3.35,2,0x49b7dc)
  cube(63,84,73,91,5.35,1.84,0x81cadd,indigo,'balcony0')
  for(let i=0;i<5;i++)post(63+i*2.5,91.1,5.3,7.3,white,.19)
  cube(61.7,83,74.3,92,7.2,.42,coral)
  label(68,3.43,91.16,9,4)
  post(73,85,7.5,12,steel)
  face(73,85,76,85,10.4,12,coral)
  q(v(62,3.3,91),v(62,3.3,94),v(52,.19,94),v(52,.19,91),white,'planks')
  for(let d of [91,94])beam(62,4.4,d,52,1.2,d,.13,white)
  // Volleyball courts and an outdoor weights area.
  for(let j=0;j<2;j++){
   const z=57+j*25
   for(let k of [-1,1]){
    const a=35+k*9
    post(a,z,.12,3.1,coral,.21)
    beam(a,.14,z-9,a,.14,z+9,.14,white)
    beam(26,.14,z+9*k,44,.14,z+9*k,.14,white)
   }
   for(let i=0;i<9;i++)beam(26,1.48+i*.18,z,44,1.48+i*.18,z,i===8?.11:.033,white)
   for(let i=0;i<61;i++)post(26+i*.3,z,1.48,2.92,white,.03)
  }
  plane(84,62,113,99,.145,0x547687,'stone')
  for(let x of [86,93,100,107])post(x,69,0,4.1,coral,.24)
  beam(86,4,69,107,4,69,.16,white)
  label(96.5,4.08,69,19,5)
  for(let i=0;i<4;i++){
   let x=87+7*i
   cube(x-.64,81,x+.64,86,0,.85,indigo)
   for(let d of [-1,1]){
    post(x+d*1.27,82,.14,2.4,steel,.14)
    cube(x+d*1.96-.4,81.4,x+d*1.96+.4,82.6,1.67,1.2,indigo)
   }
   beam(x-2.7,2.28,82,x+2.7,2.28,82,.15,white)
  }
  for(let k=0;k<5;k++){
   const a=50+k*6
   post(a,50,.1,3.1,steel)
   for(let j=0;j<10;j++){
    const p=i=>v(a+3*sin(i*tau/10),2.33,50+3*cos(i*tau/10))
    q(p(j),p(j+1),v(a,3.16,50),v(a,3.16,50),j%2?white:k%2?pink:aqua)
   }
  }
 }
 if(name==='deco'){
  deck(0xb68c81)
  // A curved ribbon of milk glass, balcony fascias and stepped crowns.
  // Hotel facades face east; the signs read from north to south.
  function hotel(x,z,i,floors){
   const colors=[0xed8b9b,0x8cd6cb,0xf5c185,0xdba9d0]
   const emissive=[pink,aqua,gold,0xdabdff]
   const pastel=colors[i],neon=emissive[i],second=emissive[(i+1)%4]
   const height=floors*3.4+5.5
   cube(x-21,z-15,x-3,z+15,0,height,pastel,indigo)
   cube(x-3,z-11,x+1,z+11,0,height,pastel,indigo)
   const ribbon=(a,b,r,c,glass=false)=>{
    const p=(s,k,y)=>v(x-3+cos(k*PI/10)*r,y,z+s*(11+sin(k*PI/10)*r))
    for(let s of [-1,1]){
     for(let k=0;k<5;k++)q(p(s,k,a),p(s,k+1,a),p(s,k+1,b),p(s,k,b),c)
    }
    // One storey of tower glass wraps behind the warm balcony bays.
    face(x-3+r,z+11,x-3+r,z-11,a,b,glass?0x8193b3:c,glass?'hotelGlass':'')
   }
   for(let k=0;k<floors;k++){
    const y=5.5+3.4*k
    ribbon(y,y+3.4,4.06,pastel)
    ribbon(y+.78,y+2.86,4.11,0x1d3555,true)
    ribbon(y+.51,y+.84,4.24,white)
    ribbon(y+.48,y+.64,4.3,neon)
    for(let m=-3;m<=3;m++){
     const a=z+m*3.2
     if((i+m+k)%3===1)face(x+1.18,a-1.4,x+1.18,a+1.4,y+.89,y+2.8,white,'balcony1')
     post(x+1.26,a+1.4,y+.71,y+2.88,white,.12)
    }
   }
   ribbon(4.87,5.56,5.17,indigo)
   ribbon(4.88,5.12,5.24,neon)
   ribbon(5.26,5.42,5.24,second)
   ribbon(height,height+.26,4.39,neon)
   ribbon(height+.26,height+.98,4.22,white)
   ribbon(height+.98,height+1.18,4.34,second)
   face(x+1.16,z+11,x+1.16,z-11,.16,4.89,white,'lobby'+i%3)
   // Vertical speed lines at the stairwell. Name on the marquee.
   const p=z+(i%2?-1:1)*8.8
   for(let k=-1;k<=1;k++){
    const h=height+5.8-2*Math.abs(k)
    cube(x+.8,p+k*1.1-.53,x+1.78,p+k*1.1+.53,5.54,h-5.54,white,neon)
    face(x+1.8,p+k*1.1-.19,x+1.8,p+k*1.1+.19,5.56,h,k===0?neon:second)
   }
   face(x+2.44,z+7.6,x+2.44,z-7.6,5.5,8.35,white,'mark'+(6+i))
   soft(x+2.63,6.4,z,24,8,neon)
   soft(x+1.86,height*.66,p,5,height*1.6,second)
   for(let k=0;k<4;k++){
    const t=z-10.5+7*k
    post(x+1.32,t,.12,4.87,white,.27)
    soft(x+1.68,2.6,t,5,6,second)
   }
   // Stepped tower glowing above the palm line.
   for(let k=0;k<3;k++){
    const d=13-k*3
    cube(x-15+k,z-d,x-4-k,z+d,height+k*1.84,1.84,pastel,indigo)
    cube(x-15.13+k,z-d-.19,x-3.86-k,z+d+.19,height+1.58+k*1.84,.28,k%2?neon:second)
   }
  }
  for(let j=0;j<3;j++){
   hotel(109,32+j*34,(j+style*2)%4,3+((j+1+style)%3))
   hotel(48,32+j*34,(j+1+style)%4,4+((j+style)%2))
  }
  plane(61,16,82,116,.142,white)
  plane(62,17,81,115,.16,0x2096b2)
  for(let i=0;i<9;i++){
   const z=18+i*12
   tree(117,z,12+i%3,2)
   tree(85,z,9+i%3,2)
   if(i%2===0)soft(116.9,2,z,6,9,i%4?aqua:pink)
  }
  for(let x of [113,114,119])plane(x,14,x+.24,118,.123,x===114?pink:aqua)
 }
 if(name==='service'){
  deck(0xe4a76d)
  rock(45,41,21,14,true);rock(83,39,25,29,true);rock(103,43,13,12,true)
  plane(19,56,113,120,.139,0x666670,'stone')
  // Sun-bleached motor court with breezeblock stairwell and gabled office.
  for(let i=0;i<5;i++){
   const x=24+16*i
   cube(x,57,x+15.99,72,.11,6.9,0xe1af7e,indigo,'wall')
   cube(x-.17,56,x+16.2,74,6.89,.42,0x963c28,0xe2915c)
   post(x+.5,73,.14,7.1,white,.26)
   face(x+1,72.1,x+4,72.1,.23,4.5,0x1f4650)
   beam(x,6.95,74,x+16,6.95,74,.16,gold)
  }
  label(68,7.36,72,32,11)
  const x=76
  for(let z of [91,101]){
   for(let a of [x-15,x+15])post(a,z,.1,7.18,steel,.64)
  }
  cube(x-21,85,x+21,108,6.97,.64,white,coral)
  cube(x-21.12,84.88,x+21.12,108.12,7.55,.84,coral)
  cube(x-21.14,84.86,x+21.14,108.14,7.56,.23,gold)
  label(x,6.81,108.3,13.6,10)
  for(let i=0;i<3;i++){
   const u=x-14+i*14
   cube(u-2.5,88,u+2.5,104,.15,.31,0x9a9ea2,white)
   for(let z of [89.5,102]){
    cube(u-1.33,z-.63,u+1.33,z+.63,.4,1.83,coral)
    cube(u-1.37,z-.68,u+1.37,z+.68,2.21,1.74,white)
    face(u-.87,z+.72,u+.87,z+.72,2.46,3.43,indigo)
    face(u-.65,z+.73,u+.65,z+.73,2.96,3.19,aqua)
    beam(u+1.37,3.65,z,u+2.18,1.87,z,.14,indigo)
    beam(u+2.18,1.87,z,u+1.37,1.03,z,.14,indigo)
   }
   soft(u,6.74,105,12,6,0xffc799)
  }
  for(let z of [96,104]){
   post(34,z,.18,17,steel,.46)
   label(34,13.38,z,17,15)
   label(34,9.98,z,17,10)
   soft(34,13,z+.23,21,8,coral)
  }
  for(let j=0;j<11;j++){
   const x=j<5?17:116,z=16+j%6*17,h=2.1+(j*13)%5
   post(x,z,.1,h,0x2a7762,.71)
   for(let k of [-1,1]){
    beam(x,h*.5,z,x+1.37*k,h*.53,z,.4,0x32715d)
    post(x+1.37*k,z,h*.53,h*.86+.36*k,0x32715d,.4)
   }
  }
 }
 if(name==='summit'){
  deck(0x648664)
  rock(66,58,44,43,false)
  for(let i=0;i<5;i++)rock(30+18*i,80,14,15+4*(i%3),false)
  for(let i=0;i<22;i++)tree(17+(i*31)%96,94+(i*19)%21,6+i%9,1)
  for(let i=0;i<12;i++){
   const x=29+i*6.75
   post(x,87,0,36,steel,.44)
   beam(x,15,74,x,36,87,.5,steel)
   soft(x,26.2,89,10,18,gold)
  }
  label(66,25.2,87.6,82,12+style)
  // Cantilevered glass lookout.
  cube(41,97,92,110,.14,4.2,0x487683,indigo,'lobby0')
  for(let k=0;k<2;k++){
   cube(36,93,97,113,4.3+k*5.37,.62,white)
   cube(39,95,94,111,4.93+k*5.37,4.72,0x82a6ae,indigo,'lobby1')
   for(let i=0;i<9;i++)post(40+i*6.6,111.3,4.8+k*5.37,9.82+k*5.37,0x846147,.23)
  }
  cube(34,92,98,113,14.95,.78,0xe3d4b7)
  beam(34,15,113,98,15,113,.15,white)
  plane(40,114,94,119,.183,0x43b8c0)
 }
}

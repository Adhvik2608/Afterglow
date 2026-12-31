// Environment atlas for the outer bays. All cell templates share the texture
// and palette. Sheet uses a virtual 2048px page, so convert patch bounds once.
import * as T from 'three'
import {seeded} from './circuit.js'
import {glaze} from './building-finishes.js'
import {districts} from './districts.js'
import {buildLandmark,paintLandmarks,landmarkStyles} from './landmarks.js'
import {Sheet} from './boulevard.js'
const {sin,cos,PI}=Math,TAU=2*PI
const V=(x,y,z)=>new T.Vector3(x,y,z)
const ink=0x161e32,cream=0xf8dca3,steel=0x4d6686,teal=0x66f1fd,coral=0xfe5c41,white=0xfcffff
const neon=[teal,0xfc45a2,0xff873e,0x9f89ff,0x62ffc3]
export function exteriorAtlas(parent){
 const canvas=document.createElement('canvas'),w=canvas.width=1792,h=canvas.height=1024
 const ctx=canvas.getContext('2d'),r=seeded(65841),tiles={}
 function patch(key,x,y,W,H){
   tiles[key]=[(x+1)*2048/w,(y+1)*2048/h,(W-2)*2048/w,(H-2)*2048/h]
 }
 function start(k,name){
  const x=k%4*256,y=Math.floor(k/4)*256
  patch(name,x,y,256,256)
  ctx.setTransform(1,0,0,1,x,y)
 }
 function rect(x,y,W,H,color){ctx.fillStyle=color;ctx.fillRect(x,y,W,H)}
 function grad(x,y,W,H,a,b){
   const l=ctx.createLinearGradient(0,y,0,y+H)
   l.addColorStop(0,a);l.addColorStop(1,b)
   rect(x,y,W,H,l)
 }
 function stroke(x,y,X,Y,width,color){
   ctx.strokeStyle=color;ctx.lineWidth=width;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(X,Y);ctx.stroke()
 }
 // Reuse high-frequency building windows, fronds and lobby work from the city.
 for(let i=0;i<3;i++){
  start(i,'tower'+i);ctx.drawImage(parent.image,i*512,0,512,512,0,0,256,256)
 }
 patch('hotelGlass',256,32,256,26)
 start(3,'palm');ctx.drawImage(parent.image,0,1664,256,384,0,0,256,256)
 for(let k=0;k<2;k++){
  start(4+k,k?'shale':'sandstone')
  grad(0,0,256,256,k?'#83959f':'#fec18e',k?'#2c394a':'#98463b')
  for(let i=0;i<90;i++){
   const y=r()*255,d=r()*11+1
   grad(0,y,256,Math.min(256-y,d),r()>.64?'#ffffff49':'#14090955','#23173002')
  }
  for(let j=0;j<32;j++){
   let x=16+r()*218,y=r()*198
   for(let i=0;i<6;i++){
    let u=x+r()*5-2,Y=Math.min(255,y+r()*11)
    stroke(x,y,u,Y,r()*2+.8,'#1b1c2945');stroke(x+1.4,y,u+1.4,Y,.9,'#ffffdd40');x=u;y=Y
   }
  }
  for(let i=0;i<7900;i++)rect(r()*256,r()*256,r()*4+1,1,r()>.43?'#160b172a':'#ffffdd26')
 }
 start(6,'cedar')
 grad(124,52,8,203,'#786758','#31242b')
 for(let j=0;j<90;j++){
   const y=213-2.29*j,arm=12+(1-j/91)*76
   for(let s of [-1,1]){
    const xd=arm*s*(r()*.5+.53),theory=y+arm*.19
    stroke(128,y,128+xd,theory,4,'#40392a')
    for(let i=0;i<20;i++){
      const t=i/20,x=128+xd*t,H=y+arm*.19*t
      stroke(x,H-6,x+xd*.24,H+12-r()*23,r()*4+1,['#68874c','#183a2f','#385c3a','#acb768'][r()*4|0])
    }
   }
 }
 // Darker under-branches and sprays of needles interrupt long flat cards.
 const foliage=seeded(433)
 ctx.globalCompositeOperation='source-atop'
 grad(0,0,256,256,'#213c3100','#0b241cea')
 for(let j=0;j<1100;j++){
   const x=foliage()*230+13,y=foliage()*214+6
   const dx=(x>128?1:-1)*(3+foliage()*9)
   stroke(x,y,x+dx,y-3-foliage()*6,1.15,y<103?'#cad38d93':'#82985472')
 }
 ctx.globalCompositeOperation='source-over'
 start(7,'canopy')
 for(let j=0;j<170;j++){
  const a=r()*TAU,d=Math.sqrt(r())*91,x=128+d*sin(a),y=128+d*cos(a)
  for(let i=0;i<103;i++){
   const t=r()*TAU,dx=(r()-.5)*39,dy=(r()-.5)*33
   const hue=69+r()*62
   ctx.fillStyle='hsl('+hue+' 42% '+(21+.13*(218-y-dy)+r()*19)+'%)'
   ctx.beginPath();ctx.ellipse(x+dx,y+dy,6*r()+2,r()*4+1,t,0,TAU);ctx.fill()
  }
 }
 start(8,'wall')
 const wear=seeded(64351)
 grad(0,0,256,256,'#484e58','#cabdac')
 grad(0,181,256,75,'#393c4000','#352f2e91')
 for(let i=0;i<94;i++){
  const x=wear()*256
  grad(x,0,wear()*3,24+wear()*200,'#231d2628','#1c193300')
 }
 for(let i=0;i<24;i++){
   rect(0,i*11,256,1,'#22223055');rect(0,i*11+1,256,1,'#ffffff3a')
 }
 for(let k=0;k<3;k++){
   let x=7+k*84
   grad(x-2,47,74,151,'#cecbc3','#777a88')
   rect(x,52,70,135,'#252840')
   grad(x+4,57,62,125,'#643641',k===1?'#db844b':'#ffd9a5')
   for(let n=0;n<7;n++)rect(x+4,60+n*17,62,3,'#110e1828')
   for(let n=0;n<4+k;n++){
     rect(x+4+3*n,57,2,125,'#39263981');rect(x+64-3*n,57,2,125,'#261c2e90')
   }
   grad(x+4,57,62,37,'#15182cbb','#241c2900')
   grad(x+4,119,62,64,'#161d3200','#16162981')
   glaze(ctx,x+4,57,62,125)
   rect(x+4,59,62,2,'#f4d7a3');rect(x+32,57,4,126,'#24233a')
   rect(x+4,117,62,5,'#343140');rect(x-1,188,72,7,'#ddd6cf')
   rect(x-1,188,72,1,'#fffae3')
   grad(x-1,195,72,19,'#100c18a8','#33222400')
   for(let n=0;n<9;n++)grad(x+wear()*68,195,wear()*2,12+wear()*39,'#311b2c52','#2c1b2600')
 }
 grad(0,0,256,44,'#081322ba','#131b2e00')
 rect(0,245,256,11,'#4c4645');rect(0,245,256,1,'#e2ceb4')
 for(const x of [0,249])grad(x,0,7,245,'#504655','#baafa7')
 start(9,'roof')
 for(let i=0;i<17;i++)for(let j=0;j<16;j++){
  const x=j*16,y=i*16-5
  grad(x,y,16,16,'#652d2a',r()>.4?'#c96b42':'#a75539')
  rect(x,y,3,16,'#2a213046');rect(x+3,y,1,16,'#ffb88381')
  rect(x,y,16,1.2,'#1f141a88')
  rect(x+2,y+2,10,1,'#ffbd7738')
  for(let t=0;t<5;t++)rect(x+wear()*15,y+wear()*15,1,3,'#39192147')
 }
 start(10,'container')
 for(let j=0;j<31;j++){
   const x=j*8.3
   rect(x,0,9,256,'#c9d2de');rect(x,0,2.6,256,'#7a8393');rect(x+3,0,1.5,256,'#fbfbfb')
 }
 for(let y of [0,244])rect(0,y,256,12,'#616575')
 rect(12,28,102,51,'#112034')
 ctx.fillStyle='#fff';ctx.font='900 italic 32px Arial';ctx.fillText('AG /',20,64)
 for(let k=0;k<6;k++)rect(143,191+k*6,r()*45+44,3,'#546077aa')
 // Rust blooms, locking rails, hazard diamonds and frame gaskets.
 grad(0,0,256,17,'#091210b3','#11152000')
 grad(0,197,256,59,'#26150c00','#311810a1')
 for(let i=0;i<127;i++){
   const x=wear()*256,y=wear()<.5?7:191+wear()*54
   grad(x,y,.7+wear()*2,Math.min(255-y,wear()*62),'#5b311d93','#7e3d2400')
 }
 for(let x of [1,126,251]){
   rect(x,0,4,256,'#3f3d44');rect(x,0,2,256,'#e0d8c6')
   for(let y of [7,78,157,241])rect(x-1,y,6,6,'#2e333f')
 }
 for(let x of [114,136]){
   rect(x-2,9,4,238,'#333337')
   rect(x,9,1.7,238,'#ffead2')
   rect(x-5,145,10,7,'#d2d1c7')
   rect(x-6,151,13,4,'#543c2a')
 }
 for(let x of [15,220]){
   rect(x,114,18,31,'#564332')
   rect(x+1,115,16,29,'#e1dcb4')
   for(let y of [120,124,133,139])rect(x+3,y,12,2,'#221c15')
 }
 for(let y of [5,241]){
   for(let x of [5,237])rect(x,y,13,8,'#191a1a')
 }
 start(11,'stone')
 rect(0,0,256,256,'#b4afaa')
 for(let k=0;k<16000;k++)rect(r()*256,r()*256,r()*4+1,1,r()>.51?'#ffffc839':'#171a2338')
 for(let k=0;k<3;k++){
  start(12+k,'lobby'+k)
  // Ground floors read from both sides of each street. Recessed interiors
  // have no mirrored lettering and reuse the same three quarter-page tiles.
  grad(0,0,256,256,'#121e2a',['#c3915d','#a0724b','#486276'][k])
  for(let x=0;x<256;x+=4){
   rect(x,40,2,126,'#100e1996');rect(x,40,.8,126,'#ffdead64')
  }
  for(let j=0;j<8;j++){
   const x=7+j*32
   grad(x,47,24,98,'#12141b','#493c37')
   if((k+j)%3===0){
    rect(x+2,56,20,55,'#d6a879')
    grad(x+3,59,18,49,'#234556','#fbc986')
    rect(x+3,94,18,14,'#28525b')
   }else{
    for(let y=70;y<142;y+=22){
     for(let t=0;t<19;t+=3){
      const h=3+wear()*14
      rect(x+t+2,y-h,2,h,['#9f6336','#d7b179','#4a697a','#544033'][wear()*4|0])
     }
     rect(x,y,24,2,'#ffda91')
    }
   }
   rect(x+10,4,1,42,'#080e1d')
   grad(x+6,44,10,10,'#101827','#5d4129')
   rect(x+6,54,10,2,'#ffedb9')
   grad(x,56,22,41,'#ffab5070','#ff860000')
  }
  grad(0,166,256,70,'#82705f','#111c28')
  for(let j=0;j<5;j++){
   const x=5+j*51
   rect(x,145,43,52,'#261d23')
   grad(x,145,43,16,'#ffe1b9','#946947')
   for(let l=2;l<43;l+=3)rect(x+l,162,1,30,'#94704e')
   for(let l=0;l<10;l++)stroke(x+4,149,x-2+wear()*13,96+wear()*39,2,'#4c6839')
   grad(x,139,8,42,'#838584','#2f3542')
  }
  grad(0,0,256,255,'#1424387f','#0b142756')
  glaze(ctx,0,0,256,255)
  for(let x=0;x<=256;x+=32){
   rect(x-1,0,2,247,'#09111b');rect(x,0,.6,241,'#64818b')
  }
  for(let y of [20,84,214]){
   rect(0,y,256,4,'#0f1421');rect(0,y,256,1,'#88929d')
  }
  rect(0,0,256,15,'#131a25');rect(0,215,256,41,'#191f2a')
  rect(0,217,256,2,'#fddca3')
 }
 start(15,'light')
 const halo=ctx.createRadialGradient(128,128,0,128,128,126)
 halo.addColorStop(0,'#ffffffed');halo.addColorStop(.09,'#ffffff8a')
 halo.addColorStop(.23,'#ffffff37');halo.addColorStop(.58,'#ffffff0c');halo.addColorStop(1,'#ffffff00')
 rect(0,0,256,256,halo)
 ctx.setTransform(1,0,0,1,0,0)
 for(let i=0;i<districts.length;i++){
   const x=1024+i%2*256,y=(i>>1)*64
   patch('area'+i,x,y,256,64)
   rect(x,y,256,64,'#defdff')
   grad(x+3,y+3,250,58,'#145e65','#063237')
   rect(x+9,y+9,42,46,'#183057');rect(x+10,y+9,40,8,'#ff522f')
   ctx.font='bold 21px Arial';ctx.fillStyle='#fff';ctx.fillText(String(i+1).padStart(2,'0'),18+x,y+45)
   ctx.font='italic 800 24px "Barlow Condensed", Arial'
   ctx.fillText(districts[i].toUpperCase(),x+58,y+40,163)
   stroke(x+236,y+44,x+236,y+20,4,'white');stroke(x+227,y+30,x+236,y+20,4,'white');stroke(x+236,y+20,x+245,y+30,4,'white')
 }
 for(const k of ['light','cedar','canopy','palm']){
   const t=tiles[k],dx=9*2048/w,dy=9*2048/h
   t[0]+=dx;t[1]+=dy;t[2]-=2*dx;t[3]-=2*dy
 }
 // The last district row leaves a single free 256 by 64 slot.
 patch('trail',1280,768,256,64)
 const dirt=ctx.createImageData(256,64)
 for(let y=0;y<64;y++)for(let x=0;x<256;x++){
   const k=(x+256*y)*4,d=Math.abs(127.5-x),rut=Math.abs(d-10.5)
   const bed=1-Math.min(1,Math.max(0,(d-34+r()*4)/10))
   const tyre=Math.max(0,1-rut*.34)
   const tread=tyre*(.5+.5*cos(.7854*y+Math.abs(d-10)*1.1))
   const gravel=sin(.42*x+cos(.19635*y))*sin(.3927*y+x*.184)
   const value=151+bed*67-tyre*54-tread*43+(r()-.5)*64+9*gravel+6*sin(x*1.4+sin(y*.19))
   dirt.data[k]=value+9;dirt.data[k+1]=value;dirt.data[k+2]=value-6;dirt.data[k+3]=255
 }
 ctx.putImageData(dirt,1280,768)
 patch('gate',1024,833,512,85)
 grad(1024,833,512,85,'#213850','#081529')
 ctx.font='italic 900 53px "Barlow Condensed", Arial';ctx.fillStyle='#fff'
 ctx.fillText('VESPER   /   TERMINAL',1048,893,456)
 patch('stripe',1024,921,253,88)
 rect(1024,920,253,90,'#151829')
 for(let i=0;i<9;i++)stroke(1034+i*28,1008,1052+i*28,922,11,'#ffc745')
 rect(1410,934,126,90,'#fff');patch('',1434,980,15,15)
 patch('hotelRear',1470,961,60,58)
 // A tiny flower cluster beside the solid swatch. Use transparent edges
 // on the same cutout page as the large tree cards.
 patch('blossom',1411,997,31,25)
 ctx.clearRect(1411,997,31,25)
 for(let j=0;j<18;j++){
   const x=1414+foliage()*24,y=1000+foliage()*18
   rect(x-1,y-1,3,4,'#fff2c4');rect(x-2,y,5,2,'#ffebdd')
 }
 // A spare strip beside the hazard sign holds the louvered mechanical
 // penthouses and their fan decks. No extra geometry for rooftop detail.
 patch('fans',1280,922,126,62)
 patch('louvers',1280,986,126,36)
 rect(1280,921,126,64,'#424853')
 rect(1282,923,122,60,'#a8a7a3')
 for(const x of [1312,1374]){
   rect(x-29,924,58,58,'#373f4d')
   grad(x-28,925,56,56,'#c3c7c5','#81878b')
   for(let j=0;j<13;j++)rect(x-27,927+j*4.25,54,1,'#111b343b')
   ctx.beginPath();ctx.arc(x,953,22,0,TAU);ctx.fillStyle='#252d37';ctx.fill()
   for(let i=0;i<8;i++){
     const t=i*PI/4
     stroke(x,953,x+18*sin(t),953+18*cos(t),6,'#636b71')
   }
   for(let j=4;j<23;j+=4){
     ctx.beginPath();ctx.arc(x,953,j,0,TAU)
     ctx.strokeStyle='#171e27';ctx.lineWidth=1;ctx.stroke()
   }
   for(let j=-16;j<=16;j+=8)stroke(x+j,940,x+j,966,1,'#adbdc773')
   rect(x-2,951,4,4,'#d3cbbc')
 }
 grad(1280,985,126,38,'#b5c1c8','#535861')
 for(let i=0;i<4;i++){
  const x=1284+i*30
  rect(x,989,27,30,'#303c4c')
  for(let j=0;j<7;j++)rect(x+1,990+j*4,25,2,'#7b8185')
  for(let j=0;j<3;j++)grad(x+wear()*25,990,1+wear(),wear()*30,'#2a1e1b94','#65361500')
 }
 paintLandmarks(ctx,patch)
 const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=2
 return {map,tiles}
}

// Vertex templates are built once in local [0,132] square coordinates.
// Each floor is edged at 10.8m. No facade, boulder or support enters a lane.
import {villaZ,villaWidth,towerWidth} from './courtyards.js'
import {sample,cells,step} from './terrain.js'
export function kit(tiles,name,style=0){
 const solid=new Sheet(tiles),trim=new Sheet(tiles),water=new Sheet(tiles),halo=new Sheet(tiles)
 let out=solid
 const r=seeded(9128+style*789+name.charCodeAt(0)*13)
 const q=(a,b,c,d,col,key='',flip=false)=>out.quad(a,b,c,d,col,key,flip)
 function face(x,z,X,Z,a,b,col,key='',flip=false){
  q(V(x,a,z),V(X,a,Z),V(X,b,Z),V(x,b,z),col,key,flip)
 }
 function wall(x,z,X,Z,a,b,col,key=''){
  face(x,z,X,z,a,b,col,key,true)
  face(X,z,X,Z,a,b,col,key,true)
  face(X,Z,x,Z,a,b,col,key,true)
  face(x,Z,x,z,a,b,col,key,true)
 }
 function plane(x,z,X,Z,y,col,key=''){
  q(V(x,y,z),V(X,y,z),V(X,y,Z),V(x,y,Z),col,key)
 }
 function cube(x,z,X,Z,y,h,col,top=col,key='',roof=''){
  if(name==='deco'&&X-x===18&&Z-z===30&&y===0&&h>10)key='hotelRear'
  wall(x,z,X,Z,y,y+h,col,key);plane(x,z,X,Z,y+h,top,roof)
 }
 function beam(x,y,z,X,Y,Z,w,col){
  const a=V(x,y,z),b=V(X,Y,Z)
  let d=V(X-x,Y-y,Z-z)
  if(Math.abs(d.x)+Math.abs(d.z)<.01)d=V(1,0,0)
  else d=V(-d.z,0,d.x).normalize()
  d.multiplyScalar(w*.5)
  q(a.clone().sub(d),a.clone().add(d),b.clone().add(d),b.clone().sub(d),col)
  const k=X===x&&Z===z?V(0,0,w*.5):V(0,w*.5,0)
  q(a.clone().sub(k),a.clone().add(k),b.clone().add(k),b.clone().sub(k),col)
 }
 function soft(x,y,z,w,h,c){
  const prev=out;out=halo
  face(x-w*.5,z,x+w*.5,z,y-h*.5,y+h*.5,c,'light')
  face(x,z-w*.5,x,z+w*.5,y-h*.5,y+h*.5,c,'light')
  out=prev
 }
 function deck(color=0x526774){
  for(let i=0;i<4;i++)for(let j=0;j<4;j++){
   const x=10.8+i*27.6,z=10.8+j*27.6
   plane(x,z,x+27.6,z+27.6,.106,color,'stone')
  }
  wall(10.8,10.8,121.2,121.2,-2,.106,0x79879c)
 }
 function tree(x,z,h,type=0){
  solid.props.push({x,z,y:0,r:type===2?.135:.21,h:h*.65,type:'wood'})
  if(type===1)solid.props.push({x,z,y:0,r:Math.min(2.6,h*.22),h:h*.68,type:'brush'})
  const tint=type===1?0xbed5bf:0xcadfad
  const shadowY=name==='coast'||name==='beach'?.33:.124
  const soil=({hills:0x45644d,canyon:0xb68161,downtown:0x526774,suburban:0x4e855e,garden:0x47765c})[name]
  plane(x-h*.25,z-h*.19,x+h*.38,z+h*.33,shadowY,soil||0x162829,'light')
  if(type===2){
   // Swept palm fronds.
   const bend=r()*.86+.14
   beam(x,.1,z,x+bend,h,z+.35,.27,0x796663)
   for(let i=0;i<10;i++){
    const a=2.4*i,d=h*(.36+.17*r()),b=V(x+bend,h,z+.35)
    const end=b.clone().add(V(d*sin(a),h*(.08-.33*r()),d*cos(a)))
    const wing=V(1.02*cos(a),0,-1.02*sin(a)),mid=b.clone().lerp(end,.55);mid.y+=.92
    const l=mid.clone().sub(wing),u=mid.clone().add(wing)
    const col=[0xa2b177,0x548761,0x77a260,0x839556,0x91bf86][i%5]
    out.quad(b.clone().add(wing),b.clone().sub(wing),l,u,col,'palm',false,0,1,0,.5)
    out.quad(u,l,end.clone().sub(wing),end.clone().add(wing),col,'palm',false,0,1,.5,1)
   }
  }else{
   if(type===0)beam(x,0,z,x,h*.55,z,.44,0x654a47)
   const w=h*(type?.34:.43)
   for(let i=0;i<3;i++){
    let a=i*PI/3+1.64*x,l=w*cos(a),k=w*sin(a)
    // Alpha cards show branches. Only the solid trunk blocks the bumper.
    const cards=out.cards??=new Set()
    cards.add(out.idx.length);cards.add(out.idx.length+3)
    face(x-l,z-k,x+l,z+k,type?0:h*.31,h,tint,type?'cedar':'canopy')
   }
  }
 }
 function beacon(x,z,h,light){
  solid.props.push({x,z,y:0,r:.095,h,type:'metal'})
  beam(x,0,z,x,h,z,.17,steel)
  cube(x-.23,z-.23,x+.23,z+.23,h,.42,light)
  soft(x,h+.3,z,4,4,light)
 }
 function rock(x,z,rad,h,canyon){
  const start=r()*2.1,levels=canyon?[0,.14,.17,.36,.54,.57,.81,.93,1]:[0,.24,.53,.77,1]
  const seg=10,profile=[]
  for(let i=0;i<seg;i++)profile.push(.84+.16*r())
  let prev
  for(let j=0;j<levels.length;j++){
   const t=levels[j],ring=[]
   for(let k=0;k<seg;k++){
    const a=start+k*TAU/seg
    const d=rad*profile[k]*(1-(canyon?.37:.79)*t+.06*r())
    ring.push(V(x+sin(a)*d+(canyon?0:t*3),h*t*(.94+.06*r())-.2,z+cos(a)*d))
   }
   if(j>0)for(let k=0;k<seg;k++){
    const d=(k+1)%seg
    const col=canyon?[0xeaad91,0xffd4cc,0xf5aea7,0xe6b1ab,0xca927c,0xf4bca2,0xb67d83,0xe9a572][(k+j*3)%8]:[0x96aac1,0x859d9d,0xd1dada,0x89979c][k%4]
    q(prev[k],prev[d],ring[d],ring[k],col,canyon?'sandstone':'shale')
   }
   prev=ring
  }
  for(let k=1;k<seg-1;k++)q(prev[0],prev[k],prev[k+1],prev[k+1],canyon?0xb27361:0x73888b)
 }
 function tower(x,z,w,h,i){
  const b=neon[i%5],tints=[0xabcdef,0x79adb4,0xfbb8ad,0xc4d2fa,0xaeccff]
  cube(x-w-1,z-w-1,x+w+1,z+w+1,0,6,white,ink,'lobby'+i%3)
  let count=Math.ceil((h-6)/37)
  for(let j=0;j<count;j++){
   const y=6+j*(h-6)/count
   wall(x-w,z-w,x+w,z+w,y,y+(h-6)/count,tints[i%5],'tower'+i%3)
   wall(x-w-.28,z-w-.28,x+w+.28,z+w+.28,y,y+.3,j%2?b:steel)
  }
  cube(x-w-.19,z-w-.19,x+w+.19,z+w+.19,h,.47,b,ink)
  cube(x-w*.6,z-w*.6,x+w*.6,z+w*.6,h+.39,4,0xaabfdc,0xacb1bc,'louvers','fans')
  for(let a of [-1,1])for(let k of [-1,1]){
    beam(x+w*a,5,z+w*k,x+w*a,h+.27,z+w*k,.31,b)
  }
  if(i%2===0){
   beam(x,h,z,x,h+13,z,.31,steel)
   cube(x-.24,z-.24,x+.24,z+.24,h+12,.7,coral)
   soft(x,h+12.4,z,7,7,coral)
  }
  const prev=out;out=trim
  // Fins and lobby canopies are render-only, leaving the doorway and
  // registered tower footprint clear. Keep a slim return on each corner.
  const edge=w+1.04,alloy=[0xac8157,0x658693,0xcdc2ac,0x667282][i%4]
  wall(x-edge,z-edge,x+edge,z+edge,5.3,5.94,ink)
  wall(x-edge-.01,z-edge-.01,x+edge+.01,z+edge+.01,5.5,5.6,alloy)
  for(let axis=0;axis<2;axis++)for(const s of [-1,1]){
   function panel(u,v,U,V,y,Y,col){
    face(x+(axis?v*s:u),z+(axis?u:v*s),x+(axis?V*s:U),z+(axis?U:V*s),y,Y,col)
   }
   // Floating bronze and granite entrance hood with two warm downlights.
   const l=2.7+i%3*.41
   if(axis)plane(x+s*edge,z-l,x+s*(edge+1.45),z+l,3.18,0x524437)
   else plane(x-l,z+s*edge,x+l,z+s*(edge+1.45),3.18,0x524437)
   panel(-l,edge+1.45,l,edge+1.45,3.16,3.48,ink)
   panel(-l,edge+1.46,l,edge+1.46,3.23,3.29,cream)
   for(const t of [-1,1]){
    panel(l*t,edge,l*t,edge+1.45,3.16,3.48,alloy)
    panel(1.3*t,edge,1.59*t,edge,.1,3.16,alloy)
    panel(1.39*t,edge+.01,1.49*t,edge+.01,1.1,2.94,cream)
    panel(t*(edge-.52),edge,t*edge,edge,.1,5.3,steel)
    panel(t*edge*.73,edge,t*edge*.75,edge,.1,5.3,alloy)
    if(i%3!==2)for(let n=1;n<4;n++){
     const d=t*n*w*.25
     panel(d,w,d,w+.42,6,h,ink)
     panel(d-.062,w+.42,d+.062,w+.42,6,h,i%3?steel:alloy)
    }
   }
  }
  if(i%3===2)for(let n=1;n<count*4;n++){
   const y=6+n*(h-6)/(count*4)
   wall(x-w-.19,z-w-.19,x+w+.19,z+w+.19,y,y+.28,alloy)
  }
  out=prev
 }
 function villa(x,z,i,width){
  const accent=[0xa8dacf,0xffccc4,0xeae5d3,0xc5e1e5][i%4],height=i%2?7.8:4.3
  const w=width??(9+r()*3),d=7+r()*1.25
  // Ground shadow, painted window trim, recessed sides and porch.
  plane(x-w-1,z-d-1,x+w+2.4,z+d+2.7,.14,0x193c34)
  cube(x-w,z-d,x+w,z+d,0,4.3,accent,ink,'wall')
  if(height>5)cube(x-w,z-d,x+w,z+d,4,3.8,accent,ink,'wall')
  // Glazed end verandas and overlapping hipped tile roof.
  const a=V(x-w-1,height,z-d-1),b=V(x+w+1,height,z-d-1),c=V(x+w+1,height,z+d+1),g=V(x-w-1,height,z+d+1)
  const u=V(x-w+4,height+2.3,z),v=V(x+w-4,height+2.3,z)
  q(a,b,v,u,0xffefd6,'roof');q(g,c,v,u,0xa59393,'roof')
  q(a,g,u,u,0xd4bdab,'roof');q(b,c,v,v,white,'roof')
  wall(x-w-.72,z-d-.7,x+w+.72,z+d+.7,height-.28,height,0xffc57e)
  const prev=out;out=trim
  // Window boxes and small porches are trim, kept inside the existing
  // residential setback. Draw them only within the near detail radius.
  if(width)for(const s of [-1,1]){
    // Eave returns, fascia seams, downpipes and the deep sill shadows.
    const eave=x+s*(w+.71),pipe=x+s*(w+.08)
    face(eave,z-d-.72,eave,z+d+.72,height-.36,height-.24,0x573e32)
    for(const t of [-1,1]){
     const u=z+t*(d-.26)
     beam(pipe,.16,u,pipe,height-.17,u,.14,0xb99774)
     beam(pipe,.25,u,pipe+s*.34,.18,u,.13,0x957358)
     const v=z+t*d*.65
     plane(pipe,v-1.83,pipe+s*.42,v+1.83,.93,0xeee0c7)
     for(let j=0;j<3;j++){
      face(pipe+s*(.15+j*.08),v-1.85+j*.17,pipe+s*(.15+j*.08),v+1.85-j*.17,.95,1.32+.16*j,0x9eb665,'canopy')
      const y=1.18+.11*(j%2)
      face(pipe+s*.39,v-1.25+j,pipe+s*.39,v-.79+j,y,y+.18,i%2?0xeeac73:0xd1738a,'blossom')
     }
    }

    const side=x+s*(w+.025),outer=x+s*(w+.94)
    const stain=[0x81482d,0x687078,0x1d595d,0x9a574c][i%4]
    plane(Math.min(side,outer),z-1.8,Math.max(side,outer),z+1.8,.175,0xbab4a3,'stone')
    if(s<0&&x===32||s>0&&x===100){
      plane(s<0?11:outer,z-1,s<0?outer:121,z+1,.166,0xcdb69e,'stone')
    }
    face(side,z-2,side,z+2,.12,3.86,stain)
    face(side+.025*s,z-1.12,side+.025*s,z+1.12,.18,3,0x262d37)
    face(side+.047*s,z-.95,side+.047*s,z+.95,.2,2.91,0xe7b68e,'balcony0')
    face(side+.057*s,z-.9,side+.057*s,z+.9,.2,1.14,stain)
    face(side+.07*s,z+.7,side+.07*s,z+.76,1.22,1.73,cream)
    face(side+.036*s,z-1.52,side+.036*s,z-1.27,2.2,2.64,0xffde99)
    for(const t of [-1,1]){
      const b=z+t*1.78,y=z+t*d*.65
      face(outer,b-.082,outer,b+.082,.17,3.21,0xffefcc)
      face(side+s*.1,y-1.86,side+s*.1,y+1.86,.54,.9,stain)
      face(side+s*.11,y-1.86,side+s*.11,y+1.86,.9,.96,0xffdcaf)
      face(side+s*.12,y-1.77,side+s*.12,y+1.77,.84,1.37,0x7bb771,'canopy')
      face(side+s*.028,y-2,side+s*.028,y+2,3.47,3.59,stain)
    }
    q(V(side,3.84,z-2.12),V(side,3.84,z+2.12),V(outer,3.26,z+2.12),V(outer,3.26,z-2.12),0xe3b689,'roof')
    face(outer,z-2.12,outer,z+2.12,3.15,3.28,0xffecc7)
    if(i%2){
      face(side+s*.012,z-d,side+s*.012,z+d,4.09,4.29,0x925e45)
      face(side+s*.06,z-d,side+s*.06,z+d,4.24,4.34,cream)
    }
  }
  if(i%2){
   cube(x+w*.4,z-.75,x+w*.4+1.36,z+.77,height,3.7,0x95583f,ink)
   cube(x+w*.4-.12,z-.88,x+w*.4+1.48,z+.91,height+3.68,.24,ink)
  }
  for(let s of [-1,1]){
   const t=z+s*(d+1.7)
   cube(x-w-1,t-.87,x+w+1,t+.87,3.14,.27,slateColor,white)
   for(let k=-1;k<=1;k++)beam(x+k*w,0,t,x+k*w,3.19,t,.27,0xf3d7ba)
   face(x-1.2,t-s*.66,x+1.2,t-s*.66,.14,3.1,cream,'lobby1')
   beam(x-w,3.22,t+s*.83,x+w,3.22,t+s*.83,.12,cream)
   soft(x,2.1,t,5,4,0xff9955)
  }
  out=prev
 }
 function garden(){
  deck(0x47765c)
  const pool=0x2a89a5
  plane(51,24,79,109,.145,0x98bdb7)
  plane(53,26,77,107,.17,pool)
  for(let s of [1,-1]){
   const k=66+s*20
   plane(k-1.23,16,k+1.23,117,.13,0xecdfca,'stone')
   for(let j=0;j<9;j++){
    const z=18+j*11.76
    tree(k+4*s,z,6+r()*7,j%2)
    cube(k+1.6*s-1,z-2,k+1.6*s+1,z+2,.12,.7,0x276350,0x4c8867)
    if(j%2)beacon(k-1.5*s,z,1.55,cream)
   }
   for(let j=0;j<6;j++)tree(66+s*44,24+16*j,7+r()*6,j%3===0?2:0)
  }
  plane(12,64,119,68,.19,0xdcccb5,'stone')
  // Lantern pavilion.
  const post=0x965537
  for(let dx of [-5,5])for(let dz of [-5,5])beam(66+dx,.16,66+dz,66+dx,4.83,66+dz,.33,post)
  cube(59,59,73,73,4.54,.39,cream,ink)
  for(let j=0;j<4;j++){
   const k=i=>V(66+sin(i*PI/2+PI/4)*11.5,5,66+cos(i*PI/2+PI/4)*11.5)
   const p=V(66,8,66)
   q(k(j),k(j+1),p,p,white,'roof')
  }
  soft(66,3.7,66,15,7,0xffae70)
 }
 function river(){
  // Curtain follows a parabolic fall into a separate pool. Its UV reaches
  // the foam plane at y=.24. The material scrolls in local coordinates.
  rock(65,77,33,46,false)
  rock(39,44,16,33,false);rock(92,44,18,42,false)
  rock(64,59,18,32,false)
  for(let i=0;i<7;i++)rock(30+i*12,31+r()*10,6,2+r()*2,false)
  plane(44,17,87,44,.18,0x2786a1)
  const prev=out;out=water
  const wp=(t,i)=>V(51.5+29*i,31.2-30.99*t*t,49-20*t+.89*sin(10*i))
  for(let j=0;j<10;j++)for(let i=0;i<6;i++){
    const a=j/10,b=(j+1)/10,u=i/6,d=(i+1)/6
    water.quad(wp(b,u),wp(b,d),wp(a,d),wp(a,u),0x8dc2cb,'wall',false,u,d,1-b,1-a)
  }
  out=prev
  for(let i=0;i<10;i++){
   const x=52+i*3,z=29+r()*3
   soft(x,.6,z,13,6,0xc6f7ff)
   plane(x-1.5,z-3,x+1.55,z,.22,0xc8ecff,'light')
  }
 }
 const slateColor=0x8e8996
 function hill(){
  const canyon=name==='canyon'
  deck(canyon?0xb68161:0x45644d)
  if(style===1)river()
  else{
   rock(65,66,41,(canyon?51:95)+17*style,canyon)
   for(let j=0;j<8;j++){
    const a=tau8*j+.19,d=29+r()*7
    rock(66+sin(a)*d,66+cos(a)*d,10+r()*8,10+r()*33,canyon)
   }
  }
  for(let j=0;j<28;j++){
   const k=j%7,x=20+k*15,d=j<14?0:1,t=j%14>=7?21:111
   if(style===1&&t===21&&j<14&&k>=2&&k<=4)continue
   tree((d?t:x)+r()*4-2,(d?x:t)+r()*5-2,canyon?3+r()*5:7+r()*12,canyon?0:1)
  }
  if(style===1)for(let i=0;i<19;i++)tree(26+r()*80,86+r()*23,11+r()*18,1)
 }
 function vessel(x,z,h){
  const p1=V(x,h,z),p2=V(x-8,.56,z),p3=V(x,.56,z)
  q(p1,p2,p3,p3,0xf1e4ca)
  q(V(x+.2,h*.81,z),V(x+8,1,z),V(x+.2,1,z),V(x+.2,1,z),teal)
  beam(x,-.9,z,x,h+1,z,.15,white)
  cube(x-8,z-1.45,x+7,z+1.45,-1.62,1.68,0xd1e0df)
  cube(x-4,z-.92,x+3,z+.92,-.05,1.18,0x4b81a8)
 }
 function lighthouse(x,z){
  const steps=[0,4,8,12,16,18,19,23,24,25.8],rad=[4.4,4,3.6,3.3,3,2.7,3.7,3.7,2.7,.25]
  for(let j=0;j<steps.length-1;j++){
   const point=(k,t)=>V(x+rad[t]*sin(k*TAU/12),steps[t],z+rad[t]*cos(k*TAU/12))
   for(let k=0;k<12;k++){
     const color=j===6?cream:j>=7?ink:j%2===0?0xe6e2d8:0xda482b
     const shade=new T.Color(color).multiplyScalar(.77+.35*cos(k*TAU/12))
     q(point(k,j),point(k+1,j),point(k+1,j+1),point(k,j+1),shade)
   }
  }
  soft(x,21,z,23,23,0xffbd82)
  soft(x,21,z,55,1.33,0xf7ddbf)
 }
 function shore(){
  const beach=name==='beach'
  // The shoreline is terraced below the drivable deck. Sandbanks leave a
  // water channel between each block and the adjacent street.
  const row=(i,j)=>V(66+(47+j*3.4)*sin(i*PI/12),.31-j*.7,66+(43+j*3.4)*cos(i*PI/12))
  for(let i=0;i<24;i++){
   const ctr=V(66,.31,66)
   q(ctr,row(i,0),row(i+1,0),ctr,beach?0xe5c69f:0xb2a080,'stone')
   for(let j=0;j<3;j++)q(row(i,j),row(i+1,j),row(i+1,j+1),row(i,j+1),beach?0xefdcb3:0x527785,'stone')
  }
  for(let j=0;j<9;j++)tree(66+37*sin(j*.698),66+34*cos(j*.698),7+r()*9,2)
  if(style===1)lighthouse(68,71)
  if(!beach&&style===0){villa(62,43,1);villa(81,78,3);tree(56,68,13,2);tree(78,57,14,2)}
  if(style===0&&beach){
   for(let j=0;j<8;j++){
     let x=42+(j%4)*15,z=j<4?48:77
     beam(x,0,z,x,4.4,z,.15,white)
     const a=k=>V(x+3.7*cos(k*PI/5),3.15,z+3.7*sin(k*PI/5))
     for(let k=0;k<10;k++)q(a(k),a(k+1),V(x,4.4,z),V(x,4.4,z),k%2?neon[j%5]:white)
     plane(x-1,z+1,x+1.6,z+3.5,.36,0xe06657)
   }
  }
  cube(29,56,46,72,.27,4.2,white,0xff936e,'lobby1')
  wall(28.8,55.7,46.2,72.3,4.4,4.9,0xebab70)
  soft(35,3,55,23,5,0xff677c)
  cube(11,55,30,77,-.5,.64,0x806447)
 }
 function bridge(){
  // Stay cables and concrete pylons sit entirely behind the crash barrier.
  // A suspended deck still connects every perpendicular crossing.
  for(let side of [-1,1]){
   const x=66+side*52
   for(let z of [32,100]){
     const y=style?21:32
     cube(x-1,z-1.05,x+1,z+1.05,-2,y+2,0x748eaa,white)
     cube(x-1.18,z-1.09,x+1.18,z+1.09,y,.29,teal)
     beam(x,y,z,x-side*6,1,z,.86,0x5a6e89)
     soft(x,y,z,6,6,teal)
     for(let k=1;k<6;k++){
       const target=z+(z===32?1:-1)*6*k
       beam(x,y-k*.9,z,x,1.5,target,.113,k%2?0xc0dbea:teal)
     }
   }
   beam(x,.92,11,x,.92,121,.27,0x75dced)
   for(let m=0;m<8;m++)beacon(x,17+m*14,1.45,teal)
  }
  vessel(56,43,24)
  if(style)vessel(81,81,15)
 }
 function industry(){
  const port=name==='port'
  if(!port||style===1)deck(0x777f92)
  else{
    cube(10.8,10.8,121.2,56,-2,2.23,0x556c85)
    cube(77,55,121.2,121.2,-2,2.24,0x556c85)
    vessel(37,86,17)
  }
  for(let row=0;row<5;row++){
   const x=24+row*17
   for(let t=0;t<3;t++){
    const z=16+10*t
    const count=1+((row+2*t+style*3)%3)
    for(let m=0;m<count;m++){
     const col=[0xa15939,0x4c7fc1,0xee7652,0x598b90,0xf7ba5d][(row+t+m+style)%5]
     cube(x,z,x+16,z+8,.24+3.52*m,3.5,col,steel,'container')
    }
   }
  }
  if(port){
   for(let x of [39,92]){
    for(let sign of [-1,1]){
     const a=x+9*sign
     beam(a,.1,29,a,29,44,2,coral)
     beam(a,.1,51,a,30,48,2,coral)
     beam(a,29,44,a,41,47,1.34,coral)
     beam(a,41,47,a,28,90,.3,steel)
     beam(a,41,47,a,28,15,.27,steel)
     beam(a,28,14,a,28,95,1.5,coral)
     beam(a,26,14,a,26,95,.38,cream)
     for(let j=0;j<15;j++)beam(a,j%2?26:28,14+j*5,a,j%2?28:26,19+j*5,.36,0xf99237)
     soft(a,41,47,6,6,coral)
    }
    cube(x-9,42,x+9,49,26,4,0xdbc281)
    for(let sign of [-1,1])beam(x+sign*5,28,71,x+sign*5,12,71,.14,ink)
    cube(x-7,68,x+7,74,9,3,0x679bbb,white,'container')
   }
  }else{
   cube(28,49,92,91,0,14,0x88989e,slateColor,'tower1')
   cube(27,48,93,92,13.7,.59,0xffae44,ink)
   for(let i=0;i<5;i++){
    const x=26+i*19,z=103
    for(let k=0;k<14;k++){
      const t=n=>V(x+8*sin(n*TAU/14),0,z+8*cos(n*TAU/14))
      const a=t(k),b=t(k+1),c=t(k),d=t(k+1)
      c.y=d.y=11
      q(a,b,d,c,new T.Color(0x8a9eb6).multiplyScalar(.82+.52*cos(k*TAU/14)))
      q(c,d,V(x,12,z),V(x,12,z),steel)
    }
    if(i%2)for(let j=0;j<6;j++){
     cube(x-1.66,99,x+1.66,102,10+j*7,7,j%2?0xe57647:0xffefe4)
     if(j===5)soft(x,52,100,8,10,coral)
    }
   }
  }
 }
 const tau8=TAU/8
 if(name==='canyon'||name==='hills')hill()
 if(name==='garden')garden()
 if(name==='coast'||name==='beach')shore()
 if(name==='bridge')bridge()
 if(name==='port'||name==='industrial')industry()
 if(name==='suburban'){
  deck(0x4e855e)
  for(let i=0;i<3;i++){
   for(let row=0;row<2;row++){
    const x=32+i*34,z=villaZ(row,i,style)
    villa(x,z,i+style+row,villaWidth(i,style))
    plane(x-2,z<66?11:108,x+2,z<66?25:121,.162,0xababa1,'stone')
    tree(x+9,z<66?18:114,8+r()*7,i%2?2:0)
    cube(x-11,z<66?14:116,x-4,z<66?15:117,.11,1.33,0x335953,0x569674)
    beacon(x-3,z<66?15:115,1.7,cream)
   }
  }
  for(const lane of [49,83]){
    plane(lane-4,11,lane+4,121,.15,0x867d77,'stone')
    plane(11,lane-4,121,lane+4,.152,0x867d77,'stone')
  }
  cube(57,57,75,75,.11,.42,0xe0d5b2)
  plane(57.5,57.5,74.5,74.5,.55,0x3087b4)
  for(const a of [57,75])for(const b of [57,75])beacon(a,b,1.34,teal)
 }
 if(name==='downtown'){
  deck()
  for(let i=0;i<3;i++)for(let j=0;j<3;j++){
    const k=i+3*j
    tower(34+32*i,34+32*j,towerWidth(k,style),20+r()*65+(k===4?74:0),k+style)
  }
  for(const lane of [50,82]){
   plane(lane-2.7,11,lane+2.7,121,.15,0x374250,'stone')
   plane(11,lane-2.7,121,lane+2.7,.152,0x374250,'stone')
  }
  for(let j=0;j<3;j++){
   tree(34+j*32,16,7+r()*6,2);tree(34+j*32,116,8+r()*5,2)
  }
 }
 if(name==='street'||name==='rail'||name==='parkLights'){
   // The side curbs are split at the centre so storefronts and park gates stay open.
   for(let j=0;j<4;j++){
     const P=(s,y,d=11.26)=>j===0?V(d,y,s):j===1?V(132-d,y,s):j===2?V(s,y,d):V(s,y,132-d)
     const bar=(a,b,y,t,d,col)=>q(P(a,y,d),P(b,y,d),P(b,t,d),P(a,t,d),col)
     bar(10.9,121.1,-1.89,.13,10.84,0x718299)
     for(let k=0;k<2;k++){
       const a=k?78:11,b=k?121:54
       if(name!=='parkLights'){
        bar(a,b,.15,.67,11.26,name==='rail'?0x2e485d:0x3b4454)
       bar(a,b,.68,.75,11.26,name==='rail'?teal:0xf6ac55)
       for(let u=a;u<b;u+=5)bar(u,u+.19,.13,1.1,11.3,0x8297aa)
       }
       const x=k?104:28
       beam(...P(x,0),...P(x,8.5),.14,steel)
       beam(...P(x,8.5),...P(x,9.1,8),.19,steel)
       beam(...P(x,9.1,8),...P(x,9.1,7),.28,cream)
       const lamp=P(x,9,7.3)
       soft(lamp.x,9,lamp.z,9,9,name==='rail'?teal:0xffcf8d)
     }
   }
 }
 if(name==='ridge'||name==='dune'){
  const ridge=name==='ridge',s=style+(ridge?0:3)
  const point=(i,j)=>V(11+i*step,sample(s,i,j),11+j*step)
  const bend=j=>12*sin(j*PI/22)*sin(j*.31+s)
  const uv=tiles.trail||[0,0,1,1]
  const band=(i,j)=>Math.max(0,Math.min(1,.5+((i-11)*5-bend(j))/22))
  // Bake broad tree shadows at the same shared contact vertices. Trim,
  // collision surfaces and the number of draws are unchanged.
  const first=solid.clr.length,paint=new T.Color()
  function shade(i,j){
    const rise=sample(s,i+1,j)-sample(s,i-1,j),side=sample(s,i,j+1)-sample(s,i,j-1)
    const hollow=Math.max(0,sample(s,i+1,j)+sample(s,i-1,j)+sample(s,i,j-1)+sample(s,i,j+1)-4*sample(s,i,j))
    const k=.83+.051*(rise-side)+.14*sin(i*.7+j*.38+s)+.08*sin(j*1.3-i)-.067*hollow
    return paint.set(ridge?0xba7967:0xffdcaa).multiplyScalar(k)
  }
  for(let j=0;j<cells;j++)for(let i=0;i<cells;i++){
    const a=point(i,j),b=point(i+1,j),c=point(i+1,j+1),d=point(i,j+1)
    const strip=band(i,j)<1&&band(i+1,j)>0||band(i,j+1)<1&&band(i+1,j+1)>0
    q(a,b,c,d,white,strip?'trail':'stone')
    let t=solid.uv.length-8,u=solid.clr.length-12
    for(let n=0;n<4;n++){
      const I=i+Number(n===1||n===2),J=j+Number(n>=2)
      const col=shade(I,J)
      solid.clr[u++]=col.r;solid.clr[u++]=col.g;solid.clr[u++]=col.b
      if(strip){
        solid.uv[t++]=(uv[0]+uv[2]*band(I,J))/2048
        solid.uv[t++]=1-(uv[1]+uv[3]*(J%2))/2048
      }
    }
  }
  // Reflective route poles, pennants, roadside vegetation and ground cover
  // share the same instanced cell and atlas as the contact mesh.
  const accent=ridge?0xff8e37:0x36fff0
  for(const j of [1,5,9,13,17,21]){
    for(const side of [-1,1]){
      const x=66+bend(j)+side*4.8,z=11+5*j,f=(x-11)/5,i=Math.floor(f)
      const h=sample(s,i,j)*(1-f+i)+sample(s,i+1,j)*(f-i)
      const end=j===1||j===21,y=h+(end?3.9:1.25)
      beam(x,h-.2,z,x,y,z,.108,ink)
      beam(x,y-.54,z,x,y,z,.122,accent)
      beam(x,y-.24,z,x,y-.12,z,.137,white)
      if(end){
        const x1=x+side*.9
        face(x,z,x1,z+.15,y-1.86,y-1.73,accent)
        face(x,z,x1,z+.15,y-1.73,y-1.41,ink)
        face(x,z,x1,z+.15,y-1.41,y-.41,accent)
        face(x,z,x1,z+.15,y-.41,y-.24,white)
        face(x,z,x1,z+.15,y-.24,y,accent)
      }
      soft(x,y-.2,z,2.7,2.7,accent)
    }
  }
  function groundShade(i,j){
    for(let row=Math.max(0,j-1);row<Math.min(cells,j+3);row++)
     for(let col=Math.max(0,i-1);col<Math.min(cells,i+3);col++){
       for(let k=0;k<4;k++){
         const dx=col+(k===1||k===2?1:0)-i-.42
         const dz=row+(k>=2?1:0)-j-.18
         const falloff=Math.max(0,1-.49*dx*dx-.79*dz*dz)
         const start=first+12*(row*cells+col)+3*k
         solid.clr[start]*=1-.52*falloff
         solid.clr[start+1]*=1-.46*falloff
         solid.clr[start+2]*=1-.33*falloff
       }
     }
  }
  // Leave both cross trails clear of trunks, including the side approaches.
  for(const j of [2,6,10,15,20])for(const side of [-1,1]){
    const i=11+side*(j===2||j===20?3:5+(r()*4|0))
    groundShade(i,j)
    const v=point(i,j),start=solid.v.length
    const count=solid.props.length
    tree(v.x,v.z,6+r()*5,ridge?1:2)
    for(let j=count;j<solid.props.length;j++)solid.props[j].y=v.y-.12
    for(let k=start+1;k<solid.v.length;k+=3)solid.v[k]+=v.y-.12
  }
  for(let n=0;n<100;n++){
    const j=1+(r()*21|0),i=1+(r()*21|0)
    if(Math.abs((i-11)*5-bend(j))<6)continue
    const v=point(i,j),h=.36+r()*.73
    for(let k=0;k<3;k++){
      const a=k*PI/3+n,dx=h*cos(a),dz=h*sin(a)
      face(v.x-dx,v.z-dz,v.x+dx,v.z+dz,v.y-h*.32,v.y+h,ridge?0x91aa87:0xd7ecae,'canopy')
    }
  }
 }
 if(name==='end'){
  wall(1.5,0,1.9,132,0,1.4,0x263745)
  for(let j=0;j<12;j++)face(1.45,j*11,1.45,(j+1)*11,.46,1.2,white,'stripe')
  for(let j of [12,63,112])beacon(1.7,j,2.34,coral)
 }
 if(landmarkStyles[name])buildLandmark(name,style,{q,face,plane,cube,beam,soft,tree,deck,rock})
 return [solid,trim,water,halo]
}

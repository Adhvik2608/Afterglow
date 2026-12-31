import {packed} from './gpu-packing.js'
// Streetside hotels, marquees, balconies and illuminated palms of Vesper Bay.
import * as T from 'three'

const PI=Math.PI, TAU=PI*2
const V=(...args)=>new T.Vector3(...args)
const seeded=s=>()=>((s=Math.imul(s,1664525)+1013904223|0)>>>0)/4294967296
const names=[
  ['LUCKY STAR','LUCKY','#ff2775','#ffdf93','★'],
  ['MARLIN HOUSE','MARLIN','#38deff','#81ffe3','◆'],
  ['PEARL EXCHANGE','PEARL','#f984ff','#c4f8ff','◇'],
  ['TIDE BANK','TIDE','#5effcc','#d3ff78','▲'],
  ['VESPER','VESPER','#ff7822','#ffb65e','V'],
  ['SHORE DRIVE','SHORE','#55caff','#ffc48a','●'],
  ['E L E C T R A','CLUB','#ff288c','#ffb448','✧'],
  ['RIVIERA','RIVA','#73e8ff','#ff8bc6','◆'],
  ['AZUL HOTEL','AZUL','#35c5ff','#9affee','◇'],
  ['PALM ROOM','PALMS','#ff7861','#ffd77a','✦'],
  ['E C L I P S E','ORBIT','#9c8fff','#d3ffff','◉'],
  ['A F T E R G L O W','HOTEL','#ff4933','#ffcb87','A'],
  ['A Q U A','AQUA','#1bfdf6','#a6ffdd','◆'],
  ['NŌVA','NOVA','#ff4cbe','#ffd4e7','✦'],
  ['THE BROADWAY','GRAND','#f79b34','#ffdb9f','★'],
  ['B A S S L I N E','MUSIC','#59aaff','#ada3ff','◈']
]
const size=2048, square=[1928,1928,96,96]
const neonColor=s=>new T.Color(s).lerp(new T.Color(0xe7f5ff),.21)
function makeAtlas(){
 const rand=seeded(604)
 const canvas=document.createElement('canvas')
 canvas.width=canvas.height=size
 const c=canvas.getContext('2d')
 const patches={}
 const region=(name,x,y,w,h,fn)=>{
   c.save()
   c.translate(x,y);c.beginPath();c.rect(0,0,w,h);c.clip()
   fn(w,h)
   c.restore()
   patches[name]=[x+2,y+2,w-4,h-4]
 }
 function paint(x,y,w,h,clr){c.fillStyle=clr;c.fillRect(x,y,w,h)}
 function grad(x,y,w,h,cols,vert=true){
   let g=c.createLinearGradient(x,y,x+(vert?0:w),y+(vert?h:0))
   cols.forEach((col,i)=>g.addColorStop(i/(cols.length-1),col))
   paint(x,y,w,h,g)
 }
 // Four upper-story window patterns. Color is baked into the atlas so mirrored
 // geometry and the direct scene share the same bright windows.
 for(let i=0;i<4;i++){
   region('tower'+i,i*512,0,512,512,(w,h)=>{
     const n=i%2?8:12,m=i===2?16:8,bw=w/n,bh=h/m
     let sky=['#22395c','#142741','#193753','#1d2842'][i]
     grad(0,0,w,h,['#335079',sky,'#112035'])
     for(let u=0;u<n;u++)for(let v=0;v<m;v++){
        let x=u*bw,y=v*bh,on=rand()>(i===2?.72:.56),warm=rand()>.42
        let wx=x+2,wy=y+3,ww=bw-4,wh=bh*(i%2?.67:.81)
        if(on){
          let mid=warm?['#57332b','#ad7255','#ffdb94','#785048'][rand()*4|0]:['#366793','#8aa6bc','#5b8cb7','#35627e'][rand()*4|0]
          grad(wx,wy,ww,wh,[warm?'#f8bd84':'#dcecff',mid,mid,warm?'#281e2d':'#162b45'])
          paint(wx+ww*.3,wy+1,ww*.4,1.7,warm?'#fffae2':'#fff')
          if(rand()>.35){
             let d=ww*(rand()*.36+.04)
             grad(wx,wy,d,wh,['#111e37ed','#0d112899','#2639546a'],false)
             grad(wx+ww-d*.8,wy,d*.8,wh,['#17213288','#29374bdd','#071020a2'],false)
          }
          if(rand()>.5)paint(wx+ww*.25,wy+wh*.72,ww*.72,wh*.31,'#091224a9')
        }else grad(wx,wy,ww,wh,[sky,'#102239','#0c1a2f'])
        paint(wx+ww*.5,wy,1.5,wh,'#122239c9')
        paint(x,y,bw,3,'#070f21')
        if(i===1){
          paint(x,y+bh-13,bw,5,'#03091aab');paint(x,y+bh-12,bw,1.6,'#5aa4bf')
          paint(x,y+bh-3,bw,2,'#162336')
        }
        if(i===3)paint(x,y,4,bh,'#55678d')
     }
   })
   region('lobby'+i,i*512,512,512,192,(w,h)=>{
     const color=['#f8975b','#7bdfff','#fb72bf','#b090ff'][i]
     grad(0,0,w,h,['#0c1126',color,'#352840','#936151','#110b20'])
     // Lit coffered ceilings and recessed bulkheads give each venue a
     // distinct interior without another street pass or a second mesh.
     for(let j=0;j<12;j++){
       const a=j*48-28
       c.beginPath();c.moveTo(a,0);c.lineTo(a+8,0)
       c.lineTo(83+a*.68+4,43);c.lineTo(83+a*.68,43)
       c.fillStyle='#0c101d94';c.fill()
     }
     paint(0,40,512,3,'#151627a6')
     paint(0,43,512,1,'#fff3c688')
     // Interior rafters and hanging shades.
     for(let j=0;j<5;j++){
       let x=55+j*95
       paint(x-1,0,2,47,'#161526')
       c.beginPath();c.moveTo(x-14,52);c.lineTo(x+14,52);c.lineTo(x+5,44);c.lineTo(x-5,44);c.closePath()
       c.fillStyle='#120f1c';c.fill()
       c.shadowBlur=12;c.shadowColor=color
       paint(x-11,52,22,3,'#fff2cf')
       c.shadowBlur=0
     }
     if(i===0||i===2){
       for(let j=0;j<14;j++){
         let x=10+36*j
         paint(x,76,27,41,'#151d2d')
         paint(x+2,76,22,37,'#704d4f')
         for(let k=0;k<12;k++)paint(x+2+(k%4)*6,81+Math.floor(k/4)*11,4,7,rand()<.5?color:'#efc37a')
       }
       paint(0,115,w,5,'#ffe2bc');paint(0,120,w,24,'#251e2a')
     }else{
       for(let j=0;j<5;j++){
         let x=j*124
         grad(x,0,25,170,['#2d2132','#59405b','#0a1128'],false)
         paint(x,25,25,1,'#ffcfd0')
         paint(x,82,25,2,'#ffcfd0')
         for(let k=0;k<3;k++){
           let y=75+k*10
           paint(x+40,y,67,2,k===2?color:'#301931')
         }
       }
       paint(0,124,w,28,'#241930d8')
     }
     for(let j=0;j<3;j++){
       const u=31+168*j
       paint(u,61,102,23,'#101527')
       paint(u+2,63,98,1,color)
       c.fillStyle=j===1?'#fff4db':color
       c.font='italic 900 13px Arial';c.textAlign='center'
       const boards=[['BISTRO','SUPPER CLUB','LIVE JAZZ'],['POOL','SKY LOUNGE','SPA'],['MUSIC','DANCE HALL','LIVE SETS'],['GALLERY','THE SUITE','LOBBY']]
       c.fillText(boards[i][j],u+51,78,93)
     }
     for(let j=0;j<13;j++){
       let x=rand()*w,y=98+rand()*9
       c.fillStyle='#241d27';c.beginPath();c.ellipse(x,y-5,5,6.2,0,0,TAU);c.fill()
       c.fillStyle='#222030';c.beginPath();c.ellipse(x,y+12,8.6,15,0,0,TAU);c.fill()
       paint(x-7,y+3,1,12,color)
       paint(x-10,y+18,20,5,'#282331');paint(x-3,y+22,6,27,'#181827')
     }
     grad(0,0,w,h,['#131e4040','#1f203625','#142134c4'])
     for(let u=0;u<7;u++){
       let x=u*86
       paint(x-4,0,7,h,'#0a1728');paint(x-3,0,1,h,'#4a6870')
       if(u<6&&rand()>.4)grad(x,0,82,h,['#a8f4ff4c','#10274611','#0c163b11'],false)
     }
     paint(0,8,w,8,'#183453');paint(0,165,w,30,'#131928')
     paint(0,162,w,3,color)
     for(let a=0;a<w;a+=23){
       paint(a,167,2,24,'#070f1b')
       paint(a+2,167,1,24,'#99b6d43c')
     }
     for(let a of [5,464]){
       grad(a,88,43,72,['#1e2938','#493a33','#0f1724'])
       paint(a+3,91,37,66,'#101c2a')
       c.fillStyle='#fff4d3';c.font='bold 10px Arial';c.textAlign='center'
       c.fillText(['MENU','SPA','LIVE','ART'][i],a+21,106,32)
       for(let j=0;j<6;j++)paint(a+8,112+j*6,17+(j*7)%11,1.35,j%2?color:'#c0bfa9')
       paint(a,158,43,2,color)
     }
   })
 }
 for(let i=0;i<16;i++){
    let [name,stack,hot,cool,symbol]=names[i]
    region('shop'+i,(i%4)*512,704+(i>>2)*112,512,112,(w,h)=>{
     grad(0,0,w,h,['#23243a',hot+'a6','#142035'])
     paint(0,8,w,h-16,'#13152ce0')
     for(let j=0;j<42;j++)paint(8+j*12,10,1,h-20,'#060e2046')
     for(let j of [6,103]){
       if(i%3===0)for(let l=0;l<39;l++)paint(l*13+5,j-2,4,4,'#fff0a9')
       else paint(0,j,w,2,hot)
     }
     c.textAlign='center';c.textBaseline='middle';c.font=(i%3===0?'italic 800 61px "Barlow Condensed"':'bold 50px Arial')+',sans-serif'
     c.shadowColor=hot;c.shadowBlur=15;c.fillStyle=hot
     c.fillText(name,256,59,448);c.fillText(name,256,59,448)
     c.shadowBlur=5;c.fillStyle=i%3===0?'#fff4eb':'#fbf6ff';c.fillText(name,256,59,448)
    })
    region('blade'+i,i*128,1152,128,512,(w,h)=>{
     grad(0,0,w,h,['#161b2e',hot+'80','#121324',hot+'60','#131424'],false)
     paint(10,5,108,h-10,'#111023d9');c.shadowBlur=8;c.shadowColor=hot
     c.strokeStyle=hot;c.lineWidth=4;c.strokeRect(8,6,w-16,h-12)
     c.lineWidth=1;c.strokeStyle='#ffe8f1';c.strokeRect(8,6,w-16,h-12)
     c.fillStyle=cool;c.font='bold 57px Arial';c.textBaseline='middle';c.textAlign='center'
     c.fillText(symbol,64,45,76)
     paint(24,84,80,2,hot)
     let lh=397/stack.length
     c.font='bold '+Math.round(lh*.89)+'px Arial'
     for(let j=0;j<stack.length;j++){
       let y=95+(j+.55)*lh
       c.shadowColor=hot;c.shadowBlur=11;c.fillStyle=hot
       c.fillText(stack[j],64,y,80);c.fillText(stack[j],64,y,80)
       c.fillStyle='#fffaff';c.shadowBlur=4;c.fillText(stack[j],64,y,80)
     }
    })
 }
 region('leaf',0,1664,256,384,(w,h)=>{
   c.lineCap='round';c.strokeStyle='#f6ffff';c.lineWidth=4;c.beginPath();c.moveTo(128,18);c.lineTo(128,h-12);c.stroke()
   for(let j=0;j<52;j++){
    let t=j/52,y=15+t*349
    for(let a of [-1,1]){
     let span=(.56+rand()*.44)*Math.pow(Math.sin(t*PI*.94),.68)*118
     let b=y-13-40*Math.sin(t*PI*.6)
     c.fillStyle=['#83a177','#91ae75','#bad68a','#dce998'][rand()*4|0]
     c.beginPath();c.moveTo(128,y+5);c.quadraticCurveTo(128+a*span*.47,b+17,128+a*span,b)
     c.quadraticCurveTo(128+a*span*.53,b+4,128,y-4);c.fill()
    }
   }
 })
 region('crowd',256,1664,1152,384,(w,h)=>{
   for(let j=0;j<65;j++){
    let x=rand()*w,y=103+rand()*59
    let clr=['#112640','#cf685d','#274772','#102939','#338891','#334d72','#feeedd','#18414c'][rand()*8|0]
    let skin=['#c98b70','#b7845e','#8d5350','#eaaf95'][rand()*4|0]
    paint(x-13,y+97,17,146,'#111929');paint(x+8,y+97,17,146,'#0d1729')
    c.fillStyle=clr;c.beginPath();c.ellipse(x,y+71,25,57,0,0,TAU);c.fill(); paint(x-24,y+47,3,27,'#b57a88')
    c.beginPath();c.arc(x,y+3,17,0,TAU);c.fillStyle=skin;c.fill()
    c.beginPath();c.arc(x,y,18,PI,TAU);c.fillStyle='#131c2b';c.fill()
    if(j%3){
     c.strokeStyle=skin;c.lineWidth=10;c.beginPath();c.moveTo(x+22,y+29);c.lineTo(x+16+rand()*34,y-12);c.lineTo(x+12,y-53);c.stroke()
     if(j%2){paint(x+9,y-69,12,19,'#192d4a');paint(x+11,y-67,6,6,'#feffff')}
    }
   }
   paint(0,203,w,170,'#101924'); for(let k=0;k<60;k++)paint(k*20,215,4,144,'#1b2233')
   paint(0,203,w,4,'#62bfe3')
 })
 region('lamp',1408,1664,512,128,(w,h)=>{
   grad(0,0,w,h,['#32142a','#f4ac72','#57282e'])
   for(let j=0;j<18;j++)for(let k=0;k<4;k++){
     let x=j*28+15,y=k*31+16
     c.fillStyle='#ffe4ba';c.beginPath();c.arc(x,y,5,0,TAU);c.fill()
   }
 })
 region('fade',1408,1792,256,240,(w,h)=>{
   let g=c.createRadialGradient(128,120,0,128,120,120)
   for(let i=0;i<9;i++)g.addColorStop(i/8,'rgba(255,255,255,'+Math.pow(1-i/8,3.6)+')')
   paint(0,0,w,h,g)
 })
 region('strip',1664,1792,256,224,(w,h)=>grad(0,0,w,h,['#ffffff00','#ffffff0a','#ffffff43','#fffffff0','#ffffff43','#ffffff0a','#ffffff00']))
 paint(...square,'#fff')
 let map=new T.CanvasTexture(canvas)
 map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
 return {map,patches}
}

class Sheet{
 constructor(tiles){this.props=[];this.v=[];this.idx=[];this.uv=[];this.clr=[];this.tiles=tiles}
 quad(a,b,c,d,color=0xffffff,tile='',flip=false,lo=0,hi=1,bottom=0,top=1){
    let n=this.v.length/3
    const rgb=color.isColor?color:new T.Color(color)
    for(const p of [a,b,c,d]){this.v.push(p.x,p.y,p.z);this.clr.push(rgb.r,rgb.g,rgb.b)}
    const [x,y,w,h]=this.tiles[tile]||square
    let l=(x+w*lo)/size,r=(x+w*hi)/size,base=1-(y+h*(1-bottom))/size,cap=1-(y+h*(1-top))/size
    if(flip)[l,r]=[r,l]
    this.uv.push(l,base,r,base,r,cap,l,cap)
    this.idx.push(n,n+1,n+2,n,n+2,n+3)
 }
 make(mat){
   const g=new T.BufferGeometry()
   g.setAttribute('position',new T.Float32BufferAttribute(this.v,3))
   g.setAttribute('color',packed('color',this.clr,3))
   g.setAttribute('uv',packed('uv',this.uv,2))
   g.setIndex(this.idx);g.computeBoundingSphere()
   if(this.props.length)g.userData.props=this.props
   if(this.cards)g.userData.cards=this.cards
   return new T.Mesh(g,mat)
 }
}
const streetPalette=[0x21324a,0x3d4d66,0x334060,0x232e48]
const lampPalette=[0x76fde9,0xff8552,0xe956a8,0x54d0ff]
function facade(o,g,route,s,side,id,r,streetWidth,style){
 const theta=route.yaw(s),base=route.pt(s)
 const dx=-Math.sin(theta),dz=-Math.cos(theta)
 const point=(u,d,y)=>V(base.x+dx*u-side*dz*d,y,base.z+dz*u+side*dx*d)
 const white=0xffffff, dark=0x10192b
 let w=streetWidth/2
 const d=15.3+r()*1.85
 const col=new T.Color(names[id][2]),glow=neonColor(names[id][2]),accent=neonColor(names[id][3])
 const accentWalls=col.clone().multiplyScalar(.32).add(new T.Color(0x253143))
 const darkGlass=new T.Color(streetPalette[id%4])
 const tower=id%4
 const lightTint=col.clone().lerp(new T.Color('#fffaf5'),.58)
 const h=[17,28,24,32,18,15,27,18,31,23,27][id%11]+Math.floor(r()*3)*3
 // Frontage, street-facing side and soffit.
 function front(l,b,y,z,e,clr,tile='',batch=o,lo=0,hi=1){
   batch.quad(point(l,e,y),point(b,e,y),point(b,e,z),point(l,e,z),clr,tile,side>0,lo,hi)
 }
 function end(u,b,e,y,z,clr,tile='',batch=o,lo=0,hi=1){
   batch.quad(point(u,b,y),point(u,e,y),point(u,e,z),point(u,b,z),clr,tile,side<0,lo,hi)
 }
 function underside(l,b,e,f,y,clr,tile=''){
   o.quad(point(l,e,y),point(b,e,y),point(b,f,y),point(l,f,y),clr,tile)
 }
 function block(l,b,e,f,y,z,clr,edge=clr,soffit=dark){
   front(l,b,y,z,e,clr)
   end(l,e,f,y,z,edge);end(b,e,f,y,z,edge)
   underside(l,b,e,f,y,soffit)
   underside(l,b,e,f,z,edge)
 }
 const wing=id%2===1?1:-1
 // Faceted street corner, backed by the lobby and a higher tower.
 const setback=style===0?3.7:1.6
 const corner=d+setback
 block(-w,w,d+.18,d+16,-.5,6.32,0x1e2b39,0x182737)
 let sections=w>12?2:1
 for(let i=0;i<sections;i++){
   let a=-w+i*2*w/sections
   front(a,a+2*w/sections,.28,5.85,d,lightTint,'lobby'+tower)
 }
 for(let k=-1;k<=1;k++)block(k*(w-.24)-.23,k*(w-.24)+.23,d-.38,d+.08,0,5.4,accentWalls,dark)
 // Internal wings have different heights, allowing silhouettes to overlap.
 for(let tier=0;tier<(style===2?2:1);tier++){
   let y=tier===0?6:h
   let z=tier===0?h:h+Math.round(12+25*r())
   let a=tier?-w*.79:-w, b=tier?w*.65:w
   let e=tier?corner+3:corner
   let ny=Math.max(1,Math.round((z-y)/26))
   for(let j=0;j<ny;j++){
     let y1=y+(z-y)*j/ny,y2=y+(z-y)*(j+1)/ny
     front(a,b,y1,y2,e,lightTint,'tower'+tower)
     end(a,e,d+15,y1,y2,0xa7b2c8,'tower'+((tower+1)%4))
     end(b,e,d+15,y1,y2,0x8e9cbf,'tower'+tower)
   }
   front(a,b,y,z,e+15,dark)
   block(a-.2,b+.2,e-.45,d+15,z-.22,z+.26,accentWalls,darkGlass,0x1d2b41)
   front(a-.19,b+.19,z+.04,z+.21,e-.47,glow)
   end(a-.21,e-.47,d+15,z+.04,z+.21,glow)
   if(!tier){
    for(let j of [-1,1]){
     let u=j*(w-.5)
     block(u-.44,u+.44,e-.61,e+.04,6,z+.45,darkGlass,accentWalls)
     front(u-.14,u+.14,6,z+.33,e-.63,j===wing?accent:glow)
    }
   }
 }
 if(style===0){
   // Rounded Deco balcony stacks with lit soffits, recessed railings and a
   // terrazzo edge. Rounded ends read in silhouette as the cars pass.
   let rows=Math.max(3,Math.floor((h-6)/4.5)),step=(h-6)/rows
   let chain=[]
   for(let u of [-1,1])for(let j=0;j<=3;j++){
     let a=PI/6*(u===1?j:3-j)
     chain.push([u*(w-3+Math.sin(a)*3),d+3-Math.cos(a)*3])
   }
   for(let j=0;j<=rows;j++){
    let y=6.35+j*step
    for(let k=0;k<chain.length-1;k++){
     let [a,e]=chain[k],[b,f]=chain[k+1]
     let facet=(bottom,top,color,add=0)=>{
      o.quad(point(a,e+add,y+bottom),point(b,f+add,y+bottom),point(b,f+add,y+top),point(a,e+add,y+top),color)
     }
     o.quad(point(a,e,y-.23),point(b,f,y-.23),point(b,corner,y-.23),point(a,corner,y-.23),j%2?0x243448:0x37485f)
     facet(-.23,.09,accentWalls)
     facet(.09,.25,glow)
     if(j!==rows)facet(.25,.96,0x314965,.02)
    }
    front(-w+3,w-3,y-.85,y+1,d-.06,col,'strip',g)
   }
 }else if(style===1){
   // Illuminated fins and stepped crowns.
   let u=(w-2.6)*wing
   for(let k=-1;k<=1;k++){
    let a=u+k*1.45,t=h+3.5-Math.abs(k)*1.65
    block(a-.55,a+.55,d-.01,d+5,5.85,t,accentWalls,0x162439)
    front(a-.11,a+.11,5.8,t-.29,d-.04,glow)
    end(a-.56,d,d+1.5,t-.24,t-.06,accent)
   }
   for(let j=0;j<3;j++){
     let y=h-2.4+j*.75
     front(-w,w,y,y+.21,corner-.11,glow)
     end(-w-.008,corner,d+15,y,y+.21,glow)
   }
 }else if(style===2){
   let k=Math.round((h-6)/3.8)
   for(let j=0;j<=k;j++){
    let a=6+(h-6)*j/k
    block(-w,w,corner-.73,corner+.01,a,a+.32,darkGlass,accentWalls,dark)
    if(j%2===0)front(-w,w,a+.18,a+.33,corner-.77,glow)
   }
   let u=(w-1.7)*wing
   block(u-.95,u+.95,d-.22,d+3,5.6,h+1,accentWalls,0x112342)
   front(u-.72,u-.58,5.72,h+.9,d-.24,glow)
   front(u+.58,u+.72,5.72,h+.9,d-.24,glow)
 }else{
   let u=(w-2.4)*wing
   block(u-1.32,u+1.32,d+.06,corner+.1,6,h+4,accentWalls,0x101c37)
   for(let j=-1;j<=1;j++)front(u+j*.62-.09,u+j*.62+.09,6.2,h+3.6,d+.01,accent)
   for(let j=1;j<4;j++){
    let y=6.5+j*.72
    front(-w,w,y,y+.32,corner-.25,glow)
    end(-w-.02,corner-.25,d+15,y,y+.32,glow)
   }
 }
 // Lobby canopy, suspended marquee and white pin bulbs.
 const x=Math.min(w-.28,8.9),depth=Math.max(12.95,d-2.75)
 block(-x,x,depth,d+.61,4.22,6.3,accentWalls,darkGlass,dark)
 front(-x,x,4.34,6.21,depth-.035,white,'shop'+id)
 front(-x,x,4.22,4.35,depth-.04,glow)
 front(-x,x,6.2,6.32,depth-.04,glow)
 for(let sign of [-1,1]){
  let a=(x+.026)*sign
  end(a,depth,d+.58,4.21,4.35,glow);end(a,depth,d+.58,6.16,6.29,glow)
  end(a,depth,d+.58,4.77,4.96,accent)
 }
 underside(-x+.14,x-.14,depth+.19,d,4.20,lightTint,'lamp')
 front(-x,x,2.7,7.8,depth-.12,col,'strip',g)
 // A two-sided blade sign. End faces are mapped separately so names stay legible.
 const u=(id%2===0?-w*.62:-w*.49), bladeW=id%3===0?2.05:1.8,bladeH=bladeW*4.38
 const e=Math.max(d-4.13,11.93),start=6.55+(id%3)*.89
 if(s<165||route.L-s<150||r()>.23){
   for(let y of [start+.71,start+bladeH-.63]){
    end(u,e,d+4,y,y+.21,0x151f2e)
    front(u-.11,u+.11,y,y+.21,e+.05,0x131d2c)
   }
   end(u-.32,e,e+bladeW,start,start+bladeH,white,'blade'+id)
   o.quad(point(u+.28,e+bladeW,start),point(u+.28,e,start),point(u+.28,e,start+bladeH),point(u+.28,e+bladeW,start+bladeH),white,'blade'+id,side<0)
   front(u-.32,u+.28,start,start+bladeH,e,darkGlass)
   for(let k of [-.31,.14])front(u+k,u+k+.14,start,start+bladeH,e-.02,glow)
   end(u-.44,e-3,e+bladeW+3,start-3,start+bladeH+3,col.clone().multiplyScalar(1.7),'fade',g)
   underside(u-.32,u+.28,e,e+bladeW,start,accent)
 }
 // Small groups of spectators, physically set back from the racing line.
 if((r()<.68||s<115)&&route.L>132){
  const k=route.bend(s)
  const u=wing*(w-6.5)*.83/(1-k*side*11.68), e=side*11.67
  const left=s+u-5.05,right=s+u+5.05
  o.quad(route.pt(left,e,.16),route.pt(right,e,.16),route.pt(right,e,2.81),route.pt(left,e,2.81),lightTint,'crowd',side>0)
 }
}
function palm(o,g,route,s,side,r){
 const base=route.pt(s,side*(11.53+r()*.73),.14)
 o.props?.push({x:base.x,z:base.z,y:base.y,r:.2,h:6,type:'wood'})
 const height=7.15+r()*4.3,tilt=route.pt(s+2*r()-1,side*(11.75+1.2*r()),.12+height)
 const tint=new T.Color(lampPalette[r()*4|0]),dark=new T.Color(0x132137)
 const rot=r()*TAU
 function knot(k,a,t=0){
   let v=base.clone().lerp(tilt,k),radius=.208-.067*k+t
   v.x+=Math.sin(k*PI)*.22+radius*Math.cos(a)
   v.z+=Math.sin(k*PI)*.15+radius*Math.sin(a)
   return v
 }
 for(let j=0;j<6;j++){
   let a=j*PI/3,b=a+PI/3
   let color=new T.Color(0x594335).lerp(tint,.12+.11*Math.cos(a*.9))
   for(let k=0;k<3;k++){
     let q=k*.333,f=q+.334
     o.quad(knot(q,a),knot(q,b),knot(f,b),knot(f,a),color.clone().lerp(dark,k===0?.3:k===1?.72:.9))
   }
   o.quad(knot(0,a,.32),knot(0,b,.32),knot(.064,b,.38),knot(.064,a,.38),dark)
   o.quad(knot(.064,a,.38),knot(.064,b,.38),knot(.074,b,.37),knot(.074,a,.37),neonColor(tint))
   o.quad(knot(.074,a,.37),knot(.074,b,.37),knot(.074,b),knot(.074,a),dark)
 }
 for(let j=0;j<4;j++){
  let a=j*PI*.5,b=a+PI*.5
  o.quad(knot(.975,a,.225),knot(.975,b,.225),knot(1.04,b,.105),knot(1.04,a,.105),0x1c2a32)
 }
 for(let i=0;i<13;i++){
   let a=rot+i*2.399963,radius=(i>8?1.9:3.1)+r()*.91,rise=i>8?2.7+r()*.75:1.2+r()*1.2
   let fall=i>8?1.32:1.93+r()*1.36,roll=(r()-.5)*1.72
   let dx=Math.cos(a),dz=Math.sin(a)
   const knot=(t,u)=>{
    let d=t*radius,width=(.56+Math.sin(t*PI)*.17)*u
    return V(tilt.x+dx*d-dz*width,tilt.y+rise*t-fall*t*t+roll*width,tilt.z+dz*d+dx*width)
   }
   let shade=dark.clone().lerp(new T.Color(0x45633d),.61+r()*.39).lerp(tint,i>8?.008+r()*.018:.014+r()*.034)
   for(let j=0;j<3;j++){
    let b=j/3,e=b+1/3
    o.quad(knot(b,-1),knot(b,1),knot(e,1),knot(e,-1),shade,'leaf',false,0,1,b,e)
   }
 }
 let p=s=>route.pt(s,side*11.71,-.10)
 let a=p(s-1.63),b=p(s+1.63)
 g.quad(a,b,b.clone().add(V(0,1.61,0)),a.clone().add(V(0,1.61,0)),tint.clone().multiplyScalar(.66),'fade')
}
export function makeBoulevard(group,route){
 const rng=seeded(130472)
 const {map,patches}=makeAtlas()
 const solid=new T.MeshBasicMaterial({map,vertexColors:true,side:T.DoubleSide,alphaTest:.35})
 const halo=new T.MeshBasicMaterial({map,vertexColors:true,side:T.DoubleSide,transparent:true,blending:T.AdditiveBlending,depthWrite:false,opacity:.54})
 halo.forceSinglePass=true
 const sectors=[]
 const runs=[
  [0,165,false],[165,316,true],[640,925,true],[925,1235,false],[1760,2200,false],[2270,route.L,false]
 ]
 let serial=0
 const mark=[[7,0,14,6,5,2,13,4],[1,9,12,10,3,15,8,11]]
 for(let [start,stop,water] of runs){
   const count=Math.ceil((stop-start)/112),span=(stop-start)/count
   for(let m=0;m<count;m++){
    const a=start+span*m,b=a+span
    const o=new Sheet(patches),g=new Sheet(patches)
    let n=Math.round(span/27)
    for(let j=0;j<n;j++){
     for(let side of [-1,1]){
      let s=a+span*(j+.5)/n
      let k=Math.max(-.026,Math.min(.026,route.bend(s,span/n*.5)))
      let width=span/n*(1-16*k*side)
      if(side===1||!water){
       let id=mark[side===1?0:1][serial%8]
       if(s>316)id=(id+Math.floor(start/230)*3)%16
       const style=s<165?(serial*3+(side===1?1:0))%4:rng()*4|0
       facade(o,g,route,s,side,id,rng,width*(.85+.116*rng()),style)
      }
     }
     serial++
    }
    for(let side of [-1,1]){
     let n=a===0?5:Math.round(span/(water&&side===-1?12.8:16.5))
     for(let j=0;j<n;j++){
       let t=a+span*(j+.28+.28*rng())/n
       if(a===0)t=[5.5,18.7,45,59,73][j]
       palm(o,g,route,t,side,rng)
     }
    }
    const block=new T.Group()
    block.add(o.make(solid),g.make(halo))
    group.add(block)
    sectors.push({block,mid:(a+b)/2,half:span*.5})
   }
 }
 return function updateBoulevard(s,distance=220){
   let x=s%route.L
   if(x<0)x+=route.L
   for(let {block,mid,half} of sectors){
      let d=Math.abs(mid-x)
      block.visible=Math.min(d,route.L-d)<distance+half
   }
 }
}

export {makeAtlas,Sheet,facade,palm}

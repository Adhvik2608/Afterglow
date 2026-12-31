// Painted once per session, reused by the no-WebGL street renderer.
// Integer source pixels are intentional. No texture is needed from the network.
export const neon=['#4cecff','#ff4586','#ffac4d','#74ffbf','#ab8bff','#ff594d','#bafaff']
export const paint=['#68bbf5','#cf4e43','#77dcc6','#e1dfda','#496591','#fbb75a','#aa80dc','#67677a']
export const ink='#080f21',ice='#f4ffff',tau=Math.PI*2
export function rect(c,x,y,w,h,color){c.fillStyle=color;c.fillRect(x,y,w,h)}
export function ring(c,x,y,r,w,color){
 c.strokeStyle=color;c.lineWidth=w;c.beginPath();c.arc(x,y,r,0,tau);c.stroke()
}
export function line(c,x,y,u,v,width,col){
 c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.lineWidth=width;c.strokeStyle=col;c.stroke()
}
function surface(w,h){
 const b=document.createElement('canvas')
 b.width=w;b.height=h
 return b.getContext('2d')
}
function glow(tint){
 const c=surface(80,80),g=c.createRadialGradient(40,40,0,40,40,40)
 g.addColorStop(0,tint+'f2');g.addColorStop(.12,tint+'a0');g.addColorStop(.44,tint+'42')
 g.addColorStop(1,tint+'00')
 rect(c,0,0,80,80,g)
 return c.canvas
}
function beam(){
 const c=surface(96,160)
 const g=c.createLinearGradient(0,0,0,160)
 g.addColorStop(0,'#a8caff00');g.addColorStop(.52,'#9ddfff18')
 g.addColorStop(.84,'#b4e0ff55');g.addColorStop(1,'#deffffd1')
 c.fillStyle=g;c.beginPath()
 c.moveTo(0,0);c.lineTo(96,0);c.lineTo(56,160);c.lineTo(40,160);c.fill()
 return c.canvas
}
function highrise(id,r){
 const c=surface(144,156),a=neon[id],trim='#384269'
 // Recessed roof, machine room, skylight and two rotating-fan housings.
 rect(c,5,4,134,148,ink);rect(c,8,6,128,142,'#1e2d4c')
 for(let i=0;i<12;i++){
   rect(c,10+i*10.6,133,9,13,r()>.46?a:'#1c3659')
   rect(c,8,16+i*9,128,1,'#364361')
 }
 rect(c,6,126,132,2,a)
 rect(c,8,8,128,115,'#313d60')
 rect(c,10,11,124,109,'#121b33')
 for(let k=0;k<7;k++)for(let j=0;j<6;j++){
   rect(c,13+k*17,13+j*17,16,16,r()>.5?'#202d4a':'#222c49')
 }
 for(let i=0;i<260;i++)rect(c,13+r()*111,14+r()*96,1,1,'#727da743')
 rect(c,5,5,134,2,a);rect(c,136,5,2,119,a);rect(c,5,5,2,119,a)
 const x=id%2?23:81
 rect(c,x-5,22,41,80,'#0710258a')
 for(let j=0;j<2;j++){
   const y=19+j*38
   rect(c,x,y,32,32,'#606988');rect(c,x+2,y+2,28,28,trim)
   ring(c,x+16,y+16,11,2,'#8391b8');ring(c,x+16,y+16,8,6,'#151c30')
   for(let k=0;k<7;k++){
    const a=k*tau/7
    line(c,x+16+Math.cos(a)*4,y+16+Math.sin(a)*4,x+16+Math.cos(a+.38)*10,y+16+Math.sin(a+.38)*10,2,'#57617f')
   }
 }
 const u=id%2?70:22
 rect(c,u,17,50,56,ink)
 for(let j=0;j<8;j++)rect(c,u+2,20+j*6,46,4,j%2?'#415372':'#574c70')
 rect(c,u,16,50,2,'#5d7493')
 rect(c,19,97,106,3,'#687497')
 rect(c,19,100,106,3,'#0b1838')
 rect(c,124,32,2,68,'#687497')
 rect(c,14,128,116,2,ice)
 return c.canvas
}
function tree(palm,r){
 const c=surface(64,64)
 for(let i=0;i<2;i++){
  if(palm){
   for(let k=0;k<11;k++){
    const angle=k*2.398,d=21+r()*7
    for(let j=0;j<21;j++){
     const a=angle+j*.016,x=29+i*2+Math.sin(a)*d*j/21,y=33-i*4+Math.cos(a)*d*j/21
     const w=(.63+Math.sin(j*.15)*3.8)*(j%3?1:.7)
     line(c,x-Math.cos(a)*w,y+Math.sin(a)*w,x+Math.cos(a)*w,y-Math.sin(a)*w,1.8,!i?'#050a1dd5':j%2?'#2f988d':'#1e786d')
     if(i)rect(c,x,y,1,1,'#7ee7a6')
    }
   }
  }else{
   for(let j=0;j<510;j++){
    const d=Math.sqrt(r())*23,a=r()*tau,x=32+Math.cos(a)*d,y=35-i*8+Math.sin(a)*d
    rect(c,x-3,y-2,6,6,!i?'#07142b99':y+r()*14<33?'#479667':'#136257')
   }
  }
 }
 return c.canvas
}
function street(r){
 const c=surface(792,792)
 // Lane and shoulder wear are baked into the tile so the grain follows
 // the exact centreline, even through corners and at a cell boundary.
 rect(c,0,0,792,792,'#17223b')
 for(let k=0;k<4;k++){
  c.save();c.translate(396,396);c.rotate(k*Math.PI/2);c.translate(-396,-396)
  rect(c,70,2,652,58,'#18263e')
  for(let i=0;i<70;i++)rect(c,89,i,615,1,r()>.5?'#6886bc0a':'#0414361c')
  for(let i=0;i<7900;i++)rect(c,r()*792,r()*65,r()>.94?6:1,1,r()>.42?'#91bff019':'#010d222f')
  for(let i=0;i<2;i++){
   const y=14+i*25
   rect(c,92,y,607,6,'#00092324')
   rect(c,92,y+9,607,4,'#00092321')
  }
  rect(c,66,59,660,6,'#090e21')
  rect(c,65,65,662,29,'#3d4c68')
  for(let j=0;j<26;j++){
   const x=66+25.45*j
   rect(c,x,66,24,26,r()>.42?'#394765':'#32405d')
   rect(c,x,65,24,2,'#76829c')
   rect(c,x,91,24,2,'#26334e')
   rect(c,x,68,1,21,'#5c6380')
   if(j%5===1){
    rect(c,x,59,17,6,ink)
    for(let k=0;k<6;k++)rect(c,x+2+k*2.6,59,1,6,'#59617a')
   }
  }
  rect(c,90,1,612,1,'#ffc581')
  rect(c,90,56,612,1,'#a5aec8')
  for(let i=0;i<12;i++)rect(c,98+i*50,28,20,1.5,'#a5b5cd')
  for(let i=0;i<9;i++){
   rect(c,66,2+6*i,19,3,'#a9bfda')
   rect(c,707,2+6*i,19,3,'#a9bfda')
  }
  rect(c,699,1,2,56,'#edf4fa')
  for(let i=0;i<2;i++){
   const x=655,y=14+i*28
   rect(c,x-19,y-1,30,2,'#aebddd')
   line(c,x,y-6,x+11,y,2,'#abbddd');line(c,x,y+6,x+11,y,2,'#abbddd')
  }
  for(let i=0;i<5;i++){
   const x=143+i*131
   rect(c,x,62,37,3,k%2?'#f1616c':'#ffb346')
   rect(c,x+51,64,2,2,'#c4daee')
   // Peeling decals and tiny oil flecks.
   for(let j=0;j<51;j++)rect(c,x+(r()-.5)*44,r()*58,2,1,'#050d2d76')
  }
  c.restore()
 }
 return c.canvas
}
export function atlas(){
 let n=132079
 const r=()=>((n=(Math.imul(n,1664525)+1013904223)>>>0)>>>8)/16777216
 const light=[],tower=[]
 for(let i=0;i<neon.length;i++){light.push(glow(neon[i]));tower.push(highrise(i,r))}
 const vignette=surface(224,144)
 const g=vignette.createRadialGradient(112,72,27,112,72,133)
 g.addColorStop(0,'#00051500');g.addColorStop(.6,'#00061524');g.addColorStop(1,'#000515bd')
 rect(vignette,0,0,224,144,g)
 return {road:street(r),beam:beam(),light,tower,palm:tree(true,r),tree:tree(false,r),vignette:vignette.canvas}
}
// Full-body dress rehearsal for the in-garage character editor.
export function portrait(c,x,y,space,d,angle,close,shirt,skin,hair){
 c.save();c.translate(x,y)
 const unit=space/(close?44:91),side=Math.round(angle/1.5707963268)&3
 c.scale(side===3?-unit:unit,unit);c.translate(0,close?-20:-40)
 const width=d.build?9:11,liner='#19314c',shade='#050f2e4d',shine='#f0ffff6a'
 const style=d.style||0,shirtTone=style===1?'#e5dbc6':shirt
 const back=side===2,profile=side===1||side===3
 const w=profile?7:width
 rect(c,-w-6,80,2*w+12,3,'#03071177')
 for(let j=-1;j<=1;j+=2){
   const k=profile?2:6,u=j*k
   rect(c,u-5,42,10,18,ink);rect(c,u-4,44,8,16,liner)
   rect(c,u-4,59,8,18,ink);rect(c,u-3,59,6,16,liner)
   rect(c,u-4,49,2,23,style===0?shirt:'#47627d')
   rect(c,u-3,59,7,2,'#101b32');rect(c,u-3,62,6,1,'#3b4f66')
   rect(c,u-4,75,9,5,ink);rect(c,u-4,76,profile?11:9,3,shirt)
   rect(c,u-5,79,profile?13:11,2,ice)
   rect(c,u-2,75,4,2,ice)
 }
 rect(c,-w,22,w*2,22,ink)
 rect(c,-w+1,19,w*2-2,22,shirtTone)
 rect(c,-w+2,37,w*2-4,5,shirtTone)
 rect(c,-w,40,w*2,4,ink)
 rect(c,-w,26,3,13,shade);rect(c,w-4,23,3,17,shade)
 rect(c,-w+1,21,w*2-2,2,shine)
 if(!back){
  rect(c,-1,21,2,19,liner)
  rect(c,0,22,1,18,ice);rect(c,-2,41,4,2,'#ccab78')
  rect(c,-w+3,25,4,2,ice);rect(c,3,27,4,1,indigoColor)
  rect(c,2,25,5,2,shirt);rect(c,3,26,3,1,ice)
  if(style===2){rect(c,-4,22,8,17,liner);rect(c,-3,22,6,6,ice)}
 }else{
  rect(c,-5,25,10,9,ink);rect(c,-3,26,6,7,ice);rect(c,-1,27,2,5,shirt)
 }
 for(let j=-1;j<=1;j+=2){
   if(profile&&j===1)continue
   const u=profile?0:j*(w+1)
   rect(c,u-3,21,6,22,ink);rect(c,u-2,41,5,6,skin)
   rect(c,u-3,22,6,style===1?9:18,shirtTone)
   if(style===1)rect(c,u-2,31,5,12,skin)
   rect(c,u-3,27,6,2,ice)
   rect(c,u-3,30,6,1,liner);rect(c,u-3,23,1,17,shade)
   rect(c,u-1,41,5,1,shade)
 }
 rect(c,-4,14,8,6,skin);rect(c,-4,15,8,4,shade)
 rect(c,-7,4,14,10,hair)
 rect(c,-6,3,12,12,skin);rect(c,-5,13,10,3,skin);rect(c,-4,16,8,1,skin)
 rect(c,-6,5,2,10,shade)
 if(!back){
  rect(c,-7,9,2,3,skin)
  if(!profile)rect(c,6,9,1,3,skin)
  for(let j=-1;j<=1;j+=2){
    if(profile&&j===-1)continue
    rect(c,3*j-2,7,4,1,hair);rect(c,3*j-1,9,2,2,ink)
    rect(c,3*j-1,9,1,1,ice)
  }
  rect(c,profile?6:0,11,2,2,profile?skin:shade)
  rect(c,profile?3:-2,14,profile?2:4,1,'#693540')
 }
 const cut=d.haircut??0
 rect(c,-7,3,14,3,hair);rect(c,-5,1,10,3,hair)
 rect(c,-7,4,2,6,hair);rect(c,5,4,2,4,hair)
 if(cut===0){rect(c,-3,0,9,3,hair);rect(c,-7,4,6,2,hair)}
 if(cut===1||cut===3){rect(c,-8,5,2,12,hair);if(!profile)rect(c,6,5,2,12,hair)}
 if(cut===2)for(let i=-3;i<=3;i++)rect(c,i*2-1,i%2?2:0,4,4,hair)
 if(back)rect(c,-6,4,12,cut===3?15:10,hair)
 if(cut===1&&(profile||back))rect(c,profile?-11:-3,6,5,17,hair)
 if(d.hat){
   rect(c,-7,1,14,5,shirt);rect(c,-5,0,10,3,shirt)
   rect(c,profile?-6:-8,5,17,2,ink);rect(c,profile?-6:-8,5,17,1,shirt)
   if(!back)rect(c,profile?3:-2,2,3,2,ice)
 }
 c.restore()
}
const indigoColor='#384869'

// Terrain is sampled only on tile creation. The street renderer keeps six
// reusable local trails and a small rotating set of ocean tiles.
export function reliefTile(art,style,originX,originZ,getHeight,slot){
 const outer=style<0,span=outer?132:110,spacing=outer?3:5,n=span/spacing+1
 const tile=slot||{canvas:surface(span,span).canvas,waves:[]}
 tile.x=originX;tile.z=originZ;tile.waves.length=0
 const c=tile.canvas.getContext('2d'),pixels=c.createImageData(span,span)
 const a=pixels.data,h=new Float32Array(n*n)
 for(let j=0;j<n;j++)for(let i=0;i<n;i++){
   h[j*n+i]=outer?getHeight(originX+spacing*i,originZ+spacing*j):getHeight(style,i,j)
 }
 const ridge=style<3
 let seed=Math.imul(127+originX,7891)^Math.imul(17+originZ,137)^style
 const noise=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)>>>8)/16777216
 for(let z=0,t=0;z<span;z++){
   const v=(z+.5)/spacing,j=Math.floor(v),b=v-j
   for(let x=0;x<span;x++,t+=4){
     const u=(x+.5)/spacing,i=Math.floor(u),d=u-i,k=j*n+i
     const dx=(d>b?h[k+1]-h[k]:h[k+n+1]-h[k+n])/spacing
     const dz=(d>b?h[k+n+1]-h[k+1]:h[k+n]-h[k])/spacing
     const y=h[k]+spacing*(d*dx+b*dz)
     const sea=outer&&y<-.91
     const tone=sea?0x0a607e:outer?
       y<-.66?0x78dfd3:y<2.3?0xedbb7c:y<8?0x408969:0x467570:
       ridge?0xad6049:0xe2ae72
     const contours=!sea&&y>.35&&y%2<.17?-.13:0
     const slope=sea?.07*Math.sin((z+originZ)*.81+Math.sin((x+originX)*.35)):.53*dx+.36*dz
     const value=.93+contours+slope+.17*noise()
     a[t]=(tone>>>16)*value;a[t+1]=(tone>>>8&255)*value;a[t+2]=(tone&255)*value;a[t+3]=255
     if(sea&&noise()<.0026)tile.waves.push(x,z)
   }
 }
 c.putImageData(pixels,0,0)
 if(outer){
   for(let j=2;j<n-2;j+=5)for(let i=2;i<n-2;i+=5){
     if(h[i+j*n]>1.2&&noise()<.46)c.drawImage(art.palm,i*spacing-4,j*spacing-4,8,8)
   }
 }else{
   // The curved track and its route posts match the 3D cell template.
   const path=j=>55+12*Math.sin(j*Math.PI/22)*Math.sin(j*.31+style)
   const post=ridge?'#ff802e':'#89ffff'
   c.beginPath()
   for(let j=0;j<=22;j++)c.lineTo(path(j),5*j)
   c.lineJoin='round'
   c.strokeStyle='#4b2a255c';c.lineWidth=9;c.stroke()
   c.strokeStyle='#ffd29eb8';c.lineWidth=7;c.stroke()
   for(let side=-1;side<=1;side+=2){
     c.beginPath()
     for(let j=0;j<=22;j++)c.lineTo(path(j)+side,5*j)
     c.strokeStyle='#55332880';c.lineWidth=.62;c.stroke()
     for(let j=1;j<=21;j+=4){
       const x=path(j)+side*4.8
       rect(c,x-1,j*5-1,2,2,ink);rect(c,x-.64,j*5-.64,1.28,1.28,post)
     }
     for(const j of [2,6,11,15,20]){
       const x=55+side*(j===2||j===20?15:25+15*noise())
       c.drawImage(ridge?art.tree:art.palm,x-4,j*5-4,8,8)
     }
   }
 }
 return tile
}

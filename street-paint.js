// One small local sheet. Each tile is cropped with an inset so lettering
// doesn't bleed into its neighbours as the material samples lower mip levels.
import * as T from 'three'
import {seeded} from './circuit.js'
export function streetPaint(){
 const page=document.createElement('canvas')
 page.width=1024;page.height=512
 const c=page.getContext('2d'),tiles={},rng=seeded(76523)
 const cream='#fff2ce',ink='#121830',teal='#44ead7'
 function tile(name,x,y,w,h){
   c.restore();c.save();c.translate(x,y)
   c.beginPath();c.rect(0,0,w,h);c.clip()
   tiles[name]=[(x+1)/1024,1-(y+h-1)/512,(x+w-1)/1024,1-(y+1)/512]
 }
 function fill(x,y,w,h,p){c.fillStyle=p;c.fillRect(x,y,w,h)}
 function round(x,y,w,h,r,p){
   c.beginPath();c.roundRect(x,y,w,h,r);c.fillStyle=p;c.fill()
 }
 function circle(x,y,r,p){
   c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fillStyle=p;c.fill()
 }
 function line(x,y,u,v,w,p){
   c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.lineWidth=w;c.strokeStyle=p;c.stroke()
 }
 function type(x,y,s,msg,p,w,face='900'){
   c.fillStyle=p;c.font=face+' '+s+'px Arial';c.textAlign='center'
   c.fillText(msg,x,y,w)
 }
 function wash(w,h,...stops){
   const g=c.createLinearGradient(0,0,0,h)
   stops.forEach((a,i)=>g.addColorStop(i/(stops.length-1),a));fill(0,0,w,h,g)
 }
 function palm(x,y,r,tilt){
   c.save();c.translate(x,y);c.scale(r,r);c.rotate(tilt)
   c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(9,83,-21,150)
   c.lineTo(-34,150);c.quadraticCurveTo(6,73,-4,0)
   c.fillStyle=ink;c.fill()
   for(let n=0;n<10;n++){
     c.save();c.rotate(-1.35+n*.29)
     const s=n<5?-1:1,k=33+rng()*44
     c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(k*.47*s,-k*.65,k*s,k*.05)
     c.lineTo(k*s*.85,-k*.03)
     for(let j=7;j>=2;j--){
       c.lineTo(k*s*j*.1,k*(j-4.5)**2*.009-7);c.lineTo(k*s*(j-.65)*.1,-k*.26)
     }
     c.closePath();c.fill();c.restore()
   }
   c.restore()
 }
 function sunset(w,h,cool){
   wash(w,h,...(cool?['#103468','#0888a7','#86fde4','#2574a2']:['#1b1742','#a5305c','#ff7553','#761b62']))
   const orange=cool?'#e2ffe2':'#ffc96a'
   circle(.53*w,.52*h,.325*w,orange)
   for(let i=0;i<11;i++)fill(0,h*.49+h*i*.026,w,1+i*.53,cool?'#108ba8':'#f15563')
   for(let i=0;i<45;i++)fill(rng()*w,h*(.72+rng()*.28),rng()*w*.2,rng()*2+.6,i%3?orange:ink)
   palm(.17*w,.26*h,w*.006,-.04)
   palm(.85*w,.41*h,w*.0047,-.1)
 }
 c.save()
 for(let i=0;i<2;i++){
   tile('banner'+i,160*i,0,160,320)
   sunset(160,320,i)
   for(let j=0;j<12;j++){
     const x=8+rng()*144,y=10+rng()*84
     line(x-2,y,x+2,y,1,cream);line(x,y-4,x,y+4,1,cream)
   }
   c.strokeStyle=cream;c.lineWidth=2;c.strokeRect(9,9,142,301)
   fill(0,243,160,77,ink);fill(9,251,142,1,cream);fill(9,310,142,1,cream)
   type(80,284,31,i?'VESPER':'SUNSET',cream,132,'italic 900')
   type(80,302,13,i?'B A Y   C I T Y':'N I G H T S',i?teal:'#ff9a78',125)
 }
 tile('mural',320,0,432,256)
 sunset(432,256,0);circle(233,116,104,ink);circle(233,116,96,'#ff8753');circle(233,116,92,ink)
 type(233,124,47,'Ember',cream,162,'italic 900')
 type(233,153,15,'C O F F E E   C O.',cream,154)
 for(let n=0;n<3;n++){
   const x=223+n*10
   c.beginPath();c.moveTo(x,81);c.bezierCurveTo(x+13,70,x-12,65,x+4,50);c.strokeStyle='#ffa660';c.lineWidth=3;c.stroke()
 }
 tile('transit',752,0,144,256)
 wash(144,256,'#163153','#070d21');fill(7,7,130,54,teal)
 type(72,33,24,'BAYLINE',ink,116,'italic 900');type(72,49,11,'C I T Y   B U S',ink,112)
 for(let j=0;j<42;j++){
   const x=rng()*140,y=65+rng()*122
   line(x,y,x+24,y-17,4,'#234461')
 }
 for(let j=0;j<3;j++){
   const color=[teal,'#ff8658',cream][j]
   let x=23+43*j
   for(let k=0;k<5;k++){
     const u=x+Math.sin(k+j)*16,y=73+k*22
     line(x,y,u,y+22,3,color);circle(x,y,4,color);circle(x,y,2,ink);x=u
   }
   const y=194+j*19
   round(8,y,24,16,4,color);type(20,y+12,12,[3,17,28][j],ink,22)
   type(70,y+12,10,['CENTRAL','HARBOR','AIRPORT'][j],cream,63)
   type(118,y+12,11,[4,7,14][j]+' MIN',color,39)
 }
 tile('bus',896,0,128,128)
 fill(0,0,128,128,ink);round(5,5,118,118,22,teal)
 round(25,18,78,83,14,ink);round(30,34,68,40,4,teal);round(43,23,42,6,2,teal)
 for(const x of [39,89]){circle(x,86,6,cream);round(x-6,94,12,16,4,ink)}
 tile('halo',896,128,128,128)
 const grad=c.createRadialGradient(64,64,0,64,64,62)
 for(const [pos,alpha] of [[0,1],[.22,.66],[.56,.19],[1,0]])grad.addColorStop(pos,'rgba(255,255,255,'+alpha+')')
 fill(0,0,128,128,grad)
 tile('timetable',320,256,432,64)
 fill(0,0,432,64,ink);fill(3,4,71,56,teal)
 type(39,47,41,'03',ink,60);type(221,44,31,'BAYLINE   CENTRAL','#ffe7b2',264)
 type(394,43,24,'4 min',teal,63)
 for(let i=0;i<64;i+=4)fill(76,i,356,1,'#071c365e')
 tile('flowers',0,320,320,192)
 for(let j=0;j<158;j++){
   const a=rng()*6.28,h=rng()**.58,x=160+Math.cos(a)*131*h,y=97+Math.sin(a)*63*h
   c.save();c.translate(x,y);c.rotate(a)
   c.beginPath();c.ellipse(0,0,12+rng()*18,4+rng()*9,0,0,6.29)
   c.fillStyle=['#123938','#418451','#6f9955','#265749'][j%4];c.fill();line(0,0,21,0,1,'#acc073')
   c.restore()
 }
 for(let i=0;i<36;i++){
   const x=rng()*264+28,y=rng()*113+32,p=['#fa5074','#ffce60','#ff9791'][i%3]
   for(let n=0;n<6;n++)circle(x+Math.cos(n*1.05)*7,y+Math.sin(n*1.05)*7,3+rng()*2.5,p)
   circle(x,y,3.7,cream)
 }
 tile('paint',320,320,432,64)
 fill(0,0,432,64,'#d1c8bc')
 for(let i=0;i<1600;i++)fill(432*rng(),64*rng(),2+rng()*9,1+rng()*3,i%6?'#fff4':'#212B383d')
 for(let i=0;i<18;i++)fill(i*24,0,1,64,'#16273d58')
 tile('awning',320,384,432,128)
 for(let i=0;i<17;i++){
   fill(i*25.5,0,26,128,i%2?'#892a28':'#ffdeab');fill(i*25.5,0,2,128,'#17182533')
 }
 for(let i=0;i<128;i+=2)fill(0,i,432,1,'#13162326')
 tile('bench',752,256,272,128)
 wash(272,128,'#f5b677','#b26332','#cc804d')
 for(let j=0;j<6;j++){
   const y=j*22
   fill(0,y,272,3,'#291f27');fill(0,y+3,272,1,'#ffdf94')
   for(let m=0;m<16;m++)fill(272*rng(),y+4+17*rng(),59*rng(),.86,'#4c181c42')
   circle(9,y+11,2,'#27181b');circle(260,y+11,2,'#27181b')
 }
 tile('glass',752,384,128,128)
 wash(128,128,'#85f8ff','#1c5278','#6db4d2')
 for(let i=0;i<18;i++)line(i*13,0,i*13-80,128,2,'#ffffff33')
 for(let j=0;j<10;j++)for(let k=0;k<3;k++)circle(j*13+5,54+k*9,1.7,cream)
 tile('plain',880,384,144,128)
 fill(0,0,144,128,'#fff')
 c.restore()
 const map=new T.CanvasTexture(page)
 map.colorSpace=T.SRGBColorSpace;map.anisotropy=2
 return {tiles,map}
}

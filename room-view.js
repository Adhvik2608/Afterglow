import {themes} from './districts.js'
import {hash} from './exterior-grid.js'
const {PI,sin,cos,abs,floor}=Math
// Palette slots run from the high sky to the horizon, then far, middle and
// near silhouettes, water, reflected sky and a practical light colour.
const palettes={
 Day:['#4a92ca','#bbdff1','#fff1d7','#9db8c1','#6b94a8','#335267','#337e9b','#a8e2e4','#fff6d7'],
 Sunset:['#323564','#c7607b','#ffcc86','#ae6973','#614963','#212d46','#3a567a','#f99975','#fff1ae'],
 Night:['#0b1124','#242e5a','#884e6d','#404162','#212f47','#0f192b','#102940','#5ba4be','#ffc079'],
 Storm:['#0e1723','#35465a','#718497','#4c5f74','#253d50','#101f32','#1e394c','#80adba','#fccc87']
}
export function windowMood(g){
 const clock=g.shared?.clock??g.clock
 if(palettes[clock])return clock
 return g.rain>.46?'Storm':g.day>.54?'Day':g.sunset>.43?'Sunset':'Night'
}
function landscape(place){
 const region=themes[place.r],type=place.type
 if(type==='park')return 'garden'
 if(type==='lookout'||type==='lodge')return 'hills'
 if(type==='marina'||type==='lighthouse'||type==='pier')return 'coast'
 if(type==='club')return 'neon'
 if(region==='suburban')return 'garden'
 if(region==='beach'||region==='islands')return 'coast'
 if(region==='industrial'||type==='warehouse')return 'port'
 if(region==='canyon')return 'hills'
 return region||'downtown'
}
// Redraw the single window map on a portal or climate change. Panes, entry
// doors and rear windows crop different regions of this shared panorama.
export function paintVista(map,place,mood){
 const c=map.image.getContext('2d'),style=landscape(place)
 const sea=style==='coast',park=style==='garden',hills=style==='hills'
 const harbour=style==='port',club=style==='neon',city=!sea&&!park&&!hills
 const day=mood==='Day',wet=mood==='Storm',warm=mood==='Sunset'
 const [high,sky,haze,far,mid,ink,water,shine,gold]=palettes[mood]
 const address=hash(place.id,place.r)
 let seed=address
 const r=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)>>>8)/16777216
 const horizon=sea?226:park?296:hills?344:311
 function rect(color,x,y,w,h){c.fillStyle=color;c.fillRect(x,y,w,h)}
 function oval(color,x,y,w,h=w,angle=0){
   c.fillStyle=color;c.beginPath();c.ellipse(x,y,w,h,angle,0,2*PI);c.fill()
 }
 function line(color,w,x,y,u,v){
   c.lineWidth=w;c.strokeStyle=color;c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.stroke()
 }
 function vertical(y,h,a,b,d){
   const g=c.createLinearGradient(0,y,0,y+h)
   g.addColorStop(0,a);g.addColorStop(.62,b);g.addColorStop(1,d)
   return g
 }
 function glow(x,y,color,size){
   const bloom=c.createRadialGradient(x,y,0,x,y,size)
   bloom.addColorStop(0,color);bloom.addColorStop(1,color.slice(0,7)+'00')
   rect(bloom,x-size,y-size,size*2,size*2)
 }
 c.save()
 rect(vertical(0,horizon,high,sky,haze),0,0,1024,440)
 const sun=258+485*r(),sy=warm?horizon*.71:62+r()*53
 if(!day&&!wet&&!warm)for(let i=0;i<110;i++)rect('#d0e3ff84',r()*1024,r()*154,1.2,1.2)
 if(!wet){
   glow(sun,sy,warm?'#ffae40fa':day?'#fff9ccac':'#c9dfff40',warm?174:112)
   oval(day||warm?'#fff5d1':'#ccdfff',sun,sy,warm?27:16)
 }
 // Keep the horizon, facades and foliage fixed across lighting changes.
 seed=address^0x3c29161
 for(let i=0;i<28;i++){
   const x=r()*1024,y=r()*horizon*.66,s=.55+r()
   for(let j=0;j<5;j++)oval(wet?'#0e192827':day?'#ffffff27':'#f1b3ae14',x+(j-2)*s*33,y+r()*6,s*(24+45*r()),s*(2+6*r()),-.015)
 }
 function ridge(y,scale,tint){
   const p=r()*20
   c.fillStyle=tint;c.beginPath();c.moveTo(0,horizon+1)
   for(let x=0;x<=1032;x+=8){
     const h=sin(.014*x+p)+.62*sin(.028*x+p*3)+.27*cos(.063*x-p)+.18*r()
     c.lineTo(x,y+scale*h)
   }
   c.lineTo(1032,horizon+1);c.closePath();c.fill()
 }
 ridge(horizon-(hills?191:sea?18:83),hills?42:sea?9:23,far)
 ridge(horizon-(hills?119:sea?9:51),hills?36:sea?7:20,mid)
 if(hills)ridge(horizon-48,26,ink)
 function tower(x,y,w,tint,lit){
   const edge=floor(w*.28)
   rect(tint,x,y,w,horizon-y);rect('#050c1f42',x,y,edge,horizon-y)
   rect('#e7fcff47',x+w-2,y,2,horizon-y)
   if(w>23){
     rect(tint,x+4,y-6,w-11,7)
     if(r()<.38){
       line(ink,1.6,x+w*.49,y,x+w*.49,y-29)
       oval('#ff6469',x+w*.49,y-29,1.4)
     }
   }
   const stripe=club?(r()<.5?'#fb6daf':'#6df5e2'):gold
   if(club&&w>36){rect(stripe,x+w-4,y+4,2,horizon-y);rect(stripe,x,y+2,w,2)}
   for(let j=y+8;j<horizon-4;j+=8){
     if(lit&&r()>.3)for(let u=x+edge+3;u<x+w-6;u+=7){
       const occupied=r()<.41,litColor=r()<.74?stripe:'#9ddbea'
       if(occupied)rect(day?'#c7e8f489':litColor,u,j,4,3)
     }
     else rect('#c5d9ff1c',x+2,j,w-4,2)
   }
 }
 if(city){
   for(let x=-10;x<1024;){
     const w=14+floor(r()*33)
     tower(x,horizon-45-floor(r()*(harbour?76:170)),w,mid,false);x+=w-1
   }
   for(let x=-16;x<1024;){
     const w=32+floor(r()*46)
     tower(x,horizon-21-floor(r()*(harbour?51:197)),w,ink,true);x+=w+floor(r()*24)
   }
   if(harbour)for(let x=128;x<980;x+=232){
     line(ink,8,x,horizon,x,horizon-142);line(ink,7,x-62,horizon-119,x+117,horizon-119)
     line(ink,2,x-58,horizon-119,x,horizon-144);line(ink,2,x+114,horizon-119,x,horizon-144)
     line(ink,2,x+97,horizon-119,x+97,horizon-75);rect(mid,x+88,horizon-75,19,6)
     oval('#f5694e',x,horizon-148,2)
   }
 }
 function canopy(x,y,s){
   line(ink,5*s,x,y,x+2*s,y-38*s)
   for(let i=0;i<18;i++){
     const u=(r()-.5)*58,v=8*r()+abs(u)*.57
     oval(day?i<6?'#33515a':'#407968':i<6?ink:mid,x+s*u,y+(v-61)*s,s*(6+r()*12),s*(6+r()*9))
   }
 }
 if(park)for(let x=-10;x<1060;x+=26)canopy(x,horizon,1.2+r()*.82)
 if(!hills){
   rect(vertical(horizon,440-horizon,shine,water,ink),0,horizon,1024,440-horizon)
   c.globalAlpha=.36
   c.save();c.translate(0,horizon*1.55);c.scale(1,-.55)
   c.drawImage(map.image,0,0,1024,horizon,0,0,1024,horizon)
   c.restore()
   c.globalAlpha=1
   for(let i=0;i<1220;i++){
     const y=r(),x=r()*1024
     const t=abs(x-sun)<(10+48*y)&&!wet?gold:i%2?shine:mid
     rect(t+'69',x,horizon+y*(440-horizon),1+r()*(6+17*y),.55+y)
   }
 }else{
   rect(ink,0,horizon,1024,440-horizon)
   for(let i=0;i<84;i++)rect(gold,r()*1024,328+r()*24,2+r()*3,1.5)
 }
 seed=address^0x7571ec
 if(sea){
   for(const x of [245+r()*57,640+r()*84]){
     const y=horizon+19+34*r()
     line(ink,3,x-22,y,x+22,y);line(ink,1.5,x,y,x,y-54)
     c.fillStyle=day?'#f8f4da':shine;c.beginPath();c.moveTo(x+2,y-51);c.lineTo(x+19,y-5);c.lineTo(x+2,y-5);c.fill()
   }
   const sand=day?'#e8d2a3':warm?'#976c62':'#38425a'
   oval(shine,528,477,779,116);oval(sand,528,484,780,116)
 }
 if(city||park){
   const y=horizon+18
   for(let x=-5;x<1090;x+=128){
     c.strokeStyle=ink;c.lineWidth=8;c.beginPath();c.arc(x+64,y+74,64,PI,2*PI);c.stroke()
     rect(ink,x-5,y+1,10,82)
     line(ink,2,x,y,x,y-22);oval(gold,x,y-23,2.5)
     if(!day)glow(x,y-23,'#ffac5948',16)
   }
   rect(ink,0,y,1024,7);rect(shine,0,y-2,1024,1.5)
 }
 if(park||hills)for(let i=0;i<12;i++)canopy(i<6?r()*212:837+197*r(),445,1.5+1.5*r())
 function palm(x,y,lean){
   line(ink,14,x-lean,450,x,y)
   for(let j=0;j<12;j++){
     const reach=(j%2?1:-1)*(74+r()*119),lift=-90+119*r()
     let u=x,v=y
     for(let i=1;i<=16;i++){
       const t=i/16,bx=x+reach*t,by=y+lift*t+91*t*t
       line(ink,7-5*t,u,v,bx,by)
       line(ink,5-3*t,bx,by,bx+reach*.069,by+9+31*sin(t*PI))
       u=bx;v=by
     }
   }
 }
 if(sea||club){palm(91+r()*46,102+r()*64,52);palm(939-r()*41,103+r()*74,-48)}
 const glass=c.createLinearGradient(0,0,1000,380)
 for(const [stop,col] of [[0,'#06132653'],[.2,'#bbdfff08'],[.4,'#ecfcff16'],[.41,'#ffffff01'],[.79,'#bbdfff08'],[1,'#0d152f55']])glass.addColorStop(stop,col)
 rect(glass,0,0,1024,440)
 if(wet)for(let j=0;j<350;j++){
   const x=r()*1024,y=r()*440,d=1+r()*1.25
   line('#edffff4c',.74,x,y,x-1,y+d*6)
   oval('#badaf767',x-1,y+d*6,d*.6,d)
 }
 c.restore();map.needsUpdate=true
}

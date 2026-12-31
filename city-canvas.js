import {locateNames} from './convoy-labels.js'
import {inRiver} from './river-plan.js'
import {cutwayCell} from './cutways.js'
import {riverCanvas} from './river-canvas.js'
import {riverRoute} from './river-chart.js'
import {streetLight as lampState} from './street-signals.js'
import {streetRoster} from './street-visits.js'
import {doorActivity,streetSlots} from './visits.js'
// North-up, metre-accurate arcade renderer. The existing drive simulation,
// navigation, garages and multiplayer snapshots remain authoritative.
import {villaZ,villaWidth,towerWidth} from './courtyards.js'
import {blockType,hash} from './exterior-grid.js'
import {kindAt,hues,brands,addressId} from './addresses.js'
import {specialName,overlooks} from './destinations.js'
import {events} from './city-director.js'
import {outskirtsHeight} from './outskirts.js'
import {sample} from './terrain.js'
import {routeHeight,routeStops} from './infrastructure.js'
import {portrait,reliefTile,atlas,neon,paint,ink,ice,tau,rect,ring,line} from './city-canvas-art.js'
const {sin,cos,PI,abs,min,max,round,floor,hypot,atan2}=Math
const store=new WeakMap(),axis=v=>round(v/132)*132
const labels=['MARLIN','ASTRA','SOL','OASIS','PALOMA','VESPER','SKY']
const suit=['#ff5825','#3cded8','#f6f0de','#574ae7','#d32659']
const trafficType=['bridge','sedan','pickup','suv','van','bike']
const lightblue='#73f9ff',yellow='#ffd05b',red='#ff424e',roadTint='#32445c'
function assets(){
 return {art:atlas(),trails:[],coast:[],inks:new Map(),c:null,x:0,z:0,w:0,h:0,s:1,t:0,dim:1,instances:0}
}
export function dropStreetCanvas(g){store.delete(g)}
function rgb(b,n){
 let value=b.inks.get(n)
 if(!value){
  if(b.inks.size>=160)b.inks.clear()
  value='#'+((n||0)&0xffffff).toString(16).padStart(6,'0')
  b.inks.set(n,value)
 }
 return value
}
function visible(b,x,z,pad=5){
 return abs(x-b.x)<=b.w+pad&&abs(z-b.z)<=b.h+pad
}
function stamp(c,t,x,y,w,h=w){c.drawImage(t,x-w*.5,y-h*.5,w,h)}
function light(b,x,y,w,h,i,a){
 const c=b.c,alpha=c.globalAlpha
 c.globalCompositeOperation='lighter';c.globalAlpha=alpha*a*b.dim
 stamp(c,b.art.light[i],x,y,w,h)
 c.globalAlpha=alpha;c.globalCompositeOperation='source-over'
}
function label(c,x,z,s,text,col,w=0){
 c.save();c.translate(x,z);c.scale(s/14,s/14)
 c.font='900 14px Arial,sans-serif';c.textAlign='center';c.textBaseline='middle'
 const width=w>0?w*14/s:10*text.length+14
 rect(c,-width/2,-10,width,20,'#060d23ed')
 rect(c,-width/2,-10,width,1.2,col);rect(c,-width/2,9,width,1.2,col)
 c.fillStyle=col;c.fillText(text,0,.5,width-5);c.restore()
}
function car(b,x,z,a,color,shape,flags=0,blink=0,mods,door=0){
 if(!visible(b,x,z,14))return
 b.instances++
 const c=b.c,t=b.t
 const mine=flags&1,cop=flags&2,brake=flags&4,jet=flags&8,parked=flags&16,remote=flags&32
 const bike=shape==='bike',formula=shape==='formula',van=shape==='van'||shape==='suv'||shape==='dune'
 const broad=shape==='pickup'||van,wing=shape==='wing'||shape==='arrow'||shape==='tuner'||mods?.aero>0
 const w=bike?.54:formula?1.06:1,l=bike?.61:broad?1.13:formula?1.18:1
 c.save();c.translate(x,z);c.rotate(a);c.scale(w,l)
 if(!parked){
   c.globalCompositeOperation='lighter';c.globalAlpha=b.dim*(mine?.84:.46)
   for(let j=-1;j<=1;j+=2)c.drawImage(b.art.beam,j*.76-2.8,mine?-15.4:-11.4,5.6,mine?13.3:9.3)
   c.globalAlpha=1;c.globalCompositeOperation='source-over'
   light(b,0,-2.47,5.4,2.7,6,mine?.7:.5)
   light(b,0,2.75,4.85,brake?6:3.8,5,brake?.88:.42)
 }
 const col=cop?'#ebf7fc':color
 if(mine||remote)light(b,0,.2,7,10,remote?3:2,.28)
 if(bike){
   c.lineCap='round'
   if(blink&&sin(t*8)>0)for(let j=-1;j<=1;j+=2)if(blink===j||blink===2)rect(c,j*.47-.1,1.54,.25,.26,yellow)
   line(c,.16,-1.81,.16,1.84,1.03,'#01081982')
   line(c,0,-1.86,0,1.86,.44,ink)
   line(c,0,-1.17,0,1.58,.91,col)
   line(c,0,.15,0,1.1,.69,ink)
   line(c,-.69,-1.02,.69,-1.02,.106,ink)
   line(c,-.2,-1.52,.2,-1.52,.18,ice)
   line(c,-.21,1.63,.21,1.63,.16,brake?'#ff9c85':red)
   if(!parked){
     for(let j=-1;j<=1;j+=2){
       line(c,j*.29,.53,j*.54,-.29,.27,'#2a354a')
       line(c,j*.35,-.23,j*.61,-1.03,.23,ink)
       line(c,j*.38,-.25,j*.56,-.63,.19,col)
     }
     line(c,0,.41,0,-.29,.91,'#222b40')
     line(c,-.33,-.15,.33,-.15,.16,col)
     line(c,0,-.43,0,-.57,.58,ice)
     line(c,-.19,-.67,.19,-.67,.15,ink)
   }
 }else{
 rect(c,-1.18,-2.12,2.57,4.96,'#01081982')
 rect(c,-.99,-2.41,1.98,4.87,ink)
 for(let j=-1;j<=1;j+=2){
  rect(c,j*.97-.18,-1.87,.38,.91,ink);rect(c,j*.97-.18,.96,.38,.95,ink)
 }
 if(formula){
   rect(c,-.25,-2.31,.5,4.46,col);rect(c,-1.03,-2.28,2.06,.32,col)
   rect(c,-.78,-.73,1.56,1.96,col)
   rect(c,-.96,1.8,1.92,.37,col)
   rect(c,-.38,-.77,.76,1.5,ink);rect(c,-.31,-.26,.62,.61,ice)
 }else{
   rect(c,-.86,-2.29,1.72,4.56,col);rect(c,-1,-1.85,2,3.72,col)
   rect(c,-.82,-.96,1.64,2.55,ink)
   rect(c,-.75,-.89,1.5,.67,'#295173')
   rect(c,-.69,-.79,1.38,.13,'#92c9da')
   rect(c,-.79,1.14,1.58,.35,'#1a334a')
   rect(c,-.635,-.23,1.27,van?2.12:1.16,col)
   if(mine){
    rect(c,-.895,-1.9,.12,3.68,'#ffffff6a')
    rect(c,.62,-1.9,.27,3.97,'#14142e55')
    rect(c,-.78,.97,1.56,.12,'#497699')
    rect(c,-.81,1.77,1.62,.22,'#080d2380')
    if(mods?.finish!==1)rect(c,-.58,-.16,.26,1.02,mods?.finish===2?'#b56cf99a':'#ffffff29')
    for(let k=0;k<3;k++)rect(c,-.52+.34*k,-.74,.19,.34,'#8aa8e04f')
    for(let side=-1;side<=1;side+=2){
      line(c,side*.89,-1.24,side*.54,-1.03,.075,'#fab9ac99')
      rect(c,side*.83-.045,.1,.09,.62,'#142547')
      rect(c,side*.43-.2,2.31,.4,.08,'#909698')
    }
   }
   if(shape==='pickup'){
     rect(c,-.78,.68,1.56,1.38,ink)
     for(let i=0;i<6;i++)rect(c,-.62+i*.24,.75,.14,1.2,'#33475e')
   }
   if(mods?.decal||shape==='muscle'){
    const d=mods?.decal===2?ink:ice
    rect(c,-.22,-2.21,.16,1.17,d);rect(c,.06,-2.21,.16,1.17,d)
    rect(c,-.22,-.23,.16,1.17,d);rect(c,.06,-.23,.16,1.17,d)
    rect(c,-.22,1.6,.16,.65,d);rect(c,.06,1.6,.16,.65,d)
   }
   for(let j=-1;j<=1;j+=2){
    const x=j*.82
    rect(c,x-.2,-.63,.47,.22,col)
    rect(c,x-.072,-1.84,.14,3.6,j>0?'#151b4491':'#ffffff6a')
    rect(c,x*.5-.09,-1.75,.18,.56,'#101d3799')
   }
   rect(c,-.58,-2.28,1.16,.12,'#f4ffff9a');rect(c,-.54,-.23,1.03,.1,'#ffffff80')
   if(wing){rect(c,-1.09,1.83,2.18,.35,ink);rect(c,-1.08,1.81,2.16,.07,ice)}
   if(door>0)line(c,-.91,-.67,-.91-door*1.25,.63-door*.66,.16,col)
 }
 for(let j=-1;j<=1;j+=2){
   rect(c,j*.665-.22,-2.25,.44,.22,ice)
   rect(c,j*.7-.21,2.09,.42,.2,brake?'#ff9c85':red)
   if((blink===j||blink===2)&&sin(t*8)>0)for(const end of [-2.1,1.79])rect(c,j*.82-.15,end,.3,.4,yellow)
   if(jet){
    const n=2.3+sin(t*48+j)*.53
    light(b,j*.51,3.75,2.3,7,0,.95)
    rect(c,j*.51-.144,2.29,.29,n,'#28c7ff')
    rect(c,j*.51-.082,2.29,.16,n*.7,ice)
   }
 }
 }
 if(cop){
  rect(c,-1,-.1,2,.58,ink)
  const side=sin(t*18)>0?1:-1
  for(let j=-1;j<=1;j+=2){
   rect(c,j*.46-.37,0,.74,.37,j===side?red:'#48a2ff')
   light(b,j*.7,.15,6,6,j===side?5:0,.93)
  }
 }
 if(mine&&!parked&&!b.clean){
  line(c,-.55,-2.94,0,-3.45,.17,ice);line(c,.55,-2.94,0,-3.45,.17,ice)
 }
 c.restore()
}
function walker(b,x,z,a,phase,shirt,skin,hair,hat,umbrella,actor=false,height=0,crouch=0,bag=0,mode='',visit=null){
 if(!visible(b,x,z,2.5))return
 b.instances++
 const swim=mode==='Swim',climb=mode==='Climb'
 const c=b.c,step=climb?.25*sin(b.t*11):swim?.28*sin(b.t*6):sin(phase)*.19*(visit?min(1,visit.speed):1)
 c.save();c.translate(x,z);c.rotate(a)
 if(actor&&!b.clean){
   ring(c,0,0,.89,.07,lightblue);light(b,0,0,3.7,3.7,0,.36)
   line(c,-.3,-1,0,-1.39,.13,ice);line(c,.3,-1,0,-1.39,.13,ice)
 }
 if(swim){
   for(let i=0;i<3;i++){
     const t=(b.t*1.24+i/3)%1
     c.globalAlpha=1-t
     c.beginPath();c.ellipse(0,.34+.92*t,.52+.59*t,.26+.53*t,0,.12,PI-.12)
     c.strokeStyle='#d1ffff';c.lineWidth=.075;c.stroke()
   }
   c.globalAlpha=1
 }else rect(c,-.43,-.32,1.04,1.22,'#03081b84')
 // Long drops don't pull the sprite away from the player's map position.
 c.translate(0,-min(1.5,height)*.67)
 if(actor)c.scale(1.2,1.2-crouch*.29)
 for(let d=-1;d<=1;d+=2){
   const u=.2*d
   if(!swim){
     rect(c,u-.14,.23+d*step,.28,.49,ink)
     rect(c,u-.13,.18+d*step,.26,.17,ice)
   }
   const reach=step*d+(visit?.brace||0)*.24+(visit?.startle||0)*.3+(climb?.26:0)+(d===1&&visit?.wave ? .18*visit.wave*sin(b.t*9):0)
   rect(c,u*2.16-.095,-.21-reach,.21,.52,shirt)
   rect(c,u*2.16-.085,-.24-reach,.18,.18,skin)
 }
 rect(c,-.35,-.31,.7,.78,ink)
 rect(c,-.36,-.32,.72,.68,shirt)
 rect(c,-.32,.15,.64,.07,'#ffffff71')
 rect(c,-.21,-.49,.42,.4,skin)
 rect(c,-.24,-.34,.48,.35,hair)
 if(hat){rect(c,-.24,-.42,.48,.39,shirt);rect(c,-.16,-.59,.32,.18,ice)}
 if(bag&&!visit||bag===1)rect(c,-.69,-.38,.26,.54,'#d8a56a')
 if(visit?.carry===2&&visit.phone>.4)rect(c,.31,-.4,.18,.21,lightblue)
 if(visit?.carry===3)rect(c,-.27,.12,.54,.26,ink)
 if(umbrella){
  for(let j=0;j<8;j++){
   c.beginPath();c.moveTo(.1,-.22);c.arc(.1,-.22,.76,tau*j/8,tau*(j+1)/8)
   c.fillStyle=j%2?umbrella:'#e9c7b6';c.fill()
  }
  rect(c,.03,-.28,.14,.14,ink)
 }
 c.restore()
}
function pool(b,x,z,w,h){
 const c=b.c
 rect(c,x,z,w,h,'#06394e')
 for(let i=0;i<106;i++){
  const dx=(i*1.615%1)*w,dz=(i*.72833%1)*h
  rect(c,x+dx,z+dz+sin(i+b.t*1.8)*.16,min(w-dx,1+i%5),.18,i%3?'#2a98a7':'#5edcdb')
 }
}
function garden(b){
 const c=b.c
 rect(c,11,11,110,110,'#123d38')
 for(let j=0;j<3;j++){
  c.beginPath();c.moveTo(11,66)
  c.bezierCurveTo(41,66,37,26,70,28)
  c.bezierCurveTo(122,29,128,99,77,106)
  c.bezierCurveTo(51,111,31,82,11,66)
  c.strokeStyle=j===0?'#40684e':j===1?'#b38f6e':'#725c52';c.lineWidth=j===0?9:j===1?5.6:5;c.stroke()
 }
 for(let i=0;i<44;i++){
  const x=17+(i*179)%98,z=17+(i*97)%99
  if((x-83)**2+(z-66)**2<33**2)continue
  palmLocal(b,x,z,7+i%4,1)
  if(i%2===0)light(b,x+1,z+2,6,6,2,.47)
 }
 for(let i=0;i<21;i++){
  const x=15+43*i/21,z=66+sin(i*.58)*2
  rect(c,x,z-2,2.13,4,'#b78669')
  if(i%3===1){light(b,x,z-2,7,7,2,.65);rect(c,x,z-2,.41,.41,yellow)}
 }
 c.save();c.beginPath();c.ellipse(81,65,20,16,0,0,tau);c.rect(87,48,25,34);c.clip()
 pool(b,61,48,51,34)
 c.restore()
 for(let i=0;i<9;i++){
  rect(c,105+i%4,47+i*3.6,6,4.88,'#536979')
  const x=93+((i+4)*7.73-b.t*5%12+12)%12
  rect(c,94,50+i*3.37,12,3.25,'#47b0c9')
  rect(c,x,50+i*3.37,1.6+i%3,2.84,'#b9ffff')
  light(b,94,i*3.37+51,5,6,0,.57)
 }
 for(let j=0;j<34;j++){
  const x=91+sin(j+b.t*4)*1.6,z=50+j*.86
  rect(c,x,z,1.3,.76,ice)
 }
 for(let i=0;i<12;i++)palmLocal(b,83+sin(i*2.51)*29,66+cos(i*2.51)*25,5+i%4,1)
}
function water(b,name){
 const c=b.c
 pool(b,11,11,110,110)
 for(let k=0;k<6;k++)for(let i=0;i<5;i++){
   const x=15+(k*17.5),z=21+(i*18.26)
   rect(c,x+sin(b.t+k)*1.1,z,3.3,.24,'#98d9e2')
 }
 if(name==='bridge'){
  for(let i=0;i<2;i++){
   const x=41+45*i,z=47+33*i+cos(b.t)*.71
   rect(c,x-1.7,z-7,3.4,14,ice);rect(c,x-2.5,z-4,5,9,ice);rect(c,x-1.7,z-3,3.4,4,'#2397af')
   light(b,x,z,12,16,0,.58)
  }
  return
 }
 if(name==='pier'){
  rect(c,51,58,30,62,'#ab623b')
  rect(c,25,31,82,62,'#b46d43')
  for(let i=0;i<128;i++)rect(c,i<89?25:51,31+i*.69,i<89?82:30,.1,'#522c23')
  for(let i=0;i<9;i++){
   for(let d=-1;d<=1;d+=2){
    const x=66+d*14,z=82+i*4.5
    rect(c,x,z,.44,.44,ice);light(b,x,z,5,5,i%4,.87)
   }
  }
  for(let i=0;i<20;i++){
   const a=b.t*.113+i*tau/20,x=66+cos(a)*22,z=56+sin(a)*22
   line(c,66,56,x,z,.3,neon[i%4]);rect(c,x-1.2,z-1.1,2.4,2.2,neon[i%4]);light(b,x,z,7,7,i%4,.76)
  }
  ring(c,66,56,22,.35,ice);ring(c,66,56,18,.48,neon[1]);label(c,66,84,2.5,'STAR TIDE',neon[1],23)
  return
 }
 c.beginPath();c.ellipse(66,66,46,44,0,0,tau);c.fillStyle='#c59c7d';c.fill()
 ring(c,66,66,43,.54,'#e8be8b')
 if(name==='strand'){
  rect(c,12,81,108,21,'#c59c7d');rect(c,11,103,110,16,'#ae704f')
  for(let i=0;i<30;i++)rect(c,11,103+i*.53,110,.1,'#634732')
  rect(c,60,83,13,8,'#ee5341');label(c,66,91,1.4,'RESCUE',ice)
  for(let j=0;j<2;j++){
   c.strokeStyle=ice;c.lineWidth=.28;c.strokeRect(26,48+j*25,18,18)
   rect(c,26,57+j*25,18,.22,ink)
  }
 }
 for(let i=0;i<12;i++){
  const a=i*tau/12
  palmLocal(b,66+cos(a)*37,66+sin(a)*34,10,0)
 }
 for(let i=0;i<6;i++)ring(c,53+i%3*12,51+floor(i/3)*15,1.8,3.3,neon[i])
}
function buildings(b,name,h){
 const c=b.c
 if(name==='industrial'||name==='port'){
  for(let j=0;j<7;j++)for(let i=0;i<5;i++){
   const x=18+20*i,z=19+14*j
   rect(c,x,z,17,9,paint[(h+i+j)%8])
   for(let d=0;d<16;d++)rect(c,x+d,z,.15,9,'#07142b88')
   if(j%3===0)label(c,x+4,z+2,1.12,'AG /',ice)
  }
  rect(c,46,36,4,78,'#eb542f');rect(c,40,63,16,11,'#efb66f')
  return
 }
 if(name==='canyon'||name==='hills'||name==='summit'){
  const hot=name==='canyon'
  rect(c,15,15,102,102,hot?'#974a3f':'#214338')
  for(let i=0;i<38;i++){
    const a=i*2.394,x=66+sin(a)*(12+i),z=66+cos(a)*(12+i)
    rect(c,x-5,z-4,11,10,hot?'#793835':'#35465a')
    rect(c,x-5,z-6,10,8,hot?'#c87555':'#657579')
    rect(c,x-5,z-6,10,1,hot?'#eda973':'#93a39b')
    if(i%2===0)palmLocal(b,x+2,z+4,hot?3:7,1)
  }
  if(name==='summit')label(c,66,89,4,'MISTRAL',ice)
  return
 }
 if(name==='service'){
   rect(c,21,55,89,64,roadTint)
   rect(c,29,56,74,16,'#aa5241')
   label(c,66,70,2,'MOTOR INN',yellow)
   rect(c,52,87,44,18,'#eb4838')
   label(c,74,96,3,'VOLT 88',ice);return
 }
 for(let j=0;j<5;j++)for(let k=0;k<5;k++){
   const x=25.6+k*20.2,z=25.6+j*20.2,idx=(hash(h+k,33)%6+j*5)%6
   if(!visible(b,b.ox+x,b.oz+z,18))continue
   if(name==='suburban'){
     rect(c,x-10,z-10,20.25,20.25,'#215348')
     rect(c,x-8,z-7,16,12,'#533e4b')
     rect(c,x-8,z-8,16,11,'#b55243')
     rect(c,x-8,z-7,16,4,'#dc8354');rect(c,x-8,z-3,16,.22,'#ffc377')
     rect(c,x-5,z+4,4,.48,yellow);rect(c,x+2,z+4,4,.48,yellow)
     light(b,x,z+4,19,6,2,.49);palmLocal(b,x+7,z+7,6,1)
   }else{
     stamp(c,b.art.tower[idx],x,z,20.6,21)
     if(j===0||k===0||j===4||k===4||name==='deco'){
       if(k%4===0&&(k!==0||j!==2||kindAt(round(b.ox/132),round(b.oz/132))<0)){
        const d=k===0?-1:1
        light(b,x+d*9,z,11,24,idx,.58)
        c.save();c.translate(x+d*8.3,z);c.rotate(d*PI*.5)
        label(c,0,0,1.61,labels[idx],neon[idx],11);c.restore()
       }
       if(j%4===0){
        const u=j===0?-1:1
        light(b,x,z+u*9,24,12,idx,.48)
        label(c,x,z+u*8.3,1.4,labels[idx],neon[idx],11)
       }
     }
   }
 }
}
function palmLocal(b,x,z,size,type){
 if(visible(b,x+b.ox,z+b.oz,size*.5))stamp(b.c,type?b.art.tree:b.art.palm,x,z,size)
}
function parkRoad(c,road,x,z){
 if(!road)return
 c.save()
 c.beginPath();c.rect(7.55,7.55,116.9,116.9);c.clip()
 c.lineJoin='round';c.beginPath()
 for(const p of road.points)c.lineTo(p.x-x,p.z-z)
 c.lineWidth=road.width+.42;c.strokeStyle='#9a9ba5';c.stroke()
 c.lineWidth=road.width;c.strokeStyle='#393949';c.stroke()
 c.lineWidth=.16;c.strokeStyle='#ffcb69';c.setLineDash([2.8,3.4]);c.stroke()
 c.restore()
}
function block(b,i,j){
 const c=b.c,x=i*132,z=j*132,h=hash(i,j),name=blockType(i,j)
 b.ox=x;b.oz=z
 c.save();c.translate(x,z)
 if(name==='end'){
   // One fixed 4 × 4 ring covers even a rotated, fully zoomed-out view.
   const slot=(i&3)+4*(j&3)
   let tile=b.coast[slot]
   if(tile?.x!==x||tile.z!==z)tile=b.coast[slot]=reliefTile(b.art,-1,x,z,outskirtsHeight,tile)
   c.drawImage(tile.canvas,0,0,132.04,132.04)
   for(let n=0;n<tile.waves.length;n+=2){
     const u=tile.waves[n],v=tile.waves[n+1]
     if(!visible(b,x+u,z+v,3))continue
     const phase=b.t*1.5+n
     rect(c,u+.54*sin(phase),v,1.1+.72*cos(phase),.115,'#8be3f380')
   }
   // The old half-lane texture belongs at the mainland boundary only.
   if(i>=-51&&i<=50&&j>=-51&&j<=50){
     const u=i===-51?120.5:0,e=j===-51?120.5:0
     const w=i===-51||i===50?11.5:132,h=j===-51||j===50?11.5:132
     c.drawImage(b.art.road,u*6,e*6,w*6,h*6,u,e,w,h)
   }
   c.restore();return
 }
 c.drawImage(b.art.road,0,0,132.04,132.04)
 const coastal=name==='bridge'||name==='beach'||name==='coast'||name==='strand'||name==='pier'
 if(name==='ridge'||name==='dune'){
   const style=(name==='ridge'?0:3)+h%3
   const tile=b.trails[style]??(b.trails[style]=reliefTile(b.art,style,0,0,sample))
   c.drawImage(tile.canvas,11,11,110,110)
   c.restore();return
 }
 if(coastal)water(b,name)
 else if(name==='park'||name==='garden'){
   garden(b);parkRoad(c,cutwayCell(i,j),x,z)
 }
 else if(name==='suburban'||name==='downtown'){
   const home=name==='suburban',style=(h>>>7)%(home?2:3)
   rect(c,11,11,110,110,home?'#31624d':'#303545')
   for(const l of home?[49,83]:[50,82]){
     rect(c,l-3,11,6,110,'#514e57');rect(c,11,l-3,110,6,'#514e57')
   }
   if(home)rect(c,57,57,18,18,'#298db2')
   for(let col=0;col<3;col++)for(let row=0;row<(home?2:3);row++){
     const u=home?32+col*34:34+col*32,v=home?villaZ(row,col,style):34+row*32
     if(home){
       const w=villaWidth(col,style)
       rect(c,u-w,v-9,2*w,18,'#843e3a');rect(c,u-w,v-9,2*w,8,'#dc8654')
       light(b,u,v+8,14,4,2,.5)
     }else{
       const w=2*towerWidth(col+3*row,style)+2
       stamp(c,b.art.tower[(col+row+style)%6],u,v,w,w)
     }
   }
 }
 else buildings(b,name,h)
 for(let k=0;k<4;k++){
  if(!visible(b,x+(k===0?11:k===1?121:66),z+(k===2?11:k===3?121:66),59))continue
  for(let l=0;l<6;l++){
   const u=18.5+l*18.9,d=k%2?120.8:11.2
   const a=k<2?d:u,e=k<2?u:d
   if(!visible(b,x+a,z+e,14))continue
   const tone=coastal?0:(k+l+h)%5
   const ax=k<2?(k?4:-4):0,az=k>=2?(k===3?4:-4):0
   light(b,a,e,21,21,tone,.59)
   light(b,a+ax,e+az,k<2?7:14,k<2?14:7,tone,.31)
   line(c,a,e,a+ax*.63,e+az*.63,.21,ink)
   rect(c,a+ax*.63-.37,e+az*.63-.37,.74,.74,ice)
   light(b,a+ax*.63,e+az*.63,4,4,6,.7)
   if(b.rain>.1)for(let m=0;m<10;m++){
    const p=cos(8.13*m+5*l)*.93,q=sin(m*1.85+1.74*l)*5
    c.globalAlpha=.13*b.rain
    rect(c,a+ax+(k<2?p:q),e+az+(k<2?q:p),k<2?.18:1.8,k<2?1.8:.18,neon[tone])
    c.globalAlpha=1
   }
   if(u<50||u>71)palmLocal(b,k<2?a-ax*.59:u+4,k<2?u+4:e-az*.59,coastal?7.7:5.2,name==='suburban'||name==='hills')
  }
 }
 const id=kindAt(i,j)
 if(id>=0&&visible(b,x+12,z+66,14)){
   if(id!==5){
     rect(c,11.8,59,5.2,14,ink);rect(c,11.8,59,.29,14,hues[id])
     for(let k=0;k<6;k++)rect(c,12.56,59.4+k*2.21,1.3,1.58,hues[id])
   }
   light(b,11.7,66,10.5,14,id===5?3:id===0?0:1,.74)
   if(!b.clean){
    ring(c,10.8,66,1.2+.17*sin(3*b.t),.13,hues[id])
    rect(c,10.52,65.69,.57,.57,ice)
    label(c,17.94,64.3,max(1.14,10.2/b.s),specialName(addressId(i,j),id)||brands[id],hues[id],13)
   }
 }
 c.restore()
 if(name==='core'||name==='deco'){
  car(b,x+13.45,z+51,PI,paint[h%8],'sedan',16)
  car(b,x+118.74,z+71,0,paint[(h+2)%8],'tour',16)
  car(b,x+87,z+13.46,PI*.5,paint[(h+4)%8],'pickup',16)
 }
 if(visible(b,x,z,20))for(let k=0;k<4;k++){
  const a=x+(k%2?11.8:-11.8),e=z+(k<2?11.8:-11.8)
  const go=lampState(b.t,k===0||k===3,x,z)
  rect(c,a-.34,e-.62,.68,1.24,ink)
  rect(c,a-.26,e-.28,.52,.56,go===2?neon[3]:go?yellow:red)
  light(b,a,e,6,6,go===2?3:go?1:5,.7)
 }
}
function destination(b,g,X,Z,col,tone){
 const c=b.c,x=g.x,z=g.z,sx=axis(x),sz=axis(z),ex=axis(X),ez=axis(Z)
 const vertical=abs(x-sx)<abs(z-sz),endVertical=abs(X-ex)<=abs(Z-ez)
 c.beginPath();c.moveTo(x,z)
 // Keep one route for the current destination. The line still begins at the
 // live car position, and only its visible segments need to be rasterised.
 let route
 if(inRiver(x,z)||inRiver(X,Z)){
   const last=b.gps
   if(!last||last.X!==X||last.Z!==Z||(last.x-x)**2+(last.z-z)**2>25)
     b.gps={X,Z,x,z,path:riverRoute(g,{x:X,z:Z})}
   route=b.gps.path
 }
 if(route){
   for(let i=1;i<route.points.length;i++){
     const p=route.points[i]
     c.lineTo(p.x,p.z)
     if(!visible(b,p.x,p.z,32))break
   }
 }else if(vertical){
   c.lineTo(sx,z)
   if(endVertical&&sx!==ex){
    const turn=abs(z-sz)<11?sz:axis(z+(Z>z?66:-66))
    c.lineTo(sx,turn);c.lineTo(ex,turn)
   }else if(!endVertical)c.lineTo(sx,ez)
 }else{
   c.lineTo(x,sz)
   if(!endVertical&&ez!==sz){
    const turn=abs(x-sx)<11?sx:axis(x+(X>x?66:-66))
    c.lineTo(turn,sz);c.lineTo(turn,ez)
   }else if(endVertical)c.lineTo(ex,sz)
 }
 if(!route){c.lineTo(endVertical?ex:X,endVertical?Z:ez);c.lineTo(X,Z)}
 c.strokeStyle=col;c.lineJoin='round';c.globalAlpha=.2;c.lineWidth=1.02;c.stroke()
 c.lineWidth=.24;c.globalAlpha=.82;c.lineDashOffset=-b.t*5;c.setLineDash(flow);c.stroke()
 c.setLineDash(none);c.globalAlpha=1
 const dx=X-b.x,dz=Z-b.z,k=min(1,b.w*.76/max(.01,abs(dx)),b.h*.71/max(.01,abs(dz)))
 const a=b.x+dx*k,e=b.z+dz*k
 light(b,a,e,12,12,tone,.83)
 if(k<1){
  c.save();c.translate(a,e);c.rotate(atan2(dx,-dz));c.scale(17/b.s,17/b.s)
  c.beginPath();c.moveTo(0,-1);c.lineTo(.68,.6);c.lineTo(0,.28);c.lineTo(-.68,.6);c.closePath()
  c.lineWidth=.25;c.strokeStyle=ink;c.stroke();c.fillStyle=col;c.fill();c.restore()
 }else{
  ring(c,X,Z,2.57+sin(b.t*4)*.39,.26,col)
  ring(c,X,Z,3.19,.09,col)
 }
}
const flow=[2.14,1.08],none=[]
function markers(b,g){
 const c=b.c,a=g.activity,crew=g.coop,group=g.meet?.rally
 if(crew?.active&&crew.stage<6)destination(b,g,crew.goalX,crew.goalZ,yellow,2)
 else if(a?.active||g.mode==='Heist'&&g.phase!==1)destination(b,g,g.goalX,g.goalZ,lightblue,0)
 else if(g.mode==='Drag'&&!g.score)destination(b,g,-264,g.dragStart-402,neon[3],3)
 else if(g.pin&&g.mode==='Cruise')destination(b,g,g.pin.x,g.pin.z,lightblue,0)
 else if(group?.active&&group.guide)destination(b,g,group.x,group.z,yellow,2)
 if(g.mode!=='Cruise'||a?.active||g.meet?.active)return
 for(let k=0;k<events.length;k++){
   const p=events[k].path,x=p[0],z=p[1]
   if(!visible(b,x,z,5)||a?.cool[k]>0)continue
   const color=k===9?5:k<3?2:0
   light(b,x,z,7.1,7.1,color,.75)
   c.save();c.translate(x,z);c.rotate(PI*.25)
   c.strokeStyle=neon[color];c.lineWidth=.13;c.strokeRect(-.83,-.83,1.66,1.66)
   rect(c,-.28,-.28,.56,.56,ice);c.restore()
 }
}
// Plan view of the Pearl Keys interchange. Lower road users see through
// the upper deck at its crossings. Labels are painted before GPS and actors.
function infrastructure(b,g){
 if(abs(b.x-1716)>b.w+370||abs(b.z+4172)>b.h+202)return
 const c=b.c,orange='#ff7038',grey='#6783a0',sky='#39dff6'
 const y=(g.walking?g.character.floorY:g.vehicleY)??0
 const upper=routeHeight(g.x,g.z,8)
 const below=upper!=null&&upper>y+.8
 function chevron(x,z,dir,tint){
   line(c,x-dir,z-.86,x,z,.32,tint);line(c,x-dir,z+.86,x,z,.32,tint)
 }
 if(abs(b.x-1716)<b.w+11&&abs(b.z+4092)<b.h+49){
   rect(c,1706.5,-4140,19,96,'#070e22ba')
   rect(c,1715.87,-4140,.26,96,yellow)
   for(let s=-1;s<=1;s+=2){
     const x=1716+s*9
     rect(c,x-.29,-4140,.58,96,grey)
     rect(c,x-.13-s*.42,-4140,.26,96,sky)
     for(let z=-4137;z<-4044;z+=6){
       rect(c,x-1.1*s-.42,z,.84,.42,yellow)
       rect(c,x-5*s-.08,z,.16,3,'#b0c8db')
       light(b,x-1.1*s,z,4,4,2,.56)
     }
     const z=-4092+s*48
     rect(c,1706.5,z-.45,19,.9,ink)
     for(let i=0;i<12;i++)line(c,1707+i*1.5,z+.42,1707.65+i*1.5,z-.42,.61,yellow)
     if(!b.clean)label(c,1716,z+s*2,1.45,'BEACON TUNNEL',yellow,17.6)
   }
 }
 if(abs(b.z+4092)<b.h+116){
   c.save()
   if(below)c.globalAlpha=.25
   if(abs(b.z+4092)<b.h+14){
     rect(c,1352,-4099.8,730,19.8,'#01061ec3')
     rect(c,1351,-4100.9,730,17.8,'#28374c')
     rect(c,1351,-4092.14,730,.28,yellow)
     for(let s=-1;s<=1;s+=2){
       rect(c,1351,-4092+s*8.55-.16,730,.32,s>0?yellow:sky)
       const left=max(1351,1351+10*floor((b.x-b.w-1351)/10))
       for(let x=left;x<min(2081,b.x+b.w);x+=10){
         rect(c,x,-4092+s*4.2-.1,4.7,.2,'#cbd8e4')
         if((x-1351)%40===0)chevron(x+6,-4092+s*2.2,s,ice)
       }
       const x=s===1?1351:2081
       for(let n=0;n<7;n++)rect(c,x+s*(n*9+1)-.42,-4100,.84,16,'#bdeafa28')
       if(!b.clean)label(c,x+s*13,-4104,1.7,'EASTWIND',sky,16)
     }
   }
   for(let s=-1;s<=1;s+=2){
     const x=1716+s*132,z=s===1?-4083.5:-4206
     if(abs(b.x-x)>b.w+8)continue
     rect(c,x-6,z,12,105.5,'#27384e');rect(c,x-.1,z, .2,105.5,yellow)
     for(let k=-1;k<=1;k+=2)rect(c,x+5.74*k-.14,z,.28,105.5,k===1?sky:yellow)
     for(let i=0;i<8;i++){
       const v=-4092+s*(17+i*12),u=x+s*2.95
       line(c,u-.94,v+s*1.2,u,v,.3,ice);line(c,u+.94,v+s*1.2,u,v,.3,ice)
     }
   }
   c.restore()
 }
 if(visible(b,1452,-4292,58)){
   rect(c,1443,-4335,9,87,'#895b41')
   for(const x of [1448,1449.7])rect(c,x,-4335,.31,87,'#402f26')
   rect(c,1452.35,-4316,9.8,40,'#191827ed')
   for(let i=0;i<19;i++){
     const z=-4244-i*5.2,x=1452+max(.45,7.5-min(i,18-i)*1.39)
     const p=g.surfaces?.cones?.items[i]
     if(p?.moving){
       c.save();c.translate(x+(p.u||0),z+(p.v||0));c.rotate(Math.atan2(p.vz,p.vx))
       rect(c,-.3,-.38,.42,.76,ink);rect(c,0,-.21,1,.42,orange);rect(c,.51,-.19,.2,.38,ice)
       c.restore();continue
     }
     rect(c,x-.48,z-.48,.96,.96,ink)
     ring(c,x,z,.29,.28,orange);rect(c,x-.1,z-.1,.2,.2,ice)
   }
   for(let i=0;i<36;i++)rect(c,1453.6,-4315.8+i*1.32,.86,1.23,i%2?orange:ice)
   for(let i=0;i<5;i++){
     const z=-4307+6*i
     rect(c,1456,z,5,5.92,'#926851')
     line(c,1456,z,1461,z+6,.22,yellow);line(c,1461,z,1456,z+6,.22,yellow)
   }
   rect(c,1459.18,-4325.5,2.64,61,'#1b2a42')
   for(let i=0;i<20;i++){
     const z=-4325.5+i*3
     line(c,1459.3,z,1461.7,z+3,.25,yellow);line(c,1461.7,z,1459.3,z+3,.25,yellow)
   }
   rect(c,1459,-4325.5,.27,61,yellow);rect(c,1461.72,-4325.5,.27,61,yellow)
   rect(c,1458.6,-4316.6,3.8,4,orange)
   if(!b.clean){
     label(c,1460,-4310,1.36,'GANTRY WORKS',yellow,14)
     label(c,1455,-4263,1.27,'KEEP LEFT',orange,10)
   }
   for(let i=0;i<4;i++)chevron(1454-i*1.6,-4257,-1,yellow)
 }
 if(abs(b.z+4352.4)<b.h+10)for(let i=0;i<3;i++){
   const x=1410+264*i,z=-4352.4,tint=i===0?sky:i===1?yellow:orange
   if(!visible(b,x+10,z,14))continue
   rect(c,x,z-3,20,6,ink)
   for(let s=-1;s<=1;s+=2)rect(c,x,z+s*2.85-.16,20,.32,orange)
   for(let n=0;n<4;n++){
     const u=x+2+n*4
     for(let s=-1;s<=1;s+=2)line(c,u,z+s*2.27,u+2.1,z,.58,tint)
   }
   rect(c,x+19.6,z-2.7,.4,5.4,ice)
   if(!b.clean)label(c,x+10,z-4.7,1.27,'LAUNCH 0'+(i+1),tint,11)
 }
}
// Sliding leaves follow the same threshold crossings as the street scene.
function entrances(b,g){
 if(!g.cityPlaces?.length)return
 const c=b.c
 for(const p of g.cityPlaces){
   if(p.outdoor||!visible(b,p.x,p.z,3))continue
   const a=p.a??PI/2,depth=p.depth??1.35,tint=hues[p.kind]||lightblue
   if(!streetSlots(p)){
     if(!b.clean)ring(c,p.x,p.z,.66,.105,tint)
     continue
   }
   const opening=doorActivity(p,g.shared?.time??g.cityTime??0),gap=.86*opening
   c.save();c.translate(p.x,p.z);c.rotate(a);c.translate(0,-depth)
   rect(c,-1.19,-.42,2.38,.74,ink)
   rect(c,-.91,-.31,1.82,.5,'#875733')
   for(let j=-1;j<=1;j+=2){
     const x=j*(gap+.45)
     rect(c,x-.45,-.22,.9,.37,'#27415a')
     rect(c,x-.45,.09,.9,.08,tint)
     rect(c,j*1.03-.086,-.28,.172,.57,ice)
   }
   if(opening>.02){
     rect(c,-gap,-.26,gap*2,.48,'#ffcc87')
     light(b,0,.37,3.5,3.4,1,.5*opening)
   }
   if(!b.clean&&!p.original){
     line(c,-.34,1.03,0,.68,.115,tint)
     line(c,.34,1.03,0,.68,.115,tint)
   }
   c.restore()
 }
}
function actors(b,g){
 const c=b.c,p=g.patrol,a=g.activity
 if(a?.active){
   if(a.ghost?.visible){c.globalAlpha=.48;car(b,a.ghost.x,a.ghost.z,a.ghost.a,lightblue,'tour');c.globalAlpha=1}
   if(a.rival?.visible)car(b,a.rival.x,a.rival.z,a.rival.a,red,'tour')
   if(a.id===3)car(b,139,202,0,yellow,'sedan',16)
   if(a.id===8)for(let i=-2;i<=2;i++){
    car(b,271,326+i*6.3,-.31,paint[3+i],'coupe',16)
    car(b,257,326+i*6.3,.31,paint[5+i],'sedan',16)
   }
 }
 if(p?.barrier&&visible(b,p.bx,p.bz,9)){
  c.save();c.translate(p.bx,p.bz);if(!p.vertical)c.rotate(PI*.5)
  for(let k=-4;k<=4;k++)rect(c,k-.48,-.4,.96,.8,k%2?red:ice)
  c.restore()
 }
 if(p?.helicopter)light(b,p.searchX,p.searchZ,17,17,6,.84)
 for(let k=0;k<g.count;k++){
  const o=g.traffic[k]
  if(o.alive)car(b,o.x,o.z,o.a,paint[k%8],trafficType[k%6],o.brake?4:0,o.hazards>0?2:o.indicator)
 }
 for(let k=0;k<g.cops.length;k++){
  const o=g.cops[k]
  if(o.alive)car(b,o.x,o.z,o.a,ice,'sedan',2)
 }
 const people=streetRoster(g)
 for(let k=0;k<people.walkers;k++){
  const o=people.crowd[k]
  if(!visible(b,o.x,o.z,3))continue
  const visit=o.visitGait?o:null
  c.globalAlpha=1-(visit?.door||0)**5
  walker(b,o.x,o.z,o.angle,o.phase,rgb(b,o.jacket),rgb(b,o.skin),rgb(b,o.hair),o.hat,o.umbrella&&rgb(b,o.cover),false,0,0,o.carry,'',o)
  c.globalAlpha=1
 }
 const peers=g.meet?.peers
 if(peers)for(let k=0;k<peers.list.length;k++){
   if(!peers.rendered[k])continue
   const o=peers.list[k]
   car(b,o.x,o.z,o.a,rgb(b,o.rgb),o.id===25?'bike':'coupe',32+(o.flags&1?4:0)+(o.walk?16:0))
   if(o.walk&&!(o.flags&8))walker(b,o.wx,o.wz,o.wa,o.phase,suit[o.outfit%5],'#c98762',ink,o.hat,false,false,o.wy,0,0,o.floorY<-.89?'Swim':'')
 }
 const o=g.walking?g.park:g
 const lift=!g.walking&&g.airborne?max(0,g.vehicleY-g.groundY):0
 if(lift){
   c.save();c.translate(o.x,o.z);c.rotate(o.a)
   rect(c,-1,-2.4,2,4.8,'#05091dbb')
   c.restore()
   if(!b.clean)label(c,g.x,g.z+3.5,max(1,11/b.s),'AIR  '+lift.toFixed(1)+' m',yellow)
 }
 car(b,o.x,o.z-min(3.4,lift*.34),o.a,rgb(b,g.paint),g.vehicle.shape,1+(g.walking?16:0)+(g.boosting?8:0)+(g.brake?4:0),0,g.mods,g.door)
 if(g.walking||g.character.entry){
   const d=g.drivers[g.driver],u=g.character,k=u.entry?g.exit:1
   walker(b,g.park.x+(u.entry?u.boardX-g.park.x:g.x-g.park.x)*k,g.park.z+(u.entry?u.boardZ-g.park.z:g.z-g.park.z)*k,g.a,g.walkPhase,suit[d.outfit%5],rgb(b,d.skin??0xc98b66),rgb(b,d.hair??0x301d2e),d.hat,false,true,u.height,u.crouch,0,u.mode)
   const elevation=(u.floorY??0)+u.height
   if(!b.clean&&!u.entry&&u.mode!=='Swim'&&(elevation>=1||u.mode==='Climb'||u.mode==='Fall')){
     const scale=max(.66,11/b.s)
     const verb=u.mode==='Climb'?'↑  ':u.mode==='Fall'?'↓  ':''
     label(c,g.x,g.z+1.35+scale,scale,verb+elevation.toFixed(1)+' m',verb?yellow:lightblue)
   }
 }
 if(!g.walking&&(g.spark>0||g.v>9&&((g.wetness??g.rain)>.12||abs(g.slipAngle)>.15))){
   c.save();c.translate(g.x,g.z);c.rotate(g.a)
   const metal=g.spark>0,drift=abs(g.slipAngle)>.15
   for(let i=0;i<24;i++){
    const f=(i*.6180339+b.t*2.86)%1,r=(.09+f)*.16
    const x=(metal?g.sparkSide:i%2?1:-1)*(1+f*(.35+i%6*.14))-g.slide*.065*f,z=1.43+f*(3+g.v*.06)
    c.globalAlpha=(1-f)*(metal?.95:.42)
    if(metal)line(c,x,z,x+.24*g.sparkSide,z+.48,.072,i%2?yellow:ice)
    else rect(c,x,z,r,r,drift?'#b0c4d6':'#7de2ff')
   }
   c.restore()
 }
 if(p?.helicopter&&visible(b,p.hx,p.hz,10)){
  c.save();c.translate(p.hx,p.hz);rect(c,-1.3,-2.2,2.6,4.4,ink);rect(c,-1,-2,2,.88,'#4e617d')
  rect(c,-.24,0,.48,6,ink);rect(c,-1.2,5.8,2.4,.29,red)
  c.rotate(b.t*22);rect(c,-6,-.16,12,.32,'#dadff4a5');rect(c,-.16,-6,.32,12,'#dadff4a5');c.restore()
 }
}
function drops(b,w,h,q){
 const c=b.c
 c.beginPath()
 const n=floor(min(q?.drops??120,195)*b.rain)
 for(let i=0;i<n;i++){
   const f=.83+(i%11)*.052
   const x=(i*31.927%1)*w,y=(i*.7915+b.t*1.27*f)%1*h
   c.moveTo(x,y);c.lineTo(x+1.45*f,y-8*f)
 }
 c.lineWidth=.94;c.strokeStyle='#abddee58';c.stroke()
}
export function streetCanvas(c,W,H,t,g,q,camera){
 let b=store.get(g)
 if(!b){b=assets();store.set(g,b)}
 b.c=c;b.t=g.shared?.time??g.time;b.dim=.12+.88*(g.lampGain??(1-g.day));b.rain=g.rain;b.instances=0
 b.clean=!!(g.photo||g.director?.active||g.garage)
 const speed=min(1,g.v/62),span=(48+speed*34)*(1-.46*g.exit)
 b.s=max(min(W,H)/span,max(W,H)/173)
 const look=min(13,g.speed*.23)
 b.x=g.x+sin(g.a)*look;b.z=g.z-cos(g.a)*look
 const garage=g.garage&&!g.netMenu
 if(garage){
   b.s=min(W,H)*(g.portrait?.054:.091)
   b.x=g.walking?g.park.x:g.x;b.z=g.walking?g.park.z:g.z
 }
 let rotation=0
 if(!garage&&camera&&(g.photo||g.director?.active)){
   const dx=camera.position.x-g.x,dz=camera.position.z-g.z
   const height=camera.position.y-(g.walking?.92:.73)
   const radius=hypot(dx,dz,height)
   rotation=atan2(dx,dz)
   b.x=g.x;b.z=g.z
   b.s=max(min(W,H)/max(g.walking?3.2:8,radius*2.65),max(W,H)/190)
 }else if(!garage&&!g.walking){
   // Scenic travel stops briefly pull back so the landmark is in frame.
   for(let i=0;i<overlooks.length;i++){
    const place=overlooks[i],k=max(0,1-hypot(g.x-place.x,g.z-place.z)/27)*max(0,1-g.v/13)
    if(!k)continue
    const r=i===0?118:i===1?109:91
    b.s+=(max(min(W,H)/r,max(W,H)/205)-b.s)*k
    if(i>=overlooks.length-routeStops.length){
      b.x+=sin(place.a)*32*k;b.z-=cos(place.a)*32*k
    }else b.z-=k*(i===0?41:i===1?13:24)
   }
 }
 const s=b.s
 const co=abs(cos(rotation)),si=abs(sin(rotation))
 b.w=(W*co+H*si)/(2*s);b.h=(W*si+H*co)/(2*s)
 c.save();c.imageSmoothingEnabled=false
 rect(c,0,0,W,H,'#081c35')
 c.save();c.translate(W*.5,H*.5);c.rotate(rotation);c.scale(s,s);c.translate(-b.x,-b.z)
 for(let i=floor((b.x-b.w)/132);i<=floor((b.x+b.w)/132);i++){
   for(let j=floor((b.z-b.h)/132);j<=floor((b.z+b.h)/132);j++)block(b,i,j)
 }
 infrastructure(b,g)
 riverCanvas(b,g,light,label)
 if(!garage)entrances(b,g)
 if(!b.clean)markers(b,g)
 if(!garage)actors(b,g)
 if(g.shared)locateNames(g,null,{b,s,rotation,W,H})
 if(!garage&&g.shared)for(const e of g.shared.props.patches){
   const age=g.shared.time-e.at
   if(age>(e.id===19?18:30)||!visible(b,e.x,e.z,6))continue
   let seed=e.seq^e.seat
   const next=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)>>>8)/16777216
   for(let i=0;i<8;i++){
     const fan=(next()-.5)*(1.3+e.strength*2),kick=next()*(1.2+e.strength*2.1)
     const size=.12+next()*.14;next();next()
     rect(c,e.x+e.vx*kick-e.vz*fan,e.z+e.vz*kick+e.vx*fan,size,size,e.id===19?'#66943d':e.id===20?'#945329':'#888d9a')
   }
 }
 const crash=g.remoteImpact
 if(crash&&!garage&&!g.stable&&crash.deltaV>4.2&&g.time-crash.time<.42){
   const t=g.time-crash.time
   c.save();c.translate(crash.x,crash.z);c.globalAlpha=max(0,1-t/.42)
   for(let i=0;i<12;i++){
     c.rotate(2.4)
     rect(c,.25+t*(3+i%6),-.038,.29+i*.035,.085,i%2?'#ffb345':'#fff5c5')
   }
   c.restore()
 }
 c.restore()
 if(g.day>.01||g.sunset>.01){
   c.globalCompositeOperation='lighter';c.globalAlpha=g.day*.27+g.sunset*.24
   rect(c,0,0,W,H,g.day>=g.sunset?'#b4daed':'#ff713b')
   c.globalCompositeOperation='source-over';c.globalAlpha=1
 }
 if(garage){
   rect(c,0,0,W,H,'#0610228a')
   const x=g.portrait?W*.5:W*(1+(g.previewWidth||.36))*.5,y=g.portrait?H*.2:H*.5
   const a=(g.previewAngle||0)-.5
   c.save();c.translate(x,y)
   const space=min(W*(g.portrait?.79:1-(g.previewWidth||.36)),H*(g.portrait?.34:.62))
   const zoom=space/(g.previewDriver?g.portraitShot?1.85:3.1:5.8)
   c.scale(zoom,zoom);c.translate(-b.x,-b.z)
   if(g.previewDriver){
     const d=g.drivers[g.driver]
     c.translate(b.x,b.z);c.scale(1/zoom,1/zoom)
     portrait(c,0,0,space,d,g.previewAngle||0,g.portraitShot,suit[d.outfit%5],rgb(b,d.skin??(g.driver?0x986147:0xc98b66)),rgb(b,d.hair??(g.driver?0x311c1e:0x18121a)))
   }else car(b,b.x,b.z,a,rgb(b,g.paint),g.vehicle.shape,1,0,g.mods)
   c.restore()
 }
 if(!garage&&g.mist>.12){
   const fog=c.createRadialGradient(W*.5,H*.5,0,W*.5,H*.5,Math.hypot(W,H)*.56)
   const col=g.day>.48?'#abbfd2':'#41597a'
   fog.addColorStop(0,col+'00');fog.addColorStop(1,col+'cc')
   c.globalAlpha=g.mist*.79;rect(c,0,0,W,H,fog);c.globalAlpha=1
 }
 if(g.rain>.06&&!garage)drops(b,W,H,q)
 c.imageSmoothingEnabled=true;c.drawImage(b.art.vignette,0,0,W,H)
 c.restore()
 if(q)q.instances=b.instances
}

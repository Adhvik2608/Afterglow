import {paintVista,windowMood} from './room-view.js'
import {roomLife} from './room-life.js'
import {roomCast} from './room-cast.js'
import {roomPeers,peerPlan} from './room-peers.js'
import {roomMaterials,shopBoard,repairQuote} from './room-materials.js'
import {stockRoom,palettes,venueDecor} from './room-goods.js'
import {resort,special} from './resort.js'
import * as T from 'three'
import {blocks,texture,sign} from './architecture.js'
import {brands,hues,wingName} from './addresses.js'
import {dressedModel} from './driver-model.js'
import {fabric} from './traffic-people.js'
import {poseWalker} from './gait.js'
import {accelerate,resetMotion} from './foot-motion.js'
import {balance,commit,spend} from './save.js'
import {service} from './shop.js'
const {PI,sin,cos,abs,hypot,min,max}=Math
const limit=(x,l,h)=>max(l,min(h,x))
// A single reusable interior. A visit changes the transforms and colour slots
// of a bounded furniture kit, while city and network coordinates stay outdoors.
export function interiors(g){
 const scene=new T.Scene(),cam=new T.PerspectiveCamera(68,1,.04,40)
 const box=blocks(scene,new T.BoxGeometry(),1110)
 const lit=blocks(scene,new T.BoxGeometry(),230,true)
 const round=blocks(scene,new T.CylinderGeometry(.5,.5,1,16),240)
 const bulb=blocks(scene,new T.SphereGeometry(.5,9,6),200)
 const theme=resort(scene),finishes=roomMaterials([box,round,bulb])
 const life=roomLife(),cast=roomCast(scene,life.crew)
 const player=dressedModel(scene),guest={x:0,z:0,speed:0,angle:0,slim:0}
 const contact=new T.Mesh(new T.CircleGeometry(.44,16).rotateX(-PI/2),new T.MeshBasicMaterial({color:0x180f21,transparent:true,opacity:.51,depthWrite:false}))
 scene.add(contact)
 let arm=4,previousView=-1
 const key=new T.DirectionalLight(0xfff3dd,1.52);key.position.set(-4,7,2)
 const fill=new T.HemisphereLight(0xe6edff,0xceadb6,1.42)
 const lamp=new T.PointLight(0xffc37c,14,6.5,1.74);lamp.position.set(.82,2.45,-1.91)
 const second=new T.PointLight(0xffc699,16,7.6,1.67);second.position.set(2.2,2.85,8.79)
 scene.add(key,fill,lamp,second)
 scene.background=new T.Color(0x342736)
 const print=texture(512,512,(c,w,h)=>{
  const sky=c.createLinearGradient(0,0,0,h);sky.addColorStop(0,'#0b3250');sky.addColorStop(.48,'#ed7680');sky.addColorStop(.68,'#f9bb62');sky.addColorStop(1,'#00b2b2')
  c.fillStyle=sky;c.fillRect(0,0,w,h)
  c.fillStyle='#fff5d4';c.beginPath();c.arc(315,239,74,0,7);c.fill()
  for(let j=0;j<3;j++){
   c.fillStyle=['#904e6c','#424769','#132f46'][j];c.beginPath();c.moveTo(0,h)
   for(let x=0;x<w;x++)c.lineTo(x,320+30*j+32*sin(x*.016+j*2)+13*cos(x*.04+j))
   c.lineTo(w,h);c.fill()
  }
  c.fillStyle='#f2d0ae';c.font='900 38px Arial';c.fillText('VESPER BAY',26,54)
  c.fillStyle='#fff';c.font='14px Arial';c.fillText('S O U T H    C O A S T     /     0 7',29,78)
 })
 const view=texture(1024,440,()=>{})
 const reduced=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')
 let mood='',paintedDoor=null
 function refreshWindows(){
   const sky=windowMood(g)
   if(mood===sky&&paintedDoor===door)return
   mood=sky;paintedDoor=door
   paintVista(view,door,mood)
   const club=door.type==='club',day=mood==='Day',warm=mood==='Sunset',rain=mood==='Storm'
   key.color.set(day?0xfff6e2:warm?0xffd5ad:rain?0xd3e3ff:0xf2e9ed)
   key.intensity=(day?1.84:warm?1.68:1.39)*(club?.8:1)
   fill.color.set(club?0xbe9cec:door.type==='office'?0xe1f3ff:day?0xc3e7ff:warm?0xf8dddf:rain?0xbacadc:0xc3ceff)
   fill.intensity=day?1.68:1.51
   lamp.intensity=(kind===4?10:12)*(day?.83:club?1.38:1.09)
 }
 function wall(map,w,h,x,y,z,a=0){
  const pl=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map}));pl.position.set(x,y,z);pl.rotation.y=a;scene.add(pl);return pl
 }
 const windowView=wall(view,5.5,2.63,-5.94,1.75,-1.56,PI/2)
 const portal=wall(view,1.615,2.87,0,1.45,4.904,PI)
 const doorUV=portal.geometry.attributes.uv
 for(let i=0;i<4;i++)doorUV.setX(i,.38+.24*doorUV.getX(i))
 let panelIndex=0,opening=0,fresh=true,quoted=0
 let convoy
 function socialize(dt=0){
   const open=life.update(g.shared?.time??g.cityTime??time,time,rx,rz,wait,legal,g.indoorSync?.peers)
   g.indoorSync?.update(dt)
   if(open===opening)return
   opening=open
   const buffer=box.mesh.instanceMatrix,offset=16*panelIndex
   buffer.array[offset+12]=-1.67*open;buffer.array[offset+28]=.59-1.67*open
   // The two animated instances share a contiguous upload region.
   if(!fresh&&!buffer.updateRanges.length)buffer.addUpdateRange(offset,32)
   buffer.needsUpdate=true
 }
 function nearestPerson(distance=2.6){
   let nearest=null
   for(const p of life.crew){
     if(!p.inside||!p.rendered||((p.z>5)!==(rz>5)&&abs(p.x-2.72)>1))continue
     const d=hypot(p.x-rx,p.z-rz)
     if(d<distance){nearest=p;distance=d}
   }
   return nearest
 }
 function greet(person){
   if(person?.inside){
     person.until=time+1.8
     g.indoorSync?.action(2,life.crew.indexOf(person))
   }
 }
 const board=texture(512,512,()=>{})
 const picture=wall(print,1.85,1.85,-2.75,1.99,-4.87)
 const signboard=wall(sign('Vesper',hues[0]),3.37,.84,1.06,2.46,-4.89)
 // Reuse the skyline artwork and a pair of sign faces across all visits.
 const panorama=wall(view,5.21,2.32,-2.92,1.91,8.25,PI/2)
 const rearUV=panorama.geometry.attributes.uv
 for(let i=0;i<4;i++)rearUV.setX(i,.98-.91*rearUV.getX(i))
 const nameplate=wall(sign('Vesper',hues[0]),2.55,.63,2.72,3.14,4.86,PI)
 const station=wall(nameplate.material.map,3.45,.86,2.72,2.41,11.35,PI)
 const blockers=new Float32Array(46*4),wood=0x8a5438,dark=0x222337,brass=0xca8d4b,cream=0xffdeac

 const inventory=[0xe0663d,0xd39652,0x2fa9a1,0x41658a,0xd9d3af,0x993753]
 let n=0,rx=0,rz=0,yaw=0,tilt=0,kind=0,door,serviceX=0,serviceZ=0,time=0,wait=0,speed=0,entry=0,slide=0
 const stage=g.indoorStage={legal,blockers,get solids(){return n},get desk(){return {x:serviceX,z:serviceZ+.57}},crew:life.crew,visit:0,get x(){return rx},get z(){return rz},
   get angle(){return yaw},get speed(){return abs(slide)>.015?hypot(slide,speed):speed}}
 const motion={}
 function solid(x,z,w,d){
  if(n>=blockers.length/4)throw Error('Indoor collision table is full')
  const i=4*n++
  blockers[i]=x;blockers[i+1]=z;blockers[i+2]=w*.5+.22;blockers[i+3]=d*.5+.22
 }
 function legal(x,z){
   if(abs(x)>5.61||z< -4.55||z>11.09)return false
   if(z>4.55&&z<5.42&&(x<1.81||x>3.63))return false
   if(z>=5.42&&x< -2.61)return false
   for(let i=0;i<4*n;i+=4)if(abs(x-blockers[i])<blockers[i+2]&&abs(z-blockers[i+1])<blockers[i+3])return false
   return true
 }
 function plant(x,z,h){
   round(x,.26,z,.56,.5,.56,0x965d3d)
   round(x,.498,z,.59,.066,.59,0xc28d64)
   round(x,.539,z,.495,.038,.495,0x342218)
   for(let i=0;i<11;i++){
     const a=i*2.4
     bulb(x+.22*sin(a),.57+.24*h+.15*sin(i),z+.22*cos(a),.19,h,.125,i%2?0x2c7659:0x579051,a,.15+(i%5)*.21)
   }
   solid(x,z,.43,.43)
 }
 function pendant(x,z,h){
   round(x,3.62-h*.5,z,.022,h,.022,dark)
   round(x,3.56-h,z,.54,.23,.54,0xad7849)
   round(x,3.436-h,z,.536,.035,.536,dark)
   lit(x,3.416-h,z,.337,.018,.337,0xffdfa1)
 }
 function rack(x,z,unit){
   solid(x,z,1.47,.71)
   for(let j=0;j<2;j++)box(x+(j-.5)*1.44,1.29,z,.067,2.53,.61,dark)
   for(let i=0;i<5;i++){
    let y=.2+.47*i
    box(x,y,z,1.48,.061,.61,wood)
    if(i%2===0)box(x,y-.021,z+.309,1.47,.039,.018,brass)
    for(let j=0;j<6;j++){
     const h=.16+.187*abs(sin(j*2+i*5+unit))
     const xx=x-.56+j*.224,col=inventory[(unit*3+j+i*2)%6]
     if(kind===2){
       box(xx,y+.081,z,.19,.083,.388,col)
       box(xx,y+.173,z,.19,.089,.371,inventory[(unit+j+i+2)%6])
       box(xx,y+.265,z,.18,.091,.354,j%2?cream:dark)
     }else if((kind===1||kind===4||kind===3)&&j===1&&i%2===0){
       round(xx,y+.154,z+.03,.173,.253,.173,col)
       round(xx,y+.299,z+.03,.134,.053,.134,kind===3?dark:brass)
       round(xx,y+.164,z+.03,.176,.073,.176,cream)
     }else{
       box(xx,y+h/2+.031,z,.17,h,.31,col)
       box(xx,y+h*.5+.04,z+.158,.115,.052,.011,cream)
     }
    }
   }
 }
 function sofa(x,z,color){
   solid(x,z,3.45,1.43)
   box(x,.3,z,3.49,.49,1.23,dark)
   for(let i=-1;i<=1;i++){
    box(x+i,.55,z,.988,.235,1.13,color)
    box(x+i,.86,z-.55,.987,.74,.26,color,0,-.11)
   }
   for(let i=-1;i<=1;i+=2){
    box(x+1.63*i,.64,z,.28,.74,1.2,color)
    box(x+1.27*i,.91,z-.13,.49,.5,.21,i<0?0xcc6434:0xf0dfbf,.29*i,-.31,.18*i)
   }
 }
 function table(x,z){
  round(x,.76,z,1.28,.102,1.28,wood);round(x,.38,z,.12,.7,.12,dark);round(x,.06,z,.65,.09,.65,dark)
  round(x,.831,z,.273,.025,.273,cream)
  round(x,.925,z,.159,.183,.159,cream);round(x,1.016,z,.141,.012,.141,0x4e3426)
  round(x+.09,.933,z,.071,.078,.04,cream)
  box(x-.241,.821,z+.087,.192,.013,.304,0xe7d9bb,.32)
  box(x+.224,.825,z-.128,.028,.023,.257,brass,.51)
  solid(x,z,1.3,1.27)
  for(let j=-1;j<=1;j+=2){
    const xx=x+.93*j
    round(xx,.49,z,.53,.115,.53,0xb45536);round(xx,.24,z,.105,.47,.105,brass)
    box(xx+.23*j,.72,z,.074,.49,.54,wood)
    solid(xx,z,.43,.5)
  }
 }
 // The lobby and rear room use one collision table, floor and instancing pass.
 function wing(a,c,accent){
   const label=wingName(a),luxury=special(a)
   nameplate.material.map.dispose()
   station.material.map=nameplate.material.map=sign(label,c,kind===0?'V E S P E R   A U D I O':'V E S P E R   /   0 2')
   // Door centred at x=2.72, separated from the street door at x=0.
   box(-2.25,1.8,5,7.5,3.76,.15,0x80594a)
   box(4.97,1.8,5,2.06,3.76,.15,0x80594a)
   box(2.72,3.17,5,2.44,1.02,.15,accent)
   for(const side of [-1,1]){
     box(2.72+side*1.2,1.36,5,.11,2.72,.24,brass)
     lit(2.72+side*1.15,1.36,5,.035,2.72,.25,c)
   }
   box(2.72,.012,5,2.42,.027,.29,brass)
   box(1.5,-.104,8.25,9,.2,6.5,kind===3?0x576272:0x774936)
   box(1.5,3.72,8.25,9,.18,6.5,dark)
   for(const side of [-1,1]){
     box(1.5+side*4.5,1.81,8.25,.11,3.78,6.5,accent)
     lit(1.5+side*3.87,3.59,8.25,.078,.06,6.21,c)
   }
   for(let j=0;j<4;j++)box(-2.89,1.91,5.67+j*1.72,.09,2.43,.052,dark)
   for(let j=0;j<8;j++)box(-2.47+1.13*j,3.57,8.25,.097,.14,6.5,wood)
   box(1.5,1.8,11.5,9,3.76,.15,accent)
   box(2.72,.48,10.62,3.49,.94,1.04,dark)
   box(2.72,.99,10.62,3.63,.094,1.13,cream)
   solid(2.72,10.62,3.56,1.13)
   lit(2.72,.86,10.09,3.42,.039,.04,c)
   for(let i=0;i<10;i++)box(1.14+i*.35,.446,10.07,.063,.74,.07,brass)
   for(const side of [-1,1])pendant(2.72+side*1.26,9.65,.67)
   plant(5.06,6.01,1.4)
   if(kind===0){
     sofa(-.62,6.37,door.id%2?0x427975:0xb25d45)
     table(-.55,8.67)
     // Twin speakers and a vinyl deck.
     for(const x of [1.43,4.01]){
       box(x,1.44,10.62,.5,.81,.49,wood)
       for(const y of [1.3,1.67])round(x,y,10.36,.33,.05,.33,dark,0,PI/2)
     }
     box(2.72,1.09,10.57,1.31,.11,.84,wood)
     round(2.72,1.17,10.57,.73,.05,.73,dark)
     round(2.72,1.21,10.57,.24,.02,.24,c)
     for(let j=0;j<8;j++)lit(2.02+j*.21,1.44,11.35,.11,.08+.54*abs(sin(j*4+door.id)),.08,c)
   }else if(kind===2){
     sofa(-.61,6.34,0x596778)
     for(let j=0;j<7;j++){
       const x=-2+j*.39
       box(x,1.2,10.61,.33,1.14,.54,inventory[(j+door.id)%6])
       box(x,1.69,10.61,.34,.35,.74,inventory[(j+door.id)%6])
     }
     box(-.84,1.98,10.61,2.9,.075,.07,brass)
     solid(-.84,10.61,2.9,.87)
     for(const x of [1.58,2.72,3.86]){
       const tint=inventory[(door.id+Math.floor(x))%6]
       bulb(x,1.18,10.57,.57,.39,.54,tint)
       box(x,1.09,10.31,.45,.05,.31,tint)
     }
   }else if(kind===3){
     // A wheel balancing stand and diagnostic display.
     for(const x of [-1.66,-.63,.4]){
       box(x,.21,8.45,.85,.41,.66,0xbd4428)
       box(x,.8,8.45,.19,1.22,.19,brass)
       round(x,1.18,8.37,.89,.41,.89,dark,0,PI/2)
       round(x,1.18,8.16,.59,.036,.59,luxury?brass:0x8993a3,0,PI/2)
       round(x,1.18,8.13,.19,.042,.19,dark,0,PI/2)
       solid(x,8.45,.91,.76)
     }
     box(2.72,1.48,10.58,1.78,.81,.11,dark)
     for(let i=0;i<14;i++)lit(2.03+i*.106,1.45+.12*sin(i*.74),10.5,.059,.165+.14*cos(i*.73),.019,c)
     rack(-1.31,10.8,3)
   }else if(kind===1||luxury){
     table(-.69,7.14);table(-.69,9.67)
     for(const x of [1.72,2.72,3.72]){
       round(x,1.43,10.72,.5,.76,.5,kind===1?brass:0x52aa95)
       round(x,1.83,10.72,.54,.063,.54,cream)
       round(x,1.17,10.26,.21,.25,.21,cream)
       round(x,1.302,10.26,.18,.024,.18,kind===1?wood:0xee783d)
     }
   }else{
     for(let j=0;j<3;j++){
       const x=j*1.24-1.96
       box(x,.34,8.37,1.19,.68,1.19,wood)
       solid(x,8.37,1.19,1.19)
       for(let k=0;k<16;k++)bulb(x-.408+(k%4)*.27,.74+abs(sin(k))*.066,7.962+(k>>2)*.27,.24,.24,.24,[0xe19e2e,0xcd4433,0x72a14b][j])
     }
     rack(-.77,10.77,4)
     for(let j=0;j<8;j++){
       const x=1.38+j*.38
       round(x,1.22,10.55,.23,.36,.23,inventory[j%6])
       round(x,1.416,10.55,.202,.043,.202,cream)
       round(x,1.238,10.55,.237,.119,.237,cream)
       box(x,1.23,10.419,.102,.037,.017,dark)
     }
   }
 }
 function enter(a){
  theme.hide();door=a;kind=a.kind;time=wait=speed=slide=n=0;entry=g.stable?0:1
  box.mesh.instanceMatrix.clearUpdateRanges();life.enter(a,g.incident,g.time);opening=0;fresh=true
  box.reset();round.reset();bulb.reset();lit.reset()
  rx=0;rz=3.46;yaw=0;tilt=-.112;arm=4;previousView=-1
  if(g.indoorSync)rx=g.indoorSync.seat%2?.49:-.49
  const accent=palettes[a.type]||[0x19756b,0x833c31,0x3d2544,0x353b4d,0x255465][kind]
  const c=hues[kind]
  const premium=special(a),suite=!kind&&a.type&&a.type!=='home'
  picture.material.map=kind||suite?board:print
  if(kind||suite)quoted=shopBoard(picture,kind,premium,g,a)
  lamp.position.set(kind?.82:-2.8,kind?2.47:2.15,kind?-2.17:.57)
  lamp.color.set(kind===3?0xd6ebff:kind===2?0xffdece:0xffc17f)
  refreshWindows()
  second.position.x=2.2;second.color.set(0xffc699)
  if(a.type==='club')lamp.color.set(0xff56ab)
  box(0,3.72,0,12.4,.18,10.4,0x352d31)
  box(0,-.12,0,12,.2,10,0x19131c)
  box(0,-.027,0,12,.045,10,kind===3?0x74787f:kind===4?0x879598:0x9a7256)
  box(0,1.8,-5,12.1,3.77,.14,accent)
  wing(a,c,accent)
  for(let j=-1;j<=1;j+=2){
   box(6*j,1.81,0,.11,3.78,10,0x725443)
   lit(j*4.57,3.605,0,.062,.058,9.82,0xffcca0)
   box(j*5.89,.18,0,.065,.33,9.97,dark)
  }
  for(let j=0;j<=4;j++)box(-5.87,1.76,-4.31+j*1.375,.1,2.89,.073,dark)
  for(let j=0;j<=10;j++)box(j*1.11-5.55,3.59,0,.11,.15,10.1,wood)
  for(let j=-1;j<=1;j+=2)box(j*.86,1.5,4.81,.12,3,.18,dark)
  panelIndex=box.mesh.count
  box(0,1.45,4.81,1.64,2.9,.135,0x202632);lit(0,2.9,4.72,1.75,.068,.063,c)
  box(.59,1.2,4.72,.048,.51,.056,brass)
  signboard.position.set(suite?0:1.06,suite?3.05:2.46,-4.89)
  signboard.visible=!!kind||!!a.type&&a.type!=='home';signboard.material.map.dispose();signboard.material.map=sign(a.type?a.name:special(a)||brands[kind],c,kind===0?'N º   '+(a.id+1):'V E S P E R   B A Y')
  box(-2.75,1.99,-4.895,1.97,1.97,.042,dark)
  plant(-5.2,3.84,1.66);plant(-5.16,-4.26,1.26);plant(5.05,3.81,1.37)
  if(kind===0){
    box(-2.41,.008,.9,4.65,.02,3.56,0x26535a)
    for(let j=-1;j<=1;j+=2)for(let i=0;i<5;i++)box(-2.41,.024,.9+(1.67-i*.044)*j,4.57,.012,.018,cream)
    sofa(-3.04,-1.25,door.id%2?0x658e82:0x995b52)
    solid(-2.95,.53,1.67,1.02)
    round(-2.95,.43,.53,1.54,.09,1.13,wood);round(-2.95,.23,.53,.93,.4,.77,0x26252d)
    for(let i=0;i<3;i++)box(-3.18,.52+i*.052,.43,.46,.048,.34,inventory[i],i*.18)
    pendant(-2.91,.49,1.08)
    // Wood screen, an open bedroom, wardrobe, bed, kitchen island and range.
    box(3.85,1.69,-.25,4.3,3.38,.17,0xa48363);solid(3.85,-.25,4.3,.18)
    for(let j=0;j<24;j++)box(1.74+j*.18,1.68,-.135,.067,3.34,.14,wood)
    if(a.type==='hotel')solid(1.89,-2.9,.36,1.06)
    if(a.type==='office'){
      box(4.1,.956,-2.53,3.54,.114,2.39,wood)
      for(const x of [2.64,5.53])box(x,.448,-2.53,.38,.899,2.16,dark)
    }else{
    box(4.13,.39,-2.53,3.55,.65,2.48,0x37444c);box(4.1,.76,-2.53,3.54,.32,2.39,0xede7d8)
    box(3.53,.964,-2.53,2.45,.12,2.49,accent)
    for(let j=0;j<2;j++)box(5.26,1.02,-3.1+j*1.16,.67,.27,.93,0xe3d4c2,0,0,.13)
    }
    solid(4.1,-2.53,3.5,2.54)
    box(0,1.3,-4.46,1.8,2.6,.81,wood);solid(0,-4.46,1.8,.8)
    for(let i=-1;i<=1;i+=2)box(i*.15,1.3,-4.03,.03,.45,.04,brass)
    box(5.31,.5,1.78,1.24,1,3.52,dark);solid(5.31,1.78,1.24,3.52)
    box(5.31,1.03,1.78,1.37,.08,3.65,cream)
    for(let i=0;i<4;i++)box(5.52,2.43,.51+i*.82,.8,.89,.8,wood)
    lit(5.13,1.91,1.78,.078,.06,3.26,0xffd3a2)
    pendant(3.06,1.98,1)
    serviceX=0;serviceZ=-3.96
  }else{
    serviceX=.91;serviceZ=-1.96
    box(1.05,.54,-2.35,3.7,1.08,.88,accent);solid(1.05,-2.56,3.73,1.38)
    box(1.05,1.09,-2.35,3.85,.09,1.03,cream)
    lit(1.05,.93,-1.89,3.61,.036,.044,c)
    for(let i=0;i<27;i++)box(-.71+.135*i,.44,-1.89,.054,.8,.044,wood)
    box(2.37,1.32,-2.27,.53,.37,.085,dark,0,.19)
    lit(2.37,1.34,-2.21,.47,.29,.025,0x66c3cc,0,.19)
    for(let j=0;j<3;j++)pendant(-.24+j*1.26,-2.35,.51)
    for(let j=0;j<2;j++)rack(3.36+j*1.63,-4.53,j+kind)
    if(theme.setup(a,box,lit,round,bulb,solid,plant,pendant)){}else if(kind===1){
      for(let j=0;j<3;j++)table(-3.81,-2.61+j*2.7)
      sofa(3.14,.52,a.type==='club'?0x572248:0xaf6943);table(3.05,2.27)
  
    }else if(kind===2){
     for(let j=-1;j<=1;j+=2){
      box(3.89*j,1.99,.09,2.71,.061,.09,brass)
      solid(3.89*j,.09,2.71,.8)
      for(let n=-1;n<=1;n+=2)box(3.89*j+1.31*n,1,.09,.053,2,.07,dark)
      for(let n=0;n<8;n++){
       const x=3.89*j-1.06+n*.29
       const tint=inventory[(n+1+j)%6]
       box(x,1.24,.09,.16,.75,.52,tint)
       box(x,1.526,.09,.169,.332,.56,tint)
       for(const side of [-1,1]){
         box(x,1.526,.089+side*.292,.184,.346,.16,tint,0,-side*.28)
         box(x,1.381,.089+side*.341,.187,.041,.164,cream,0,-side*.28)
         box(x,1.699,.09+side*.129,.039,.028,.311,brass,0,side*.31)
       }
       box(x,1.709,.09,.132,.047,.212,dark)
       box(x,1.372,.361,.096,.061,.012,cream)
       round(x,1.84,.09,.044,.29,.044,brass)
      }
     }
     sofa(-3.68,2.65,0x495565)
    }else if(kind===3){
      for(let i=0;i<5;i++)for(let j=0;j<3;j++){
       const x=-4.53+(i%2),z=-2+(i>>1)*1.23
       if(a.type==='warehouse'||a.type==='construction'){
         const y=.182+j*.373
         box(x,y,z,.855,.36,.842,i%3?0x97623d:0xb68c56)
         for(const side of [-1,1])box(x+side*.272,y,z,.057,.368,.858,dark)
         box(x,y,z+.429,.21,.123,.011,cream)
         box(x,y,z+.437,.174,.041,.011,dark)
       }else{
         round(x,.175+j*.36,z,.86,.34,.86,0x161821);round(x,.36+j*.36,z,.47,.052,.47,0x7b8691)
       }
       if(!j)solid(x,z,.85,.85)
      }
      for(let j=0;j<5;j++){
       box(4.91,.18+j*.36,.63,1.48,.355,3.87,0x923529)
       box(4.15,.27+j*.36,.63,.069,.038,3.48,0xabb9bc)
      }
      solid(4.91,.8,1.52,3.92)
    }else{
     for(let j=0;j<3;j++)for(let k=0;k<2;k++)rack(-4.96+k*1.65,-2.7+j*2.56,j+k)
     rack(3.59,.3,2);rack(3.59,2.67,1)
    }
  }
  if(g.levels?.length>1){
    // Metal lift and a marked fire stair doorway share the solid south
    // boundary. The interaction strips face into the current room.
    for(const u of [-1.88,-3.7]){
      box(u,1.37,4.85,1.57,2.74,.1,0x192733)
      lit(u,2.68,4.75,1.41,.044,.07,0x89ffdd)
    }
    for(const s of [-1,1])box(-1.88+s*.35,1.28,4.77,.681,2.56,.046,0x7d8b96)
    box(-2.6,1.25,4.72,.14,.43,.086,0x1b2629)
    for(const y of [1.16,1.31])lit(-2.6,y,4.66,.065,.065,.027,0xa5ffdd)
    for(let i=0;i<4;i++){
      lit(-4.03+i*.21,1.28+i*.16,4.77,.22,.04,.035,0xa5ffdd)
      lit(-3.93+i*.21,1.36+i*.16,4.77,.04,.19,.035,0xa5ffdd)
    }
    box(-3.7,1,4.71,1.26,.09,.1,0xafbac3)
  }
  if(a.level==='B1'){
    for(const k of [-1,1]){
      box(k*1.45,.004,.4,.082,.013,3.32,0xe6c356)
      box(k*3.68,3.24,.25,3.92,.21,.24,0x656a70)
      lit(k*3.68,3.128,.25,2.91,.026,.14,0xc6efff)
    }
    for(let i=0;i<7;i++)box(-1.2+i*.4,.011,2.32,.2,.01,.28,0xe6c356)
  }
  if(a.level==='L2')for(let i=0;i<8;i++)lit(5.87,2.87-i*.114,-.54,.082,.043,6.54-i*.57,0xffb876)
  if(a.type)venueDecor(a,box,lit,round,bulb)
  stockRoom(a,premium,box,lit,round,bulb,inventory)
  finishes.bake(a,c,blockers,n,premium)
  box.done();lit.done();round.done();bulb.done()
  g.room=a;stage.visit++;socialize()
  resetMotion(motion)
  if(g.character)resetMotion(g.character)
  g.speed=g.v=0;g.duck=.31;g.throttle=0
 }
 function step(dt,keys){
  time+=dt;wait=max(0,wait-dt)
  if(kind===3&&quoted!==repairQuote(g))quoted=shopBoard(picture,kind,special(door),g)
  // The virtual left stick follows the view. Keyboard A/D keep their
  // turn behaviour, and physical throttle/steer remain valid without a pad.
  const pad=g.movePad
  const walk=(keys.has('KeyW')||keys.has('ArrowUp')?1:keys.throttle||0)-(keys.has('KeyS')||keys.has('ArrowDown')?1:keys.brake||0)
  const rawForward=walk+(pad?.y||0),rawSide=pad?.x||0
  const scale=1/max(1,hypot(rawForward,rawSide))
  const f=rawForward*scale,side=rawSide*scale
  yaw+=dt*2.05*((keys.has('KeyD')||keys.has('ArrowRight')?1:0)-(keys.has('KeyA')||keys.has('ArrowLeft')?1:0)+(keys.steer||0))
  entry=max(0,entry-3.8*dt);arm=min(4,arm+dt*5.2)
  const run=keys.has('ShiftLeft')||keys.has('ShiftRight')||keys.has('KeyX')||pad?.run
  const pace=run?4.1:2.57
  // Store momentum in room coordinates so orbiting the view cannot rotate
  // it instantly. A cabinet or wall stops only motion into the surface.
  const s=sin(yaw),c=cos(yaw)
  accelerate(motion,dt,(s*f+c*side)*pace,(-c*f+s*side)*pace,26,f||side?17:23)
  const x=rx+motion.moveX,z=rz+motion.moveZ
  if(legal(x,rz))rx=x
  else motion.vx=0
  if(legal(rx,z))rz=z
  else motion.vz=0
  speed=s*motion.vx-c*motion.vz;slide=c*motion.vx+s*motion.vz
  socialize(dt)
  // Walk out only when facing the street door. Backing up stays indoors.
  return f>.1&&cos(yaw)<-.62&&abs(rx)<.74&&rz>4.39&&time>.38
 }
 // Sweep the camera arm through the same wall and furnishing bounds as
 // the player. Collapse immediately at a wall and ease back into open space.
 function roomView(aspect){
   const mode=g.character.pov&3,wide=mode===2,shoulder=mode===1
   if(previousView!==mode){previousView=mode;arm=4}
   cam.aspect=aspect
   cam.fov=(mode===3?69:wide?81:shoulder?64:68)+(aspect<1?14:0)
   cam.updateProjectionMatrix()
   if(mode===3){
     cam.position.set(rx,1.55+.007*sin(time*2),rz+.41*entry*entry)
     cam.rotation.set(tilt,-yaw,0,'YXZ')
     contact.visible=player.mesh.visible=false
     return
   }
   const sx=sin(yaw),cz=cos(yaw),distance=wide?3.32:shoulder?1.47:2.33
   const lateral=shoulder?.49:0,dx=-sx*distance+cz*lateral,dz=cz*distance+sx*lateral
   const length=hypot(dx,dz),steps=Math.ceil(length/.11)
   for(let i=1;i<=steps;i++){
     if(!legal(rx+dx*i/steps,rz+dz*i/steps)){
       arm=min(arm,length*(i-1)/steps);break
     }
   }
   const k=min(1,arm/length),tight=max(0,1-arm/1.52)
   const eye=limit((wide?2.61:shoulder?1.62:1.78)-tilt*distance*.67+tight*.85+entry*.16,.58,3.06)
   cam.position.set(rx+dx*k,eye,rz+dz*k)
   const reach=(shoulder?2.65:1.07)+tight*.41
   cam.lookAt(rx+sx*reach+cz*lateral*.5,(shoulder?1.43:wide?1.18:1.36)+tilt*reach,rz-cz*reach+sx*lateral*.5)
   if(arm<.3){contact.visible=player.mesh.visible=false;return}
   const d=g.drivers[g.driver]
   player.lifestyle(g.career?.vitals?.[g.driver])
   player.style(d.haircut??g.driver,d.style||0,g.driver)
   player.show(rx,0,rz,yaw,d.build,d.hat,fabric[d.outfit],d.skin??(g.driver?0x986147:0xc98b66),d.hair??(g.driver?0x311c1e:0x18121a),.45)
   guest.x=rx;guest.z=rz;guest.speed=abs(slide)>.015?hypot(slide,speed):speed;guest.angle=yaw;guest.slim=d.build
   poseWalker(player,guest,46,time)
   contact.position.set(rx,.039,rz);contact.visible=true
 }
 function draw(renderer,w,h,q){
  roomView(w/h)
  let visible=cast.draw(cam,q,time,rx,rz)
  const peers=g.indoorSync?.peers
  if(peers?.length)convoy??=roomPeers(scene)
  if(convoy)visible+=convoy.draw(peers,cam,q,time,rx,rz)
  refreshWindows()
  if(door.type==='club'&&!g.stable&&!reduced?.matches){
    lamp.color.setRGB(.79+.18*sin(time*.7),.081,.65-.32*sin(time*.7))
    second.color.setRGB(.28,.53+.08*cos(time*.91),.91)
    lamp.position.x=.82+1.44*sin(time*.65);second.position.x=2.2+1.18*sin(time*.48)
  }else if(door.type==='club'){
    lamp.position.x=.82;second.position.x=2.2
    lamp.color.set(0xff56ab);second.color.set(0x8ac7ff)
  }
  theme.update(time);renderer.render(scene,cam);fresh=false
  q.instances=box.mesh.count+round.mesh.count+bulb.mesh.count+lit.mesh.count+visible+(player.mesh.visible?1:0)
 }
 function serviceNear(){
   if(rz>4.55)return hypot(rx-2.72,rz-10.08)<2.05?[7,3,8,9,6][kind]:0
   if(!kind&&rx>1.22&&rz<-.46)return 1
   if(hypot(rx-serviceX,rz-serviceZ)<2.25)return kind===0?2:kind+2
   if(!kind&&rx>3&&rz>0)return 3
   // Offer the same labelled services at their corresponding displays.
   if(!kind&&rx< -1.58&&abs(rz-.52)<1.26)return 7
   if(kind===1&&rx< -2.35&&min(abs(rz+2.61),abs(rz-.09),abs(rz-2.79))<1.19)return 3
   if(kind===2&&abs(rx)>2.37&&abs(rz-.09)<1.39)return 4
   if(kind===3&&abs(rx)>2.26&&abs(rz)<2.96)return 9
   if(kind===4&&!special(door)&&abs(rx)>2.52&&abs(rz)<3.3)return 6
   return 0
 }
 function use(){
   if(wait>0)return ''
   const what=serviceNear()
   if(!what)return ''
   wait=1.35
   if(what===7){g.radioNext=true;return 'Next radio station'}
   if(what===8){const d=g.drivers[g.driver];d.hat=!d.hat;commit();return d.hat?'Cap on · Saved':'Cap off · Saved'}
   if(what===9)return 'Damage '+Math.round(g.damage*100)+'%   /   Tire wear '+Math.round(g.wear*100)+'%'
   if(what===1){g.clock=g.day>.45?'Night':'Day';g.career.settings.clock=g.clock;commit();return g.shared?.self>0?'Rested · Solo atmosphere saved':'Rested · '+g.clock+' outside'}
   if(what===2||what===4){const d=g.drivers[g.driver];d.style=((d.style||0)+1)%3;commit();return 'Wearing '+['Velocity','Riviera','Cargo'][d.style]+' · Saved'}
   if(what===5){const msg=service(g,false);commit();quoted=shopBoard(picture,kind,special(door),g);return msg}
   if(what===3||what===6){
      const price=!kind?0:what===3?8:14
      if(price&&!spend(g,price))return 'Earn cash from a job or race first'
      g.boost=1;commit();return 'Boost refilled · $'+balance().toLocaleString('en-US')+' left'
   }
   return ''
 }
 // Bake the furniture kit into a top-down room tile on entry only.
 const tile=document.createElement('canvas'),col=new T.Color()
 let cached=null
 function bake(){
   tile.width=824;tile.height=1100
   const c=tile.getContext('2d')
   c.translate(412,335);c.scale(66,66)
   c.fillStyle='#422b25';c.fillRect(-6,-5,12,10)
   for(let layer=0;layer<7;layer++)for(const group of [box,round,bulb,lit]){
     const mesh=group.mesh,arr=mesh.instanceMatrix.array
     for(let i=0;i<mesh.count;i++){
       const k=i*16,x=arr[k+12],y=arr[k+13],z=arr[k+14]
       if(y>2.26||y<-.06||Math.max(0,Math.floor(y*3))!==layer)continue
       mesh.getColorAt(i,col)
       const w=hypot(arr[k],arr[k+2]),d=hypot(arr[k+8],arr[k+10])
       c.save();c.translate(x,z);c.rotate(Math.atan2(arr[k+2],arr[k]))
       if(y>.12&&w>.13&&d>.13){c.shadowColor='#190f22aa';c.shadowBlur=9;c.shadowOffsetY=6}
       c.fillStyle='#'+col.getHexString()
       if(group===box||group===lit)c.fillRect(-w/2,-d/2,w,d)
       else{c.beginPath();c.ellipse(0,0,w/2,d/2,0,0,7);c.fill()}
       c.restore()
     }
   }
   c.fillStyle='#101521';c.fillRect(-2.28,-5.06,4.56,.63)
   c.fillStyle=hues[kind];c.textAlign='center';c.font='italic 800 .37px "Barlow Condensed"'
   c.fillText(door.name.toUpperCase(),0,-4.63,4.32)
   const tint=c.createRadialGradient(0,0,2.5,0,0,7.5)
   tint.addColorStop(0,'#ffb85216');tint.addColorStop(1,'#210c2d88');c.fillStyle=tint;c.fillRect(-6,-5,12,10)
   c.fillStyle='#101521';c.fillRect(.79,10.83,3.86,.53)
   c.fillStyle=hues[kind];c.fillText(wingName(door).toUpperCase(),2.72,11.21,3.68)
   cached=door
 }
 function person(c,x,z,a,suit){
   c.save();c.translate(x,z);c.rotate(a)
   c.fillStyle='#110e1b6b';c.beginPath();c.ellipse(.05,.12,.43,.34,0,0,7);c.fill()
   c.fillStyle=suit;c.beginPath();c.roundRect(-.37,-.19,.74,.41,.14);c.fill()
   c.fillStyle='#d4966e';c.beginPath();c.arc(0,-.06,.19,0,7);c.fill()
   c.fillStyle='#281e29';c.beginPath();c.arc(0,.02,.18,0,7);c.fill()
   c.restore()
 }
 function plan(c,w,h,q){
   if(cached!==door)bake()
   c.save();c.fillStyle='#10131c';c.fillRect(0,0,w,h)
   const mode=g.character.pov&3
   const s=min(w/12.45,h/12)*(mode===1?1.55:mode===2?.68:mode===3?1.88:1)
   c.translate(w/2,h*.49);c.scale(s,s)
   if(mode===1||mode===3){
     if(mode===3)c.rotate(-yaw)
     c.translate(-rx,-rz)
   }else c.translate(0,mode===2?-3.25:-limit((rz-2)*1.25,0,6.5))
   c.drawImage(tile,-412/66,-335/66,824/66,1100/66)
   if(opening){c.fillStyle='#ffc271';c.fillRect(-.82,4.75,1.64*opening,.16)}
   for(const p of life.crew)if(p.inside){
     p.rendered=true
     person(c,p.x,p.z,p.angle,p.role==='clerk'?'#23c2c9':'#'+p.jacket.toString(16).padStart(6,'0'))
   }
   if(g.indoorSync)for(const p of g.indoorSync.peers)peerPlan(c,p,person,mode===3?yaw:0)
   c.strokeStyle=hues[kind];c.lineWidth=.06;c.beginPath();c.arc(serviceX,serviceZ,.44+.06*sin(time*5),0,7);c.stroke()
   c.beginPath();c.arc(2.72,9.94,.44+.06*sin(time*5),0,7);c.stroke()
   person(c,rx,rz,yaw,'#fa5024')
   c.translate(rx,rz);c.rotate(yaw);c.fillStyle='white';c.beginPath();c.moveTo(0,-.7);c.lineTo(.17,-.39);c.lineTo(-.17,-.39);c.fill();c.restore()
 }
 function look(dx,dy){yaw+=dx*.005;tilt=limit(tilt-dy*.004,-1.07,1.05)}
 function leave(){g.room=null;g.indoorSync?.clear();convoy?.hide();cast.hide();player.mesh.visible=contact.visible=false;g.duck=1;g.a=-PI/2;if(g.character){g.character.yaw=g.a;g.character.viewYaw=undefined}}
 function sharedStep(dt){time+=dt;wait=max(0,wait-dt);speed=slide=0;socialize(dt)}
 function dispose(){theme.dispose();finishes.dispose();picture.material.map===board?print.dispose():board.dispose();scene.traverse(o=>{if(o.isInstancedMesh)o.dispose();o.geometry?.dispose();o.material?.map?.dispose();o.material?.dispose()});scene.clear()}
 return {enter,step,sharedStep,draw,plan,people:life.crew,nearestPerson,greet,canStand:legal,serviceNear,use,look,leave,dispose,get inWing(){return rz>5},get byDoor(){return abs(rx)<.82&&rz>3.26&&cos(yaw)<-.62}}
}

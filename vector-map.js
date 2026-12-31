import {districts,districtX,districtZ,district} from './districts.js'
import {cityLayer,projectRoute} from './city-chart.js'
import {locate,unmap,bearing} from './geography.js'
import {hues} from './addresses.js'
import {streetBlock} from './city-places.js'
import {nearbyBays} from './vehicle-service.js'
import {overlooks} from './destinations.js'
import {riverLayer,riverRoute} from './river-chart.js'
import {riverStops} from './river-plan.js'
import {fastest} from './navigation.js'
import {floorOf,layout,roomPath,floorOptions} from './plans.js'
const {abs,hypot,min,max,floor,ceil,sin,cos}=Math
const mint='#6af5d1',white='#fbfcff',gold='#ffc377',ink='#07131e'
const ramps=[1410,1674,1938].map((x,i)=>({x:x+10,z:-4352.4,name:'Jump '+(i+1),r:district(x,-4352),kind:6}))
const sites=[...overlooks,...riverStops,...ramps]
function line(c,points,stroke,width){
 c.beginPath()
 for(const p of points)c.lineTo(p.x,p.z)
 c.strokeStyle=stroke;c.lineWidth=width;c.lineJoin='round';c.lineCap='round';c.stroke()
}
function dot(c,x,z,r,color){
 c.fillStyle=color;c.beginPath();c.arc(x,z,r,0,Math.PI*2);c.fill()
}
function text(c,x,z,title,size,color=white){
 c.save();c.translate(x,z);c.scale(size/12,size/12)
 c.font='bold 12px Barlow, sans-serif';c.textAlign='center';c.textBaseline='middle'
 c.lineWidth=3;c.strokeStyle=ink;c.strokeText(title,0,0);c.fillStyle=color;c.fillText(title,0,0)
 c.restore()
}
function arrow(c,x,z,a,r){
 c.save();c.translate(x,z);c.rotate(a);c.scale(r,r)
 c.beginPath();c.moveTo(0,-1);c.lineTo(.76,.88);c.lineTo(0,.5);c.lineTo(-.76,.88);c.closePath()
 c.strokeStyle=ink;c.lineWidth=.26;c.stroke();c.fillStyle=white;c.fill();c.restore()
}
function keyPanel(c,w,h,show,k){
 if(!show)return
 const list=k>.26?[['Homes',hues[0]],['Food',hues[1]],['Style',hues[2]],['Service',hues[3]],['Market',hues[4]],['Sights',gold]]:[['Scenic stops',gold],['Water','#1e8faf'],['Gardens','#51a175'],['Ridges','#9aaf8b'],['Shore','#c3ad73']]
 if(w>720&&h>360&&k>.056){
   c.fillStyle='#081827e8';c.fillRect(15,15,137,46+list.length*23)
   c.textAlign='left';c.textBaseline='middle';c.font='700 13px Barlow,sans-serif';c.fillStyle=mint;c.fillText('VESPER BAY',29,37)
   for(let i=0;i<list.length;i++){
     dot(c,33,64+i*23,4,list[i][1]);c.fillStyle='#e0eafa';c.fillText(list[i][0],47,64+i*23)
   }
 }
 text(c,w-29,22,'N',13);arrow(c,w-29,45,0,9)
}
export function trafficLayer(c,g,k,r){
 const px=1/k,pos={}
 c.save()
 if(!g.minimalRadar){
   nearbyBays(g.x,g.z,r,p=>{locate(p.x,p.z,pos);c.fillStyle='#f69d47';c.fillRect(pos.x-3*px,pos.z-3*px,6*px,6*px)})
   for(const p of sites)if(abs(p.x-g.x)<r&&abs(p.z-g.z)<r){
     locate(p.x,p.z,pos);dot(c,pos.x,pos.z,4*px,ink);dot(c,pos.x,pos.z,3*px,gold)
   }
 }
 for(let i=0;i<g.count;i++){
   const a=g.traffic[i]
   if(!a.alive||hypot(g.x-a.x,g.z-a.z)>r)continue
   locate(a.x,a.z,pos);dot(c,pos.x,pos.z,1.85*px,a.hazards?'#ff7744':'#d1ddea')
 }
 c.restore()
}
export function drawPlan(c,g,floorCode,w,h,live,mini=false,place=g.building){
 c.save()
 const k=min(w/15,h/19),a=live?g.indoorStage:null
 c.translate(w/2,h/2);c.scale(k,k);c.translate(0,-3.25)
 if(floorCode==='R'){
   c.fillStyle='#30515b';c.strokeStyle='#abcad3';c.lineWidth=.17
   c.fillRect(-6,-4,12,14);c.strokeRect(-6,-4,12,14)
   c.fillStyle='#142e3a';c.fillRect(-3,-1,6,8)
   text(c,0,8.8,'ROOF EXIT',mini?.98:.57,mint)
   if(live)arrow(c,0,8,g.a,mini?.84:.39)
 }else{
   c.fillStyle=floorCode==='B1'?'#343948':'#284756';c.beginPath()
   for(const p of layout.outline)c.lineTo(...p)
   c.closePath();c.fill();c.lineWidth=.145;c.strokeStyle='#c0d9de';c.stroke()
   for(const [x,z,u,v] of layout.walls)line(c,[{x,z},{x:u,z:v}],'#c0d9de',.17)
   if(a){
     const b=a.blockers
     c.fillStyle='#132634'
     for(let i=0;i<a.solids*4;i+=4)c.fillRect(b[i]-b[i+2]+.22,b[i+1]-b[i+3]+.22,2*b[i+2]-.44,2*b[i+3]-.44)
     for(const p of a.crew)if(p.inside)dot(c,p.x,p.z,mini?.21:.11,gold)
     for(const p of g.indoorSync?.peers||[])dot(c,p.x,p.z,.22,'#c59aff')
     line(c,roomPath(g),mint,mini?.28:.145)
   }
   const desk=a?.desk||layout.desk
   dot(c,desk.x,desk.z,mini?.32:.21,gold);dot(c,layout.wing.x,layout.wing.z,.24,mint)
   text(c,0,-3.31,'COUNTER',mini?.93:.55,gold)
   text(c,1.32,7.53,'REAR ROOM',mini?.91:.54)
   if(!mini)text(c,-2.87,.92,layout.floors[floorCode].toUpperCase(),.45)
   c.fillStyle=mint;c.fillRect(-.78,4.82,1.56,.28)
   if(!mini)text(c,.46,4.35,'EXIT',.4,mint)
   if((live&&g.room?g.levels:floorOptions(g,place))?.length>1){
     const {lift,stairs}=layout
     c.strokeStyle=mint;c.lineWidth=.07;c.strokeRect(lift.x-.55,4.1,1.1,.76)
     for(let i=0;i<4;i++)c.fillRect(stairs.x-.55,4.12+i*.17,1.1,.09)
     if(!mini){text(c,lift.x,3.73,'LIFT',.36);text(c,stairs.x,3.73,'STAIRS',.36)}
   }
   if(a)arrow(c,a.x,a.z,a.angle,mini?.74:.37)
 }
 c.restore()
}
export function indoorRadar(c,g,W,H,touch){
 if(!g.room||g.garage||g.wheelTrip||g.hideRadar)return
 const size=min(touch?119:188,W*.28,H*.31),t=min(1,(performance.now()-(g.planAt||0))/270)
 const level=floorOf(g),stage=g.indoorStage
 const a=g.insideGoal?.building.id===g.building?.id?g.insideGoal:null
 const shift=stage.z>5?'Rear room':'Lobby'
 const hint=!a?shift:a.floor!==level?(g.levels.indexOf(a.floor)>g.levels.indexOf(level)?'↑ ':'↓ ')+a.floor+' via lift':({desk:'Counter',wing:'Rear room',exit:'Exit',lift:'Lift',stairs:'Stairs'})[a.where]||shift
 c.save();c.globalAlpha*=t;c.translate(16,touch?66:H-size-43);c.scale(.87+.13*t,.87+.13*t)
 c.fillStyle='#06131ee8';c.fillRect(0,0,size,size+22)
 drawPlan(c,g,level,size,size,true,true)
 text(c,size/2,size+7,level+'  ·  '+hint,11,mint)
 c.restore()
}
export function vectorMap(g,canvas,caption,update){
 const c=canvas.getContext('2d')
 const start=locate(g.x,g.z)
 let x=start.x,z=start.z,k=.56,w,h,drag=null,show=true,focus=g.room?g.building:null,code=g.room?g.floorCode:'',pick=focus||g.pin,route
 const markers=[],occupied=new Set(),candidates=[]
 function px(p){
   const m=locate(p.x,p.z)
   return {x:(m.x-x)*k+w/2,y:(m.z-z)*k+h/2}
 }
 function routeTo(p){
   return projectRoute(riverRoute(g,p)||fastest({x:g.x,z:g.z,y:g.walking?g.character.floorY:g.vehicleY},p))
 }
 const goal=()=>pick
 function choose(u,v){
   let closest=null,dist=17/k
   for(const p of markers){
     const m=locate(p.x,p.z)
     const length=hypot(u-m.x,v-m.z)
     if(length<dist){closest=p;dist=length}
   }
   const p=unmap(u,v)
   select(closest||{...p,custom:true,name:'Waypoint',kind:6,r:district(p.x,p.z)})
 }
 function draw(){
   const b=canvas.getBoundingClientRect()
   if(b.width<20)return
   const d=min(devicePixelRatio||1,1.8)
   w=b.width;h=b.height;canvas.width=round(w*d);canvas.height=round(h*d)
   c.setTransform(d,0,0,d,0,0);c.fillStyle='#0a202e';c.fillRect(0,0,w,h)
   if(focus){
     drawPlan(c,g,code,w,h,(g.room&&g.building?.id===focus.id&&code===floorOf(g))||(code==='R'&&g.lastRoof?.door.id===focus.id&&floorOf(g)==='R'),false,focus)
     caption.textContent=code+'   /   '+layout.floors[code]+'   ·   '+focus.name;return
   }
   markers.length=0
   const r=max(w,h)/k*.56,lo=max(-50,floor((x-w*.54/k-176)/132)),hi=min(50,ceil((x+w*.54/k+176)/132))
   const top=max(-50,floor((z-h*.54/k-176)/132)),end=min(50,ceil((z+h*.54/k+176)/132))
   c.save();c.translate(w/2,h/2);c.scale(k,k);c.translate(-x,-z)
   cityLayer(c,x,z,r,k,k>.17?2:1)
   riverLayer(c,x,z,r,k,k>.17?2:1)
   if(show){
     candidates.length=0;occupied.clear()
     for(const p of sites)if(hypot(x-p.x,z-p.z)<r*1.48+244)candidates.push(p)
     if(k>.26){
       for(let i=lo;i<hi;i++)for(let j=top;j<end;j++)candidates.push(...streetBlock(i,j))
       for(let i=max(50,floor((x-r)/132));i<=min(75,ceil((x+r)/132));i++)for(let j=top;j<end;j++)candidates.push(...streetBlock(i,j))
     }
     // Keep original venues and stops visible. In dense streets show more
     // individual doors with each zoom step and pick only displayed markers.
     const spacing=k<.75?28:13
     for(let pass=0;pass<2;pass++)for(const a of candidates){
       const primary=!!(a.kind===6||a.original||a.waterfront)
       if(primary!==(pass===0))continue
       const m=locate(a.x,a.z)
       if(abs(m.x-x)>w*.5/k+10||abs(m.z-z)>h*.5/k+10)continue
       const cell=floor(m.x*k/spacing)+65536*floor(m.z*k/spacing)
       if(!primary&&k<1.32&&occupied.has(cell))continue
       occupied.add(cell);markers.push(a)
       const radius=a.kind===6?5:primary?4.3:3.3
       dot(c,m.x,m.z,radius/k,ink)
       dot(c,m.x,m.z,(radius-1.2)/k,hues[a.kind]||gold)
     }
     if(k>.105)trafficLayer(c,g,k,260)
   }
   if(route){
     line(c,route.points,'#042735',6.5/k)
     line(c,route.points,mint,3.5/k)
   }
   if(pick){const m=locate(pick.x,pick.z);dot(c,m.x,m.z,9/k,ink);dot(c,m.x,m.z,6.4/k,mint)}
   const here=locate(g.x,g.z)
   arrow(c,here.x,here.z,bearing(g.x,g.z,g.a),11.6/k)
   c.restore()
   if(k<.23)for(let i=0;i<25;i++){
     const a=px({x:districtX(i),z:districtZ(i)})
     text(c,a.x,a.y,districts[i].toUpperCase(),min(13,max(8.5,295*k)))
   }
   if(show)for(const p of sites){
     const a=px(p)
     if(k>.085&&a.x>=0&&a.y>=0&&a.x<w&&a.y<h)text(c,a.x,a.y-14,p.name,12,gold)
   }
   if(pick){
     const a=px(pick);text(c,a.x,a.y-19,pick.name,13,mint)
   }
   keyPanel(c,w,h,show,k)
   if(g.padMap){
     line(c,[{x:w/2-7,z:h/2},{x:w/2+7,z:h/2}],mint,2)
     line(c,[{x:w/2,z:h/2-7},{x:w/2,z:h/2+7}],mint,2)
   }
   const metres=k>1?50:k>.36?100:k>.09?500:2000
   line(c,[{x:18,z:h-18},{x:18+k*metres,z:h-18}],white,2)
   text(c,18+k*metres/2,h-33,metres+' m',12)
   caption.textContent=pick?(pick.name+(route?'   ·   '+(route.length/1000).toFixed(2)+' km':'')):'Select a street or a building'
 }
 const round=Math.round
 function select(p){
   focus=null;pick=p
   route=p?routeTo(p):null
   draw();update()
 }
 function zoom(f,a=w/2,b=h/2){
   const old=k;k=max(min(w/17700,h/14800),min(7,k*f))
   x+=(a-w/2)*(1/old-1/k);z+=(b-h/2)*(1/old-1/k)
   draw()
 }
 canvas.onwheel=e=>{e.preventDefault();if(!focus)zoom(Math.exp(-e.deltaY*.0016),e.offsetX,e.offsetY)}
 canvas.onpointerdown=e=>{drag={x,z,u:e.offsetX,v:e.offsetY};canvas.setPointerCapture(e.pointerId)}
 canvas.onpointermove=e=>{
   if(!drag||focus)return
   x=drag.x+(drag.u-e.offsetX)/k;z=drag.z+(drag.v-e.offsetY)/k;draw()
 }
 canvas.onpointerup=e=>{
   if(!drag||focus){drag=null;return}
   const d=hypot(e.offsetX-drag.u,e.offsetY-drag.v);drag=null
   if(d>5)return
   choose(x+(e.offsetX-w/2)/k,z+(e.offsetY-h/2)/k)
 }
 canvas.onpointercancel=()=>{drag=null}
 const observer=new ResizeObserver(draw);observer.observe(canvas)
 if(!focus&&pick)route=routeTo(pick)
 draw()
 return {goal,draw,zoom,select,point(){choose(x,z)},dispose(){observer.disconnect()},get plan(){return focus},get code(){return code},
   center(){focus=null;const p=locate(g.x,g.z);x=p.x;z=p.z;k=.9;draw();update()},
   world(){focus=null;x=1660;z=0;k=min(w/17400,h/14300);draw();update()},
   pan(dx,dz){x+=dx*95/k;z+=dz*95/k;draw()},
   markers(){show=!show;draw();return show},
   inspect(level){focus=level?pick:null;code=level||'';draw();update()},
   levels(){return floorOptions(g,pick)}}
}

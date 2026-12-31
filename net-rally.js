// A rally is an opt-in navigation aid. Only a local button press can move
// the guest, and only inside a free-roam room. Hosts cannot move anyone.
import {district,districts,LIMIT,ROAD} from './districts.js'
import {relocate} from './sandbox.js'
const {sin,cos,abs,min,max,round,hypot,PI}=Math
// Stagger starts on the shoulders. Never put a joining player in the
// opposing traffic stream while snapshots are still catching up.
export function cruiseStart(seat){
 const right=(Math.floor(seat/15)&1)===0
 const row=(seat+10)%15
 return {x:right?7.55:-7.55,z:22+6.5*row-(seat>=30?ROAD:0),a:right?0:PI}
}
export function createRally(){
 return {active:false,pinned:false,indoors:false,host:false,guide:true,x:0,z:0,a:0,where:'',target:'',pending:0,seen:0}
}
export function targetRally(r,target,host,now){
 r.host=host
 if(!target){
   r.active=false;r.pinned=false;r.indoors=false;r.seen=0;return
 }
 const x=target[0]*.01,z=target[1]*.01
 r.x=x;r.z=z;r.a=target[2]*.001;r.pinned=target[3]===3;r.indoors=target[3]===2
 r.active=r.pinned||!host;r.seen=now
 r.target=r.pinned?'Rendezvous':r.indoors?'Host indoors':target[3]===1?'Host on foot':'Host'
 r.where=districts[district(x,z)]
}
export function travelToRally(g,r,seat,now){
 if(!r.active||now-r.seen>3500||g.room||g.mode!=='Cruise'||g.coop?.active||g.place>0||g.activity?.active)return false
 if(max(abs(r.x),abs(r.z))>LIMIT+12){
   const angle=seat*2.39996323,d=5+1.62*Math.sqrt(seat+1)
   const x=r.x+d*sin(angle),z=r.z+d*cos(angle)
   if(max(abs(x),abs(z))>LIMIT+10)return relocate(g,x,z,r.a,true,true)
   return relocate(g,r.x,r.z,r.a,true,true)
 }
 // Stagger arrivals along an open road, even if the target is a shop
 // door or in the middle of a garden. Reserve four car-width lanes.
 const cx=round(r.x/ROAD)*ROAD,cz=round(r.z/ROAD)*ROAD
 const dx=abs(r.x-cx),dz=abs(r.z-cz)
 const vertical=dx<dz||dx===dz&&abs(cos(r.a))>.707
 const lane=(seat%4-1.5)*3.88
 const centre=vertical?cx:cz,along=vertical?r.z:r.x
 const dir=vertical?(cos(r.a)>0?1:-1):(sin(r.a)<0?1:-1)
 const boundary=abs(centre)===LIMIT
 const behind=dir*(boundary?8+(seat>>1)*5.25:9.6+(seat>>2)*6.12)
 const street=boundary?centre-Math.sign(centre)*(seat%2?3.44:7.48):centre+lane
 // Keep all rows on one side of a corner. Flipping only the last row
 // would repeatedly spawn cars at the same clamped edge coordinate.
 const u=abs(along+dir*165)>LIMIT-4?along-behind:along+behind
 const heading=vertical?(dir>0?0:PI):-PI*.5*dir
 if(!relocate(g,vertical?street:u,vertical?u:street,heading,true))return false
 g.alert='CONVOY   /   '+r.where.toUpperCase()
 g.alertTime=2
 return true
}
export function rallyMap(c,r,scale){
 if(!r.active||!r.guide)return
 const n=1/scale
 c.beginPath();c.arc(r.x,r.z,6*n,0,2*PI)
 c.strokeStyle='#ffbb54';c.lineWidth=2*n;c.stroke()
 c.fillStyle='#ffbb54';c.fillRect(r.x-2*n,r.z-2*n,4*n,4*n)
}
export function rallyHUD(c,r,g,W,y){
 if(!r.active||!r.guide)return
 const dx=r.x-g.x,dz=r.z-g.z,d=hypot(dx,dz)
 const distance=d<18?'HERE':d<1000?round(d)+' M':(d*.001).toFixed(1)+' KM'
 const w=min(W-20,308),x=(W-w)*.5
 c.fillStyle='#071020ea';c.fillRect(x,y,w,29)
 c.fillStyle='#ffbc65';c.font='700 12px "Barlow Condensed",sans-serif'
 c.textAlign='left';c.fillText(r.target.toUpperCase()+'   /   '+r.where.toUpperCase(),x+33,y+19,w-104)
 c.textAlign='right';c.fillStyle='#fff';c.fillText(distance,x+w-9,y+19)
 c.save();c.translate(x+17,y+14)
 c.fillStyle='#ffbc65';c.beginPath()
 if(d<18)c.arc(0,0,5,0,2*PI)
 else{
   c.rotate(Math.atan2(dx,-dz)-g.a)
   c.moveTo(0,-9);c.lineTo(6,7);c.lineTo(0,3);c.lineTo(-6,7);c.closePath()
 }
 c.fill();c.restore()
}

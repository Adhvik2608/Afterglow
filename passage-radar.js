import {floorOf} from './plans.js'
import {nearbyBays} from './vehicle-service.js'
import {routeHeight} from './infrastructure.js'

const {abs,min,max,exp}=Math
const amber='#ffb35b',mint='#71ffe0',ink='#0c2035',sides=[-1,1]
const X=1716,Z=-4092
function blend(t){
 t=min(1,max(0,t))
 return t*t*(3-2*t)
}
function stripe(c,x,z,u,v,color,w){
 c.strokeStyle=color;c.lineWidth=w;c.beginPath();c.moveTo(x,z);c.lineTo(u,v);c.stroke()
}
// Each gate is bidirectional. Draw the two traffic directions, keeping the
// incoming chevron on the driver's right, even in heading-up mode.
function gate(c,x,z,a,half,px){
 c.save();c.translate(x,z);c.rotate(a)
 stripe(c,-half,0,half,0,ink,3*px)
 stripe(c,-half,0,half,0,amber,1.4*px)
 const d=min(half*.38,3*px)
 for(const s of sides){
   const u=s*half*.5,v=-s*d*1.45
   c.beginPath();c.moveTo(u-d,v+s*d);c.lineTo(u,v);c.lineTo(u+d,v+s*d)
   c.lineWidth=2.8*px;c.strokeStyle=ink;c.stroke()
   c.lineWidth=1.55*px;c.strokeStyle=mint;c.stroke()
 }
 c.restore()
}
function beacon(c,px){
 // The open crossing is 24 m wide. Don't connect the wall lines across it.
 c.fillStyle='#27435b';c.fillRect(-8.8,-48,17.6,96)
 c.fillRect(-36,-9,72,18)
 for(const s of sides){
   for(const f of sides)stripe(c,8.8*f,12*s,8.8*f,48*s,mint,1.55*px)
   stripe(c,0,12*s,0,48*s,amber,.95*px)
   gate(c,0,48*s,0,8.8,px)
 }
}
function expressway(c,px){
 c.fillStyle='#215364';c.fillRect(-365,-8.9,730,17.8)
 for(const s of sides){
   const x=132*s
   c.fillRect(x-6,s<0?-114:8.9,12,105.1)
   stripe(c,-365,8.9*s,x-6,8.9*s,mint,1.3*px)
   stripe(c,x+6,8.9*s,365,8.9*s,mint,1.3*px)
   for(const f of sides)stripe(c,x+6*f,8.9*s,x+6*f,114*s,mint,1.3*px)
   stripe(c,x,8.9*s,x,114*s,amber,.9*px)
   gate(c,x,114*s,0,6,px)
   gate(c,s*365,0,Math.PI*.5,8.9,px)
 }
 stripe(c,-365,0,365,0,amber,px)
}
function pitlane(c,px){
 c.fillStyle='#143d43';c.fillRect(-1.82,-4.2,3.64,8.4)
 for(const s of sides){
   stripe(c,s*1.82,-4.2,s*1.82,4.2,amber,1.5*px)
   stripe(c,-1.8,s*3.95,1.8,s*3.95,mint,1.65*px)
   // Match both inward guide marks on the pad, with enlarged approach arrows.
   for(const f of sides)stripe(c,f*2.6,s*8.3,0,s*6,mint,1.7*px)
 }
}
export function passageRadar(){
 let last=0,alpha=0,range=253,paint=null,x=X,z=Z,closest=null
 function found(bay){closest=bay}
 function update(g,normal,now=performance.now()){
   const ease=last?1-exp(-max(0,now-last)*.009):1
   last=now
   const u=g.x-X,v=g.z-Z,y=(g.walking?g.character.floorY:g.vehicleY)??0
   let next=null,weight=0,target=normal
   if(abs(u)<425&&abs(v)<164){
     if(floorOf(g)==='Tunnel'||y<4&&abs(u)<12&&abs(v)<112){
       next=beacon;weight=blend((112-abs(v))/53)*blend((12-abs(u))/1.6);target=65
     }else{
       const onDeck=abs(v)<=8.9||abs(u-Math.sign(v)*132)<=6?routeHeight(g.x,g.z,y):null
       const end=abs(v)<10&&abs(u)>=365?abs(u)-365:Infinity
       const ramp=abs(u-Math.sign(v)*132)<8&&abs(v)>=114?abs(v)-114:Infinity
       if(onDeck!==null&&abs(y-onDeck)<1.6||min(end,ramp)<48&&abs(y)<1.6){
         next=expressway;weight=onDeck!==null?1:blend(1-min(end,ramp)/48);target=132
       }
     }
   }
   if(!next&&!g.walking&&!g.airborne){
     closest=null
     nearbyBays(g.x,g.z,49,found)
     if(closest){
       const dx=abs(g.x-closest.x),dz=abs(g.z-closest.z)
       if(dx<9&&dz<48){
         next=pitlane
         // Through traffic sees the pad without a sudden close zoom.
         weight=blend((9-dx)/5)*blend((48-dz)/30)
         target=17+min(87,max(0,dz-6)*1.75+max(0,g.v-3)*3.2+max(0,dx-2)*7)
       }
     }
   }
   if(next){
     if(paint!==next)alpha=0
     paint=next;x=next===pitlane?closest.x:X;z=next===pitlane?closest.z:Z
   }
   alpha+=(weight-alpha)*ease
   range+=((normal+(min(normal,target)-normal)*weight)-range)*ease
   return range
 }
 return {
   update,
   get label(){return alpha<.3?'':paint===beacon?'Beacon Tunnel':paint===expressway?'Eastwind · Deck':'Pitlane'},
   draw(c,scale){
     if(alpha<.015||!paint)return
     c.save();c.globalAlpha*=alpha;c.translate(x,z);c.lineCap='butt'
     paint(c,1/scale)
     c.restore()
   }
 }
}

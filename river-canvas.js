// All distances and dimensions below are world metres, including the
// offset of each stop stripe through a skewed junction.
import {riverRoads,riverTowers,riverSignal,riverStops,riverJunctions,riverSample,bankX,nearRiverRoad,riverLand} from './river-plan.js'
import {rect,ring,line,neon,ink,ice} from './city-canvas-art.js'
const {sin,cos,abs,hypot,floor,ceil,max,min}=Math
const names=['RESIDENCES','ROASTERY','ATELIER','MOTORS','MARKET']
const asphalt='#25334b',amber='#ffbf60',aqua='#52fcf0'
const probe={}
function ribbon(c,road,lo,hi,side=0){
 c.beginPath()
 const p=road.points
 for(let i=lo;i<=hi;i++){
   if(!side)c.lineTo(p[i].x,p[i].z)
   else{
     const u=p[max(0,i-1)],v=p[min(p.length-1,i+1)]
     const s=side/hypot(v.x-u.x,v.z-u.z)
     c.lineTo(p[i].x-(v.z-u.z)*s,p[i].z+(v.x-u.x)*s)
   }
 }
}
function stroke(c,w,col){
 c.strokeStyle=col;c.lineWidth=w;c.stroke()
}
function stretch(b,road,light){
 const c=b.c,p=road.points,along=road.along,axis=along?'z':'x'
 const s=b[axis],extent=(along?b.h:b.w)+28,n=p.length-1,spacing=(p[n][axis]-p[0][axis])/n
 const lo=max(0,floor((s-extent-p[0][axis])/spacing)),hi=min(n,ceil((s+extent-p[0][axis])/spacing))
 if(hi<=lo)return
 let seen=false
 for(let i=lo;i<=hi&&!seen;i++)seen=abs(p[i].x-b.x)<b.w+23&&abs(p[i].z-b.z)<b.h+23
 if(!seen)return
 const half=road.width*.5
 c.save();c.lineJoin='round'
 ribbon(c,road,lo,hi)
 stroke(c,road.width+5.2,'#070b22af')
 stroke(c,road.width+4.16,'#687484')
 stroke(c,road.width+.68,'#abbec9')
 stroke(c,road.width,asphalt)
 for(const side of [-1,1]){
   ribbon(c,road,lo,hi,side*.187)
   stroke(c,.155,amber)
   ribbon(c,road,lo,hi,side*(half-.51))
   stroke(c,.187,'#c5dceb')
   ribbon(c,road,lo,hi,side*half*.5)
   stroke(c,1.68,'#233048')
   c.setLineDash([2.91,4.58]);c.lineDashOffset=-p[lo].s
   stroke(c,.131,'#c4d2da');c.setLineDash([])
   for(let i=lo;i<=hi;i++){
     const pt=p[i],bridge=!along&&pt.x>=bankX(pt.z,-1)-28&&pt.x<=bankX(pt.z,1)+28
     if(!bridge&&i%3)continue
     const v=riverSample(road,pt.s,side*(half+1.84),probe)
     if(abs(v.x-b.x)>b.w+8||abs(v.z-b.z)>b.h+8)continue
     const x=v.x,z=v.z,tone=bridge?(road.id%3===2?0:2):6
     c.save();c.translate(x,z);c.rotate(v.a)
     if(bridge){
       line(c,0,-4.62,0,4.63,.42,ink)
       line(c,0,-4.62,0,4.63,.18,neon[tone])
       if(i%6===0){
         rect(c,-.79,-1.03,1.58,2.06,ink)
         rect(c,-.62,-.78,1.24,1.56,'#a6cde0')
         for(const k of [-1,1])line(c,.35*side,0,.35*side,k*8.9,.18,ice)
       }
     }else{
       rect(c,min(0,-side*2.74),-.14,2.82,.28,ink)
       rect(c,-.31-side*2.74,-.32,.62,.64,ice)
       light(b,-side*2.74,0,11,9,6,.5)
     }
     rect(c,-.24,-.24,.48,.48,neon[tone]);light(b,0,0,6,6,tone,.83)
     c.restore()
   }
 }
 c.restore()
}

// Corners are intersections of both roads' edge lines. Place each signal
// at the right edge of approaching traffic using the shared light clock.
function junction(b,j,light){
 const roads=riverRoads(),c=b.c
 const main=roads[j.road],cross=roads[j.cross],a=riverSample(main,j.s).a,d=riverSample(cross,j.t).a
 const sa=sin(a),ca=cos(a),sd=sin(d),cd=cos(d),div=sin(d-a)
 function vertex(u,v){c.lineTo(j.x+(u*sd-v*sa)/div,j.z+(v*ca-u*cd)/div)}
 const x=main.width*.5+2.27,z=cross.width*.5+2.27
 c.beginPath();vertex(-x,-z);vertex(x,-z);vertex(x,z);vertex(-x,z);c.closePath()
 c.fillStyle=asphalt;c.fill()
 for(const along of [false,true]){
   const angle=along?a:d,delta=along?a-d:d-a
   const half=(along?main:cross).width*.5,offset=(along?cross:main).width*.5
   const skew=cos(delta)/sin(delta),width=1/abs(sin(delta))
   const state=riverSignal(j,b.t,along),tone=state===2?3:state?2:5
   c.save();c.translate(j.x,j.z);c.rotate(angle)
   for(const k of [-1,1]){
     const edge=k*(offset+1.7)*width
     line(c,0,edge,k*half,edge+k*half*skew,.34,ice)
     for(let i=-half+1;i<half;i+=1.11){
       const y=edge+i*skew-k*.93*width
       line(c,i,y-.46*width,i,y+.46*width,.43,'#dbe3ea98')
     }
     const x=k*(half+.81),y=edge+x*skew+k*.58
     rect(c,x-.48,y-.71,.96,1.42,ink)
     rect(c,x-.305,y-.31,.61,.62,neon[tone]);light(b,x,y,7,7,tone,.84)
   }
   c.restore()
 }
}

export function riverCanvas(b,g,light,label){
 if(b.x+b.w<6611.5||b.x-b.w>20700||abs(b.z)>6550+b.h)return
 const c=b.c,radius=hypot(b.w,b.h)+34
 c.save()
 const hit=nearRiverRoad(g.x,g.z,probe),deck=hit.id>=4&&hit.id<=18&&g.x<9350&&hit.edge<3
 const below=deck&&hit.y-riverLand(g.x,g.z,0)>.9&&(g.walking?g.character.floorY:g.vehicleY)<hit.y-.87
 if(below)c.globalAlpha=.38
 for(const road of riverRoads())stretch(b,road,light)
 c.globalAlpha=1
 for(const j of riverJunctions())if(abs(j.x-b.x)<b.w+48&&abs(j.z-b.z)<b.h+48)junction(b,j,light)
 for(const p of riverTowers(b.x,b.z,radius)){
   if(abs(p.x-b.x)>b.w+30||abs(p.z-b.z)>b.h+30)continue
   b.instances++
   c.save();c.translate(p.x,p.z);c.rotate(-p.a)
   const tone=(p.seed>>>12)%6,u=p.w*.5,v=p.d*.5
   rect(c,-u+1,-v+1.4,p.w,p.d,'#07133088')
   rect(c,-u,-v,p.w,p.d,ink)
   c.drawImage(b.art.tower[tone],-u,-v,p.w,p.d)
   rect(c,-4.63,v-.1,9.26,2.58,ink)
   rect(c,-4.68,v+2.33,9.36,.17,neon[tone])
   light(b,0,v+1.1,11,7,tone,.65)
   for(const side of [-1,1])c.drawImage(b.art.palm,side*(u-2)-2.9,v+1.9,5.8,5.8)
   if(!b.clean)label(c,0,v-2.1,max(.85,10/b.s),names[p.kind],neon[tone],min(13,p.w-2))
   c.restore()
 }
 if(!b.clean)for(const p of riverStops){
   if(abs(p.x-b.x)>b.w+8||abs(p.z-b.z)>b.h+8)continue
   ring(c,p.x,p.z,2.28,.094,aqua)
   if(hypot(p.x-g.x,p.z-g.z)>8)label(c,p.x,p.z-3.8,max(.86,11/b.s),p.name.toUpperCase(),aqua,14)
 }
 c.restore()
}

import {districts,themes,districtX,districtZ} from './districts.js'
import {hues,legend,regionEntries} from './addresses.js'
import {arrow,riverChart,riverLayer,routeLine} from './river-chart.js'
import {riverStops} from './river-plan.js'
import {locate,unmap,bearing} from './geography.js'
import {cityLayer,projectRoute} from './city-chart.js'

const worldScale=1120/16550,frames=[]
const world={factor:worldScale,ox:20+6600*worldScale,oy:580}
function frame(r){
 if(r===undefined)return world
 if(frames[r])return frames[r]
 let lo=Infinity,hi=-Infinity,top=Infinity,bottom=-Infinity
 const x=districtX(r),z=districtZ(r)
 for(let side of [-1320,1320])for(let i=-1320;i<=1320;i+=33){
   for(const p of [locate(x+side,z+i),locate(x+i,z+side)]){
     lo=Math.min(lo,p.x);hi=Math.max(hi,p.x);top=Math.min(top,p.z);bottom=Math.max(bottom,p.z)
   }
 }
 const factor=1108/Math.max(hi-lo,bottom-top)
 return frames[r]={factor,ox:580-(lo+hi)*.5*factor,oy:580-(top+bottom)*.5*factor}
}
export function worldPoint(x,y,r){
 const {factor,ox,oy}=frame(r)
 return unmap((1160*x-ox)/factor,(1160*y-oy)/factor)
}
export function chart(canvas,g,r,mark,overview,route,touring,path){
 const w=canvas.width=1160,h=canvas.height=1160,c=canvas.getContext('2d')
 const driver=locate(g.x,g.z)
 driver.a=bearing(g.x,g.z,g.a)
 const gps=projectRoute(path)
 if(!overview&&mark?.river){riverChart(c,driver,mark,gps);return}
 const {factor,ox,oy}=frame(overview?undefined:r)
 function screen(x,z){
   const p=locate(x,z)
   return {x:ox+p.x*factor,y:oy+p.z*factor}
 }
 function line(x,y,a,b,weight,col){
   c.beginPath();c.moveTo(x,y);c.lineTo(a,b);c.lineWidth=weight;c.strokeStyle=col;c.stroke()
 }
 function dot(x,y,t,col){
   c.beginPath();c.arc(x,y,t,0,Math.PI*2);c.fillStyle=col;c.fill()
 }
 function tag(str,x,y,size,col,width){
   c.font='700 '+size+'px "Barlow Condensed",sans-serif';c.textAlign='center';c.textBaseline='middle';c.fillStyle=col;c.fillText(str,x,y,width)
 }
 c.fillStyle='#0a202e';c.fillRect(0,0,w,h)
 c.save();c.translate(ox,oy);c.scale(factor,factor)
 const cx=(580-ox)/factor,cz=(580-oy)/factor,range=584/factor
 cityLayer(c,cx,cz,range,factor,overview?1:2)
 riverLayer(c,cx,cz,range,factor,overview?1:2)
 if(touring){
   let prev
   const points=[]
   for(const p of route){
     const x=Math.round(p.x/132)*132
     if(prev){
       const turn=prev.z+(prev.z<=p.z?66:-66)
       points.push({x:Math.round(prev.x/132)*132,z:turn},{x,z:turn})
     }
     points.push({x,z:p.z});prev=p
   }
   c.beginPath()
   for(const p of projectRoute({points}).points)c.lineTo(p.x,p.z)
   c.strokeStyle='#ffb34c';c.lineWidth=4/factor;c.stroke()
 }
 routeLine(c,gps,factor,!overview)
 c.restore()
 if(overview){
   for(let i=0;i<25;i++){
     const {x,y}=screen(districtX(i),districtZ(i)),picked=i===r&&!mark?.river
     if(picked){
       const glow=c.createRadialGradient(x,y,10,x,y,85)
       glow.addColorStop(0,'#efa25f60');glow.addColorStop(1,'#efa25f00')
       dot(x,y,85,glow)
       dot(x,y,14,'#121c2c');dot(x,y,9,'#ffad63')
     }else{dot(x,y,6,'#061724');dot(x,y,3,'#c4d6de')}
     c.shadowColor='#02111d';c.shadowBlur=6
     tag(districts[i].toUpperCase(),x,y-27,26,picked?'#ffc082':'#fff',150)
     tag(themes[i].toUpperCase(),x,y+26,18,'#c4d9dd',135)
     c.shadowBlur=0
   }
   c.fillStyle='#091a29ef';c.fillRect(0,0,w,106);c.fillRect(0,1054,w,106)
   tag('VESPER BAY',142,64,46,'#ffffff',233)
   tag('25 DISTRICTS',381,69,28,'#94b5c8',196)
   line(20,106,1140,106,2,'#2a4358')
   tag('AURORA REACH',1019,66,35,'#ffb069',234)
   for(const p of riverStops){
     const {x,y}=screen(p.x,p.z)
     dot(x,y,mark===p?19:11,'#08192d');dot(x,y,mark===p?14:7,'#ffb069')
   }
   line(20,1054,1140,1054,2,'#2a4358')
   tag('N ↑',55,1103,27,'#e5f8fa',68)
   line(126,1104,126+2000*factor,1104,5,'#abc7d7')
   tag('2 KM',319,1104,26,'#c1dbea',89)
   dot(694,1103,10,'#5de9dc');tag('YOU',752,1104,26,'#c1dbea',72)
   dot(866,1103,10,'#ffb069');tag('RIVER STOPS',995,1104,26,'#c1dbea',198)
 }else{
   for(const p of regionEntries[r]){
     if(mark===p)continue
     const {x,y}=screen(p.x,p.z)
     if(!mark||p.kind===mark.kind){
       dot(x,y,13,'#0a1828');dot(x,y,10,hues[p.kind]);tag(legend[p.kind],x,y+1,18,'#091827',18)
     }else{
       dot(x,y,6.8,'#0a1828');dot(x,y,4.7,hues[p.kind])
     }
   }
   if(mark){
     const {x,y}=screen(mark.x,mark.z)
     dot(x,y,27,'#fff');dot(x,y,23,'#0b1425');dot(x,y,18,hues[mark.kind]||'#ffc558');tag(legend[mark.kind]||'★',x,y+1,29,'#111a27',30)
   }
 }
 if(g.coop?.active&&g.coop.stage<6){
   const {x,y}=screen(g.coop.goalX,g.coop.goalZ)
   dot(x,y,31,'#ffbd3670');dot(x,y,21,'#ffbd36');tag('★',x,y,27,'#241607',33)
 }
 arrow(c,ox+driver.x*factor,oy+driver.z*factor,driver.a,overview?.78:1)
}

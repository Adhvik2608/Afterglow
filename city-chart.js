// Navigation keeps addresses and routing in survey coordinates. Only the
// final drawing and hit testing are projected, including intermediate bends.
import {locate} from './geography.js'
import {cutways} from './cutways.js'
import {blockType,hash} from './exterior-grid.js'
import {districtX,districtZ,themes} from './districts.js'
import {towerWidth,villaWidth,villaZ} from './courtyards.js'
const {hypot,floor,ceil,min,max,sin,cos,PI}=Math
const scratch={}
function segment(x,z,u,v,visit,step=32){
 const n=max(1,ceil(hypot(u-x,v-z)/step))
 for(let i=1;i<=n;i++)visit(x+(u-x)*i/n,z+(v-z)*i/n)
}
export function projectRoute(path){
 if(!path)return null
 const points=[]
 let last=null
 const add=(x,z)=>points.push(locate(x,z))
 for(const p of path.points){
   if(last)segment(last.x,last.z,p.x,p.z,add)
   else add(p.x,p.z)
   last=p
 }
 return {...path,points}
}
function move(path,x,z){
 const p=locate(x,z,scratch);path.moveTo(p.x,p.z)
}
function line(path,x,z){
 const p=locate(x,z,scratch);path.lineTo(p.x,p.z)
}
function road(path,x,z,X,Z){
 move(path,x,z)
 segment(x,z,X,Z,(a,b)=>line(path,a,b),26.4)
}
function tone(c,path,color,width){
 c.lineWidth=width;c.strokeStyle=color;c.stroke(path)
}
function fill(c,path,color){
 c.fillStyle=color;c.fill(path)
}
// Smooth closed contours through projected survey sites.
function curve(path,pts){
 let a=pts.at(-1),b=pts[0]
 path.moveTo((a.x+b.x)/2,(a.z+b.z)/2)
 for(let j=0;j<pts.length;j++){
   a=pts[j];b=pts[(j+1)%pts.length]
   path.quadraticCurveTo(a.x,a.z,(a.x+b.x)/2,(a.z+b.z)/2)
 }
 path.closePath()
}
function pool(path,x,z,w,h,t=0,wave=.13){
 const pts=[]
 for(let n=0;n<16;n++){
   const a=n*PI/8,d=1+wave*(sin(a*3+t)+.58*cos(5*a-.7*t))
   pts.push(locate(x+w*d*cos(a),z+h*d*sin(a)))
 }
 curve(path,pts)
}
// Cache just the relief underlay. Vector roads and buildings stay sharp at
// every zoom. Canvas edges extend past the extremities of the survey warp.
let underlay
function relief(){
 const map=document.createElement('canvas')
 map.width=map.height=1152
 const c=map.getContext('2d')
 c.translate(576,576);c.scale(576/6900,576/6900)
 const land=new Path2D()
 curve(land,[[-6670,-6550],[-6200,-6800],[-4970,-5870],[-4100,-6850],[-1800,-6530],
   [-1060,-5760],[-385,-6040],[440,-4840],[2770,-3710],[3460,-4200],[5710,-3230],
   [5860,-2430],[4150,-1470],[2940,-1500],[2810,840],[3500,2050],[4890,2640],[4230,3940],
   [3720,5060],[4480,6020],[3600,6600],[-6640,6710],[-6820,5100],[-6440,3000],
   [-6850,1020],[-6660,-780],[-6890,-3550]].map(([x,z])=>locate(x,z)))
 tone(c,land,'#10394a',600);tone(c,land,'#17505a',222);tone(c,land,'#599b92',56)
 fill(c,land,'#273f4e')
 const terrain={downtown:'#404964',hills:'#315844',port:'#35495b',canyon:'#704c3b',suburban:'#2e5047',
   beach:'#796044',industrial:'#443e51',coast:'#27515b',islands:'#21505b'}
 for(let i=0;i<25;i++){
   const name=themes[i],x=districtX(i),z=districtZ(i),p=locate(x,z)
   if(['coast','islands','beach','port'].includes(name)){
     const bay=new Path2D()
     pool(bay,x,z,650,630,i,.21)
     for(let k=0;k<7;k++)pool(bay,x+925*cos(k*.91+i),z+942*sin(k*.91+i),215+57*(k%5),220+68*(k%4),k+i)
     tone(c,bay,'#1c5261',87);tone(c,bay,'#64958c',29);fill(c,bay,name==='port'?'#283c4a':'#305458')
   }
   const g=c.createRadialGradient(p.x,p.z,175,p.x,p.z,2150)
   g.addColorStop(0,terrain[name]+'ea');g.addColorStop(1,terrain[name]+'00')
   c.fillStyle=g;c.fillRect(p.x-2150,p.z-2150,4300,4300)
   if(name==='canyon'||name==='hills')for(let j=0;j<5;j++){
     const a=hash(i,j),u=x+a%1947-973,v=z+(a>>>8)%2311-1155
     for(let m=1;m<7;m++){
       const ridge=new Path2D()
       pool(ridge,u,v,m*76,m*124,i+j,.26)
       tone(c,ridge,name==='hills'?'#8fa8854a':'#eeb88e45',10)
       fill(c,ridge,name==='hills'?'#9bac7b08':'#eeac6a09')
     }
   }
 }
 return map
}
// A handful of continuous signed routes follow actual city streets. A route
// changes streets only at an intersection. Their length and spacing vary.
let trunk,links,express,shortcuts
const roadClass=new Map(),passes=new Map()
const key=(i,j,v)=>(i+50)+(j+50)*101+v*10201
function network(){
 trunk=new Path2D();links=new Path2D();express=new Path2D();shortcuts=new Path2D()
 function leg(a,b,d,v,id){
   let i=v?a:b,j=v?b:a
   const x=v?0:Math.sign(d),z=v?Math.sign(d):0
   for(let n=0;n<Math.abs(d);n++){
     const k=key(i+min(x,0),j+min(z,0),v)
     if((roadClass.get(k)||0)<id)roadClass.set(k,id)
     i+=x;j+=z
   }
   road(id===2?trunk:links,(v?a:b)*132,(v?b:a)*132,i*132,j*132)
 }
 for(const v of [0,1]){
   let a=-47
   while(a<48){
     const h=hash(a,v),end=50-h%5
     let cross=a,b=-50+(h>>>9)%5
     while(b<end){
       const f=hash(cross+19,b+v),len=min(end-b,6+f%15)
       leg(cross,b,len,v,2);b+=len
       if(b===end)break
       const next=a+(f>>>13)%7-3
       leg(b,cross,next-cross,1-v,2);cross=next
     }
     a+=8+((h>>>18)%6)
   }
   for(let i=-49;i<50;i++)for(let j=-50;j<50;j++){
     const h=hash(i,j+101*v)
     if(h%29===1)leg(i,j,min(50-j,2+(h>>>6)%11),v,1)
   }
 }
 for(const section of cutways()){
   const p=section.points
   passes.set(key(section.i,section.j,0),p)
   move(shortcuts,p[0].x,p[0].z)
   for(let i=1;i<p.length;i++)line(shortcuts,p[i].x,p[i].z)
 }
 road(express,1351,-4092,2081,-4092)
 road(express,1584,-4206,1584,-4092);road(express,1848,-4092,1848,-3978)
}
function slab(path,x,z,w,d){
 move(path,x,z);line(path,x+w,z);line(path,x+w,z+d);line(path,x,z+d);path.closePath()
}
// At district scale, group adjoining roofs into a handful of legible parcels.
// The high zoom layer retains each individual footprint and every door.
function parcels(path,x,z,h){
 const layout=(h>>>9)%7
 let mask=(h>>>12)&511
 if(!mask)mask=16
 if(layout===0)mask|=0b010010010
 if(layout===1)mask|=0b000111000
 for(let j=0;j<3;j++)for(let i=0;i<3;i++){
   const n=i+j*3
   if(!(mask&(1<<n)))continue
   const half=10+(h>>>n)%3,u=x+34+32*i-half,v=z+34+32*j-half
   const across=i<2&&(mask&(2<<n))&&layout%2===1
   const down=j<2&&(mask&(8<<n))&&layout%2===0
   slab(path,u,v,across?33:half*2,down?33:half*2)
 }
}
const cache=new Map(),size=5,span=132*size
function tile(u,v){
 const id=(u+10)+20*(v+10)
 if(cache.has(id))return cache.get(id)
 // Differentiated channels for physical bridges, local streets, collectors,
 // arterials, foliage, water and roof footprints.
 const paths=Array.from({length:11},()=>new Path2D())
 for(let i=u*size;i<u*size+size;i++)for(let j=v*size;j<v*size+size;j++){
   const x=i*132,z=j*132,t=blockType(i,j),h=hash(i,j)
   for(let a=0;a<=1;a++){
     const path=paths[roadClass.get(key(i,j,a))||0]
     road(path,x,z,x+(1-a)*132,z+a*132)
   }
   const bypass=passes.get(key(i,j,0))
   if(bypass){
     move(paths[8],bypass[0].x,bypass[0].z)
     for(let m=1;m<bypass.length;m++)line(paths[8],bypass[m].x,bypass[m].z)
   }
   if(i===49)road(paths[0],6600,z,6600,z+132)
   if(j===49)road(paths[0],x,6600,x+132,6600)
   if(t==='park'||t==='garden'||t==='ridge'||t==='dune'||t==='beach'||t==='coast'){
     pool(paths[t==='beach'||t==='coast'||t==='dune'?5:t==='ridge'?9:3],x+66,z+66,48+h%6,43+(h>>>8)%7,h%17)
     if(t==='park')pool(paths[4],x+81,z+65,22,17,h%9)
     if(t==='ridge'||t==='dune')for(let k=1;k<=3;k++)pool(paths[7],x+66,z+66,11*k,14*k,h%17)
   }else if(t==='core'){
     parcels(paths[10],x,z,h)
     for(let m=0;m<4;m++){
       slab(paths[6],x+17+m*25,z+17,23,15)
       slab(paths[6],x+17+m*25,z+100,23,15)
       slab(paths[6],x+21,z+34+m*16,13,14)
       slab(paths[6],x+99,z+34+m*16,13,14)
     }
     if(!(i===-3&&j<0||i<0&&j===2||i>0&&j>0)){
       slab(paths[6],x+41,z+41,24,24)
       slab(paths[6],x+66,z+68,28,22)
       slab(paths[6],x+73,z+42,18,20)
     }
   }else if(t==='downtown'){
     parcels(paths[10],x,z,h)
     for(let m=0;m<9;m++){
       const w=towerWidth(m,(h>>>7)%3)
       slab(paths[6],x+34+(m%3)*32-w,z+34+floor(m/3)*32-w,2*w,2*w)
     }
   }else if(t==='suburban'){
     const style=(h>>>7)%2
     for(let m=0;m<6;m++){
       const w=villaWidth(m%3,style)
       const u=x+32+(m%3)*34-w,v=z+villaZ(floor(m/3),m%3,style)-8
       slab(paths[6],u,v,2*w,16)
       if((h>>>m)&1)slab(paths[10],u,v,2*w,16)
     }
   }else if(t==='industrial'||t==='port'){
     slab(paths[6],x+26,z+17,79,23);slab(paths[6],x+28,z+49,64,42)
     slab(paths[10],x+26,z+17,h&1?79:44,23)
     if(h&2)slab(paths[10],x+28,z+49,64,42)
   }
 }
 if(cache.size>=64)cache.delete(cache.keys().next().value)
 cache.set(id,paths)
 return paths
}
const patches=[]
export function cityLayer(c,x,z,r,k,mode=1){
 if(x-r>6770||x+r< -6770||Math.abs(z)>r+6770)return
 if(!trunk)network()
 const radar=mode===0,detail=radar||k>.16,px=1/k
 c.save();c.lineJoin=c.lineCap='round'
 if(!radar){
   if(!underlay)underlay=relief()
   c.drawImage(underlay,-6900,-6900,13800,13800)
 }else{
   c.fillStyle='#1b3144';c.fillRect(x-r,z-r,2*r,2*r)
 }
 if(detail){
   const lo=max(-10,floor((x-r-176)/span)),hi=min(9,floor((x+r+176)/span))
   const top=max(-10,floor((z-r-176)/span)),bottom=min(9,floor((z+r+176)/span))
   patches.length=0
   for(let i=lo;i<=hi;i++)for(let j=top;j<=bottom;j++){
     const p=tile(i,j);patches.push(p)
     fill(c,p[3],radar?'#25554c':'#326b57');fill(c,p[4],'#0c516b');fill(c,p[5],k>.65?'#997847aa':'#b69b584c');fill(c,p[9],k>.65?'#51785b':'#66895f42')
     if(!radar){fill(c,k>.65?p[6]:p[10],k>.65?'#9ab2bf74':'#95aabb42');if(k>.55)tone(c,p[7],'#e6e3b452',1.05*px)}
   }
   for(let tier=0;tier<3;tier++)for(const p of patches){
     const width=max((radar?2.6:1.2)*px,radar?12+tier*2.7:[k>.64?13:8.4,13.2,18.3][tier])
     const col=radar?['#708aa7','#88a3bc','#fbce93']:['#6e889cc2','#a1bcca','#ffcb88']
     if(tier===0&&!radar)tone(c,p[tier],'#142a3f88',width+2.2*px)
     tone(c,p[tier],col[tier],width)
   }
 }else{
   if(k>.036)tone(c,links,'#a8c2ca99',max(9,1.12*px))
   tone(c,trunk,'#102736',3.6*px);tone(c,trunk,'#ffcf8c',max(17,2.18*px))
 }
 if(detail){
   for(const p of patches){
     if(!radar)tone(c,p[8],'#0f4240',max(9.2,5.8*px))
     tone(c,p[8],radar?'#51ebd3':'#6fffd9',max(5.8,(radar?2.1:3.2)*px))
   }
 }else if(k>.08)tone(c,shortcuts,'#6fe6cd',max(5.8,1.55*px))
 if(x+r>1330&&x-r<2110&&z+r> -4270&&z-r< -3940){
   tone(c,express,'#2b2833',max(22,5*px));tone(c,express,'#ffa755',max(16,2.5*px))
 }
 c.restore()
}

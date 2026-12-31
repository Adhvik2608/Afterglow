// A single local atlas supplies lit lintels, dark recesses, brass pulls,
// glass panels and outdoor wayfinding. Only the visible strips change UVs.
import * as T from 'three'
import {hues} from './addresses.js'
import {doorActivity} from './visits.js'
const {sin,cos,abs,floor}=Math,limit=24,width=1024,height=1024
export function entryLights(scene){
 const tile=document.createElement('canvas')
 tile.width=width;tile.height=height
 const c=tile.getContext('2d'),tex=new T.CanvasTexture(tile)
 tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4
 // Shared glazing. Reflected strips break up the broad panels.
 const gradient=c.createLinearGradient(0,768,0,1024)
 gradient.addColorStop(0,'#091424');gradient.addColorStop(.44,'#3a4f5b');gradient.addColorStop(1,'#121d29')
 c.fillStyle=gradient;c.fillRect(0,768,256,256)
 for(let i=0;i<8;i++){
   c.fillStyle='rgba(255,227,183,'+(.10+.07*(i%3))+')'
   c.fillRect(15+i*32,797,13,119)
 }
 c.fillStyle='#14202d';c.fillRect(0,937,256,70)
 c.fillStyle='#edbc82';c.fillRect(0,784,256,5)
 const gold=c.createRadialGradient(488,797,4,488,797,205)
 gold.addColorStop(0,'#ffc378');gold.addColorStop(.6,'#533226');gold.addColorStop(1,'#131720')
 c.fillStyle=gold;c.fillRect(256,768,256,256)
 for(let i=0;i<7;i++){
   c.fillStyle='#1a2029';c.fillRect(256+i*24,810,17,141)
   c.fillStyle='#dfaf71';c.fillRect(257+i*24,814,1,137)
 }
 c.fillStyle='#090f19';c.fillRect(256,960,256,64)
 c.fillStyle='#ffeacc';c.fillRect(256,965,256,2)
 c.fillStyle='#19222c';c.fillRect(512,768,256,256)
 c.fillStyle='#efc594';c.fillRect(768,768,256,256)
 const geo=new T.BufferGeometry(),capacity=limit*8
 const xyz=new Float32Array(capacity*12),uv=new Float32Array(capacity*8),index=[]
 for(let k=0;k<capacity;k++){const i=k*4;index.push(i,i+1,i+2,i,i+2,i+3)}
 geo.setIndex(index)
 const pos=new T.BufferAttribute(xyz,3),coord=new T.BufferAttribute(uv,2)
 geo.setAttribute('position',pos);geo.setAttribute('uv',coord)
 const mesh=new T.Mesh(geo,new T.MeshBasicMaterial({map:tex,side:T.DoubleSide}))
 scene.add(mesh);mesh.frustumCulled=false
 const entries=[]
 let gx,gz,previous,n=0,X,Y,Z,S,C
 function quad(l,r,b,t,offset,u,v,w,h){
   const i=n*12,j=n*8
   const x=X-S*offset,z=Z+C*offset
   xyz[i]=xyz[i+9]=x+C*l;xyz[i+3]=xyz[i+6]=x+C*r
   xyz[i+1]=xyz[i+4]=Y+b;xyz[i+7]=xyz[i+10]=Y+t
   xyz[i+2]=xyz[i+11]=z+S*l;xyz[i+5]=xyz[i+8]=z+S*r
   uv[j]=uv[j+6]=u/width;uv[j+2]=uv[j+4]=(u+w)/width
   uv[j+1]=uv[j+3]=1-(v+h)/height;uv[j+5]=uv[j+7]=1-v/height
   n++
 }
 function signs(){
   for(let i=0;i<entries.length;i++){
     const a=entries[i],x=(i&1)*512,y=(i>>1)*64
     c.fillStyle='#0d1822';c.fillRect(x,y,512,64)
     c.fillStyle=hues[a.kind];c.fillRect(x+4,y+3,504,4)
     c.fillRect(x+6,y+11,5,48)
     c.fillStyle='#fff0d9';c.font='bold 32px Arial';c.textAlign='center'
     c.fillText(a.name.toUpperCase(),x+256,y+46,470)
   }
   tex.needsUpdate=true
 }
 return (g,q)=>{
   const x=floor(g.x/24),z=floor(g.z/24)
   if(gx!==x||gz!==z||previous!==q.level){
     gx=x;gz=z;previous=q.level
     const d=a=>(a.x-24*x-12)**2+(a.z-24*z-12)**2
     entries.length=0
     for(const a of g.cityPlaces)if(!a.original&&d(a)<(q.level?4900:2601))entries.push(a)
     entries.sort((a,b)=>d(a)-d(b))
     entries.length=Math.min(entries.length,q.level?limit:12)
     if(entries.length)signs()
   }
   n=0
   for(let i=0;i<entries.length;i++){
     const p=entries[i],u=(i&1)*512+4,v=(i>>1)*64+2
     S=sin(p.a);C=cos(p.a);X=p.x+S*p.depth;Y=p.floor+.03;Z=p.z-C*p.depth
     if(p.outdoor||p.type==='marina'||p.type==='pier'||p.type==='construction'){
       // An illuminated ground plate leaves bridges, ramps and boats clear.
       X=p.x;Z=p.z
       quad(-.92,.92,.07,.07,.12,u,v,504,60)
       const j=n*12
       xyz[j-6]+=S*.32;xyz[j-3]+=S*.32;xyz[j-4]-=C*.32;xyz[j-1]-=C*.32
       continue
     }
     const d=abs(p.x-g.x)+abs(p.z-g.z)
     const player=g.walking&&d<2?Math.min(1,(2-d)*1.4):0
     const t=Math.max(player,d<56&&(g.shared?.density??g.density)!==0?doorActivity(p,(g.shared?.time??g.cityTime)):0)
     quad(-1,1,0,2.56,.032,560,820,80,80)
     quad(-.86,.86,.04,2.24,.048,258,771,249,246)
     for(let j=-1;j<=1;j+=2){
       const x=j*(.425+.75*t)
       quad(x-.414,x+.414,.07,2.22,.07,3,770,248,251)
       const h=x-j*.3
       quad(h-.02,h+.02,.81,1.42,.085,850,825,60,60)
     }
     quad(-1.19,1.19,2.26,2.61,.105,u,v,504,60)
     quad(-.89,.89,2.19,2.218,.083,850,825,60,60)
   }
   mesh.visible=n>0;geo.setDrawRange(0,n*6)
   if(n){pos.needsUpdate=coord.needsUpdate=true;q.instances+=entries.length}
 }
}

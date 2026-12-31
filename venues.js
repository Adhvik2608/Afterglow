// International circuit scenery. A single active venue owns one small
// painted atlas, window atlas, shared materials and 48 visibility sectors.
// The track and retaining walls always survive a reduction of the prop budget.
import * as T from 'three'
import {active,seeded,V,clamp,wrap} from './circuit.js'
const TAU=Math.PI*2
const darken=(c,m)=>new T.Color(c).multiplyScalar(m)
const inZones=(a,f)=>{for(let i=0;i<a.length;i++)if(f>=a[i][0]&&f<=a[i][1])return true;return false}
const hex=c=>'#'+c.toString(16).padStart(6,'0')
function printAtlas(tex,v,rnd){
 const color=hex(v.accent)
 return tex(2048,2048,(c,w,h)=>{
  // Two columns, six printed ribbons, one stand and three vegetation strips.
  for(let i=0;i<12;i++){
   const sign=['AFTERGLOW','V E S P E R',v.name.toUpperCase(),v.country.toUpperCase(),v.code+'   /   01',v.code+'   /   02',v.code+'   /   03','D R S','P I T   L A N E','150','100','50'][i]
   const x=(i%2)*1024,y=(i>>1)*96
   c.save();c.translate(x,y)
   c.fillStyle=i>8?'#f2f5fe':i===7?'#3ffcca':i===3||i===1?color:'#091527';c.fillRect(0,0,1024,96)
   if(i<9){
    const stripe=i===3||i===1?'#ffffff':color
    c.fillStyle=stripe;c.fillRect(0,2,1024,5);c.fillRect(0,89,1024,5)
    for(let x of [0,893])for(let j=0;j<3;j++){
      c.save();c.translate(x+29+j*34,19);c.transform(1,0,-.31,1,0,0);c.fillRect(0,0,25,58);c.restore()
    }
   }
   c.fillStyle=i>8||i===7||i===3||i===1?'#061326':'#f6fcff'
   c.font='900 81px "Archivo Black", Arial';c.textAlign='center'
   c.translate(512,76);c.transform((i>=9?850:710)/Math.max(1,c.measureText(sign).width),0,-.19,1,0,0);c.fillText(sign,0,0)
   c.restore()
  }
  c.fillStyle='#112034';c.fillRect(0,576,w,256)
  const hats=['#f0ceb0','#c89869','#532f25','#f5a08c','#9fa5a8']
  const shirts=['#f1f4fa','#1d2731','#263449','#497299','#df1a39',color,'#14171e','#405882']
  for(let j=0;j<16;j++){
   c.fillStyle='#536476';c.fillRect(0,576+j*16+12,w,3)
   for(let k=0;k<184;k++){
    let x=k*11.2+rnd()*5,y=576+j*16+rnd()*4
    c.fillStyle=shirts[8*rnd()|0];c.fillRect(x,y+5,9,9)
    c.fillStyle=hats[5*rnd()|0];c.fillRect(x+2,y,5,5)
    c.fillStyle='#1c1d2a';c.fillRect(x+1,y-1,7,2)
    if(rnd()<.032){c.fillStyle='#fcfcff';c.fillRect(x+2,y,5,4)}
   }
  }
  for(let i=0;i<12;i++){c.fillStyle='#40526b';c.fillRect(i*176+80,576,16,256)}
  // Paint layered clusters rather than individual leaves on the GPU.
  for(let slot=0;slot<4;slot++){
   c.save();c.translate(512*slot,832)
   c.beginPath();c.rect(4,0,504,702);c.clip()
   const conifer=v.id==='spa'||(slot===0&&v.id==='suzuka')
   for(let t=0;t<8;t++){
    const x=133+rnd()*245,ht=350+rnd()*309
    c.fillStyle='#392a22';c.fillRect(x-7,700-ht*.89,12,ht*.89)
    if(conifer){
     for(let k=0;k<30;k++){
      let u=k/30,y=663-ht*(.07+.9*u),r=(1-u)*(73+rnd()*47)
      c.fillStyle=k%3?'#173d35':'#234e3e';c.beginPath();c.moveTo(x-r,y+34);c.lineTo(x,y-85*(1-u));c.lineTo(x+r,y+32);c.fill()
      c.fillStyle='#347353';c.beginPath();c.moveTo(x-r,y+34);c.lineTo(x,y-85*(1-u));c.lineTo(x-13,y+23);c.fill()
     }
    }else{
     for(let k=0;k<58;k++){
      const a=rnd()*TAU,r=Math.sqrt(rnd()),xx=x+Math.cos(a)*r*102,yy=705-ht+109+Math.sin(a)*r*114
      let col=['#18321a','#254923','#3b6724','#64882c','#8da335','#c1d353']
      let n=clamp(2+Math.floor((x-xx+.7*(705-ht+109-yy))/64+rnd()*1.27),0,5)
      c.fillStyle=col[n];c.beginPath();c.arc(xx,yy,14+30*rnd(),0,TAU);c.fill()
      c.fillStyle=col[Math.min(5,n+1)]
      for(let g=0;g<11;g++)c.fillRect(xx-40+63*rnd(),yy-38+52*rnd(),2+rnd()*6,2+rnd()*4)
     }
    }
   }
   c.restore()
  }
  for(let i=0;i<2900;i++){
    const x=rnd()*w,y=1789-rnd()*142
    c.strokeStyle=['#254126','#617c2d','#a3bf42','#bad257'][rnd()*4|0]
    c.lineWidth=1+5*rnd();c.beginPath();c.moveTo(x,1790);c.lineTo(x+Math.sin(x)*27,y);c.stroke()
  }
  for(let i=0;i<115;i++){
    let x=rnd()*w,y=1567+rnd()*178
    c.fillStyle='#497529';c.fillRect(x,y,3,1788-y)
    c.fillStyle=i%5===1?'#fffbe6':'#ffbe0e';c.beginPath();c.arc(x,y,6+9*rnd(),0,TAU);c.fill()
    c.fillStyle='#7a4414';c.beginPath();c.arc(x,y,5,0,TAU);c.fill()
  }
  c.strokeStyle='#203044';c.lineWidth=1.9
  for(let i=-256;i<w;i+=22)for(let b=0;b<2;b++){c.beginPath();c.moveTo(i,1792+b*256);c.lineTo(i+256,2048-b*256);c.stroke()}
 })
}
function pole(mesh,a,b,d,color){
 const p=a.clone(),t=b.clone(),r=a.clone(),u=b.clone()
 p.x-=d;t.x-=d;r.x+=d;u.x+=d;mesh.quad(p,r,u,t,color)
 const o=a.clone(),q=b.clone(),v=a.clone(),w=b.clone()
 o.z-=d;q.z-=d;v.z+=d;w.z+=d;mesh.quad(o,v,w,q,darken(color,.79))
}
function solid(mesh,x,y,z,w,h,d,color,windows=false){
 const a=V(x-w,y,z-d),b=V(x+w,y,z-d),c=V(x+w,y,z+d),e=V(x-w,y,z+d)
 const up=V(0,h,0),p=a.clone().add(up),q=b.clone().add(up),r=c.clone().add(up),t=e.clone().add(up)
 const shade=darken(color,.62)
 mesh.quad(a,b,q,p,color,0,w*.115,0,h*.02);mesh.quad(b,c,r,q,shade,0,d*.115,0,h*.02)
 mesh.quad(c,e,t,r,color,0,w*.115,0,h*.02);mesh.quad(e,a,p,t,shade,0,d*.115,0,h*.02)
 if(!windows)mesh.quad(p,q,r,t,darken(color,1.29))
}
function icon(mesh,a,b,c,d,id){
 const u=(id%2)*.5+.002,v=1-((id>>1)*96+93)/2048
 mesh.quad(a,b,c,d,0xffffff,u,u+.496,v,v+90/2048)
}
function wheel(mesh,p,r,accent){
 const rim=(j,scale=1,z=0)=>V(p.x+Math.cos(j*TAU/40)*r*scale,p.y+Math.sin(j*TAU/40)*r*scale,p.z+z)
 for(let j=0;j<40;j++){
  for(let z of [-1,1]){
   mesh.quad(rim(j,1,z),rim(j+1,1,z),rim(j+1,.975,z),rim(j,.975,z),0xfff0df)
   mesh.quad(rim(j,.92,z),rim(j+1,.92,z),rim(j+1,.90,z),rim(j,.90,z),accent)
  }
  if(j%2===0){
    const q=rim(j)
    pole(mesh,p,q,.11,0xbad9dd)
    solid(mesh,q.x,q.y-1.6,q.z,.91,1.91,1.52,j%4?accent:0xffe251)
  }
 }
 for(let d of [-1,1])pole(mesh,p,V(p.x+d*r*.47,p.y-r*1.49,p.z),.67,0xfff1e8)
 solid(mesh,p.x,p.y-2,p.z,2,4,1.2,accent)
}
function glowLayer(scene,lights,radial){
 const geo=new T.InstancedBufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute([-.5,-.5,0,.5,-.5,0,.5,.5,0,-.5,.5,0],3))
 geo.setIndex([0,1,2,0,2,3])
 geo.setAttribute('offset',new T.InstancedBufferAttribute(new Float32Array(lights),4))
 geo.instanceCount=lights.length/4
 const mat=new T.ShaderMaterial({
   uniforms:{glow:{value:radial('#dbf4ff',3)}},
   vertexShader:`attribute vec4 offset;varying vec2 vuv;varying float strength;
   void main(){
     vuv=position.xy+.5;vec4 p=modelViewMatrix*vec4(offset.xyz,1.);
     strength=1.-smoothstep(45.,180.,-p.z);
     p.xy+=position.xy*vec2(17.,offset.w);p.z+=.65;gl_Position=projectionMatrix*p;
   }`,
   fragmentShader:`varying vec2 vuv;varying float strength;uniform sampler2D glow;
   void main(){float alpha=texture2D(glow,vuv).a*strength;if(alpha<.004)discard;gl_FragColor=vec4(.61,.8,1.,(alpha-.004)*.76);}`,
   transparent:true,depthWrite:false,blending:T.AdditiveBlending})
 const mesh=new T.Mesh(geo,mat);mesh.frustumCulled=false;scene.add(mesh)
 return mesh
}
export function makeVenue(scene,rm,Batch,tex,radial,windowMap){
 const route=active,{L,pt,bend,info:v}=route,rnd=seeded(L*173)
 const sectors=[],N=48,sector=L/N,K=24,span=sector/K,half=v.trackWidth*.5
 const {accent,id}=v,coast=id==='monaco',bay=id==='singapore',city=coast||bay,water=coast||bay||id==='interlagos'
 const butter=0xffd556,white=0xf4f8ff,metal=0x546478,black=0x0a1421,ice=0xbff3ff
 const paint=new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true})
 const barrier=paint.clone()
 barrier.userData.surface='barrier'
 const flora=new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true})
 const art=new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true,map:printAtlas(tex,v,rnd),alphaTest:.52})
 const tiling=windowMap()
 const buildings=new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true,map:tiling})
 const grass=id==='spa'?0x44863b:id==='interlagos'?0x8eb431:id==='silverstone'?0x789f37:0x639f32
 const groundY=route.map.reduce((min,p)=>Math.min(min,p.y),0)-3
 const base=new T.Mesh(new T.PlaneGeometry(4400,4400),new T.MeshBasicMaterial({color:water?0x397c9b:grass}))
 base.rotation.x=-Math.PI/2;base.position.set(0,groundY,0);scene.add(base)
 const lamps=[]
 function clear(x,z,margin){
  const map=route.map
  for(let i=0;i<map.length;i++)if((map[i].x-x)**2+(map[i].z-z)**2<margin*margin)return false
  return true
 }
 for(let i=0;i<N;i++){
  const mid=(i+.5)*sector,f=mid/L,pivot=pt(mid),body=new T.Group()
  scene.add(body)
  const road=new Batch(),walls=new Batch(),land=new Batch(),props=new Batch(),print=new Batch(),glass=new Batch()
  const above=id==='suzuka'&&Math.abs(mid-816)<sector*1.25
  const under=id==='suzuka'&&Math.abs(mid-2702)<sector*1.25
  const tunnel=coast&&i>=22&&i<=28
  const turn=Math.abs(bend(mid,28)),pits=i>=46||i<4
  const edge=9.78
  function strip(batch,a,b,d,y,e,h,col){
    batch.quad(pt(a,d,y),pt(b,d,y),pt(b,e,h),pt(a,e,h),col)
  }
  for(let j=0;j<K;j++){
    const a=i*sector+span*j,b=i*sector+span*(j+1)
    road.quad(pt(a,-10),pt(a,10),pt(b,10),pt(b,-10),0xffffff,-70/half,70/half,a,b)
    const kerb=inZones(v.kerbs,a/L)
    for(const side of [-1,1]){
     const d=edge*side
     const bridge=above||under
     const top=city?1.14:.94
     strip(walls,a,b,d,-.13,d,top,j%2?0x455064:0x3c4856)
     strip(walls,a,b,d,top,d+.43*side,top,0xaaaebc)
     if(kerb)strip(walls,a,b,side*half,.019,side*(half+.81),.038,j%2?0xff281b:white)
     if(!bridge&&j%2===0){
       const end=a+span*2
       strip(props,a,end,d-side*.016,top-.11,d-side*.016,top-.03,accent)
       if(!city){
        const far=turn>.014?16:23
        const h=id==='spa'?1.45:0
        strip(land,a,end,d,-.1,side*far,h-.1,j%4===0?grass:darken(grass,.91))
        strip(land,a,end,side*far,h-.1,side*(far+2),-8,darken(grass,.68))
       }
     }
     if(j%4===0){
      const end=i*sector+span*(j+4),front=d-.038*side
      const m=side<0?a:end,n=side<0?end:a
      if(city||pits||i%4===0||kerb)icon(print,pt(m,front,.13),pt(n,front,.13),pt(n,front,top-.13),pt(m,front,top-.13),Math.floor(i/2+j/8)%4)
      else{
       strip(props,a,end,front,.55,front,.61,white)
       strip(props,a,end,front,.26,front,.31,metal)
      }
      if((city||pits||i%6===0)&&!tunnel&&!bridge){
       const q=d+side*.26
       print.quad(pt(a,q,top),pt(end,q,top),pt(end,q,3.88),pt(a,q,3.88),0xffffff,0,.29,.002,.123)
       pole(props,pt(a,q,top),pt(a,q,3.92),.047,metal)
       strip(props,a,end,q,3.86,q,3.94,0x9dabb9)
      }
      if(tunnel){
       strip(props,a,end,d+side*.44,.71,d+side*.44,6.99,0x323642)
       strip(props,a,end,d,6.9,0,7.13,0x23232b)
       strip(props,a,end,d,3.88,d,4.05,0xfdb458)
       strip(props,a,end,d*.71,6.69,d*.64,6.69,0xfff5cf)
      }
      if(above){
       strip(props,a,end,d,0,d,-1.1,0x4a5260)
       strip(props,a,end,d,-1.03,0,-1.03,0x273347)
       strip(props,a,end,d+side*.03,-.47,d+side*.03,-.15,accent)
      }
     }
    }
  }
  // The overpass is a separate narrow deck. Its piers are outside the
  // underpass safety barrier and stop at the underside of the bridge.
  if(above){
    for(let s of [762,782,799,834,855]){
      if(s<i*sector||s>=(i+1)*sector)continue
      for(let side of [-1,1]){
        const p=pt(s,side*7.1,-1.11),column=0x748499
        solid(props,p.x,groundY,p.z,.86,p.y-groundY,.86,column)
        solid(props,p.x,p.y-1,p.z,1.43,1,1.43,0x35455b)
        solid(props,p.x,p.y-1.18,p.z,.89,.17,.89,accent)
      }
      strip(props,s-1.1,s+1.1,-9.65,-1.35,9.65,-1.35,0x2b3042)
    }
    if(i===12){
      for(let side of [-1,1]){
        const left=816-10.7*side,right=816+10.7*side
        const sign=(t,y)=>pt(t,side*10.41,y)
        icon(print,sign(left,-1.05),sign(right,-1.05),sign(right,1.12),sign(left,1.12),2)
      }
    }
  }
  // A chequered line marks the lap seam on every 3D route.
  if(i===0){
    for(let j=0;j<28;j++){
      const edge0=half*(j/14-1),edge1=half*((j+1)/14-1)
      for(let k=0;k<2;k++)strip(props,k*.48,(k+1)*.48,edge0,.017,edge1,.017,(j+k)%2?white:black)
    }
  }
  const zone=inZones(v.zones,f)
  for(let side of [-1,1]){
   const m=(u,d,y)=>pt(mid+u,d*side,y)
   const viewWater=water&&((coast&&side<0&&i>=17&&i<=40)||(bay&&side>0&&i>=24&&i<37)||(id==='interlagos'&&side<0&&i>=26&&i<=40))
   const skyline=city||id==='interlagos'
   const stand=pits||i%13===6
   if(!above&&!under&&!tunnel){
    const y=10+(i%3)*.85
    pole(props,m(0,10.66,0),m(0,10.66,y),.118,metal)
    pole(props,m(0,10.66,y),m(0,7.17,y),.114,metal)
    pole(props,m(0,10.66,y-2),m(0,8.65,y),.078,metal)
    for(let row=0;row<2;row++)for(let col=0;col<5;col++){
      const x=6.33+col*.64,z=y+.57*row
      props.quad(m(-.4,x,z),m(-.4,x+.58,z),m(-.05,x+.58,z+.48),m(-.05,x,z+.48),white)
    }
    const lamp=m(-.53,7.88,y+.47)
    lamps.push(lamp.x,lamp.y,lamp.z,14,lamp.x,lamp.y,lamp.z,.63)
    if(stand&&turn<.0105){
      const len=sector*.49,start=mid-len,stop=mid+len
      const pit=pits&&side===v.pit[2]
      strip(props,start,stop,side*13,-4,side*13,2.2,0x384759)
      strip(props,start,stop,side*13,2.2,side*26,11,0x677987)
      if(!pit)print.quad(m(-len,12.94,2.24),m(len,12.94,2.24),m(len,25.95,11.14),m(-len,25.95,11.14),white,0,1,.596,.716)
      const hi=pit?10.4:14.6
      if(pit){
       strip(props,start,stop,side*14,.4,side*14,hi,0x14283f)
       for(let r=0;r<3;r++){
        strip(props,start,stop,side*13.84,3+r*2.36,side*13.84,3.38+r*2.36,0x9dccda)
        strip(props,start,stop,side*13.8,3.18+r*2.36,side*13.8,3.36+r*2.36,white)
       }
      }
      for(let k=0;k<7;k++){
        const u=len*(2*k/7-1)
        pole(props,m(u,pit?13.67:24,0),m(u,pit?13.67:24,hi),.13,metal)
        pole(props,m(u,24,10),m(u,11.66,hi),.11,metal)
      }
      strip(props,start,stop,side*26,hi-1.3,side*11.5,hi,0x2a384b)
      strip(props,start,stop,side*11.5,hi,side*11.5,hi+.75,accent)
      strip(props,start,stop,side*11.49,hi-.15,side*11.49,hi-.02,ice)
      for(let k=0;k<6;k++){
       const u=len*(k/3-.93)
       pole(props,m(u,13,hi),m(u,13,hi+3.25),.034,white)
       props.quad(m(u,13,hi+2),m(u+2,13,hi+2),m(u+2,13,hi+3.24),m(u,13,hi+3.23),k%2?white:accent)
      }
    }
   }
   if(!tunnel&&!above&&!under&&!viewWater&&!city){
    for(let k=0;k<4;k++){
     const t=(k-1.5)*sector/4,dist=11.33+rnd()*.73
     const u=(k%2)*.5,h=1.53+.64*rnd()
     print.quad(m(t-sector/8,dist,-.14),m(t+sector/8,dist,-.14),m(t+sector/8,dist,h),m(t-sector/8,dist,h),white,u,u+.5,.127,.248)
    }
    const near=stand?34:id==='silverstone'?54:18
    for(let k=0;k<11;k++){
     const t=(rnd()-.5)*sector,d=near+rnd()*28
     const p=m(t,d,-1.2)
     if(!clear(p.x,p.z,17))continue
     const h=(id==='spa'?15:8)*(1+rnd()*.9),w=h*.56
     const u=(k%4)*.25
     const theta=k%2?t*.3:route.yaw(mid)+.5
     const dx=w*Math.cos(theta),dz=w*Math.sin(theta)
     const left=V(p.x-dx,p.y,p.z-dz),right=V(p.x+dx,p.y,p.z+dz)
     if(!clear(left.x,left.z,13)||!clear(right.x,right.z,13))continue
     const topL=V(left.x,p.y+h,left.z),topR=V(right.x,p.y+h,right.z)
     print.quad(left,right,topR,topL,rnd()>.25?white:0xcee4e5,u+.003,u+.247,.253,.592)
    }
    const slope=id==='spa'?43:id==='suzuka'?33:15
    const hill=m(0,85,rnd()*slope+7)
    if(clear(hill.x,hill.z,52)){
     const rim=(j,h,r)=>V(hill.x+Math.cos(TAU*j/10)*r,h,hill.z+Math.sin(TAU*j/10)*r)
     const baseColor=id==='spa'?0x316750:id==='interlagos'?0x658344:0x6a9746
     for(let k=0;k<10;k++){
      const color=darken(baseColor,.78+.21*Math.cos(k*TAU/10))
      const a=rim(k,hill.y,9),b=rim(k+1,hill.y,9)
      land.quad(rim(k,groundY,40),rim(k+1,groundY,40),b,a,color)
      land.quad(a,b,hill,hill,baseColor)
     }
    }
   }
   if(!tunnel&&!above&&!under&&skyline&&!viewWater){
    for(let k=0;k<(bay?7:5);k++){
      const offset=sector*(rnd()-.5),d=(stand?40:25)+(k===0?0:rnd()*93)
      const p=m(offset,d,-2),size=6+rnd()*8
      if(!clear(p.x,p.z,15+size*1.44))continue
      const roof=coast?11+rnd()*28:bay?19+rnd()*79:12+rnd()*33
      const tone=coast?(k%2?0xffc5a5:0xe9d6b9):bay?(k%2?0x81c3fc:0xfb73f5):0x99bdd4
      const y=groundY+p.y*.13,h=roof+p.y-y
      solid(glass,p.x,y,p.z,size,h,size,tone,true)
      const cap=bay?(k%2?0x2dfaff:0xff4e9b):coast?0xffd3c0:0xeeeae6
      solid(props,p.x,roof+p.y,p.z,size+.15,.36,size+.15,cap)
      if(coast){
       for(let j=0;j<roof-1;j+=3.4)solid(props,p.x,p.y+j,p.z,size+.69,.34,size+.72,tone)
      }else if(bay){
       solid(props,p.x+size,p.y,p.z+size,.28,roof,.28,cap)
       solid(props,p.x-size,p.y,p.z-size,.28,roof,.28,cap)
       if(k%2===0)solid(glass,p.x,p.y+roof,p.z,size*.67,roof*.18,size*.67,tone,true)
      }
    }
   }
   if(viewWater&&!tunnel){
     for(let n=0;n<4;n++){
       const p=m((n/4-.5)*sector,24+rnd()*12,0),y=groundY+.18
       if(!clear(p.x,p.z,21))continue
       // White stepped yacht hulls and polished decks below the seawall.
       const h=(coast?1.1:.68)*(.74+rnd()*.77)
       solid(props,p.x,y,p.z,2.47*h,1.74*h,5.62*h,0xd9e8f4)
       solid(props,p.x,y+1.74*h,p.z,2.24*h,.81*h,4.15*h,0x174463)
       solid(props,p.x,y+2.55*h,p.z,2.34*h,.27*h,4.52*h,white)
       solid(props,p.x,y+2.82*h,p.z,1.58*h,1.06*h,2.73*h,white)
       pole(props,V(p.x,y,p.z),V(p.x,y+7*h,p.z),.06,ice)
     }
   }
   if(!tunnel&&!above&&!under&&i%7===3&&side<0){
    for(let k=0;k<3;k++){
     const a=mid+k*21
     pole(props,pt(a,-10.7,0),pt(a,-10.7,3.34),.056,metal)
     icon(print,pt(a,-11.7,2),pt(a,-9.7,2),pt(a,-9.7,3.23),pt(a,-11.7,3.23),9+k)
    }
   }
  }
  if(!tunnel&&!above&&!under&&(i===1||i===16||i===32||zone&&i>1&&i%3===0||i===46)){
    let n=zone?7:i===46?8:i===16?5:i===32?6:2
    if(i===1)n=2
    const q=(x,y)=>pt(mid,x,y)
    for(const side of [1,-1]){
     pole(props,q(side*10.4,0),q(side*10.4,8.7),.19,metal)
     for(let k=0;k<9;k++)pole(props,q(side*10.6,k),q(side*9.96,k+1),.054,ice)
    }
    props.quad(q(-10.5,5.95),q(10.5,5.95),q(10.5,8.68),q(-10.5,8.68),black)
    const mark=(x,y)=>pt(mid-.08,x,y)
    icon(print,mark(-10.32,6.03),mark(10.32,6.03),mark(10.32,8.58),mark(-10.32,8.58),n)
    if(i===1){
     const palette={
      monaco:[0xf54138,0xffffff,0xf54138],monza:[0x12ba69,white,0xe31524],spa:[0x242427,0xffd21f,0xed2841],
      suzuka:[white,0xf91a28,white],singapore:[0xf7314a,white,0xf7314a],
      silverstone:[0x153e86,0xfe3145,white],interlagos:[0x00ae54,0xffdd21,0x2963ce]
     }[id]
     for(let k=0;k<3;k++)props.quad(q(-10.5+k*7,8.66),q(-3.5+k*7,8.66),q(-3.5+k*7,8.93),q(-10.5+k*7,8.93),palette[k])
    }
  }
  if(i===2&&(bay||id==='suzuka')){
    const p=pt(mid,-54,31)
    wheel(props,p,28,accent)
  }
  if((i===3||i===28)&&bay){
    const c=pt(mid,83,41)
    for(let k=-1;k<=1;k++){
      const p=V(c.x+k*26,groundY,c.z)
      if(clear(p.x,p.z,26))solid(glass,p.x,groundY,p.z,8,57,8,0x71bbfc,true)
    }
    if(clear(c.x,c.z,40)){
     solid(props,c.x,groundY+57,c.z,48,3.41,12,0x3c76a5)
     solid(props,c.x,groundY+60,c.z,48,.52,13,accent)
     solid(props,c.x,groundY+60.5,c.z,43,.39,12,0xffcb9a)
    }
  }
  if((i===0||i===20)&&id==='silverstone'){
    const a=pt(mid-22,12.3,11),b=pt(mid+54,13,24),d=pt(mid-26,43,11)
    const e=pt(mid+44,35,15)
    props.quad(a,b,e,d,0xc5f4ff)
    props.quad(a,b,pt(mid+30,17,13),pt(mid-22,17,11),0x2375d3)
  }
  if(i===2||i===22||i===40){
   const p=pt(mid,34,0)
   if(clear(p.x,p.z,21)){
    const tower=id==='spa'?44:26
    for(let j=0;j<9;j++){
     solid(props,p.x,p.y+tower*j/9,p.z,1.1,tower/9,1.1,j%2?white:accent)
    }
    if(id==='silverstone'||id==='monza'){
     solid(props,p.x,p.y+tower-5,p.z,5.65,1.15,5.65,metal)
     solid(props,p.x,p.y+tower-4,p.z,5.42,3.9,5.42,0x2c4861)
     solid(props,p.x,p.y+tower,p.z,6.1,.75,6.1,white)
    }
    pole(props,V(p.x,p.y+tower,p.z),V(p.x,p.y+tower+5,p.z),.12,0xff3851)
    solid(props,p.x,p.y+tower+5,p.z,.49,.78,.49,0xff154d)
   }
  }
  const details=new T.Group();body.add(details)
  body.add(road.mesh(rm),walls.mesh(barrier))
  if(land.indices.length)body.add(land.mesh(flora))
  const size=props.indices.length+glass.indices.length+print.indices.length
  if(props.indices.length)details.add(props.mesh(paint))
  if(glass.indices.length)details.add(glass.mesh(buildings))
  if(print.indices.length)details.add(print.mesh(art))
  sectors.push({body,mid,pivot,details,size})
 }
 // An inexpensive distant silhouette ring follows the camera's track position.
 const ranges=new Batch()
 const high=id==='spa'?71:id==='suzuka'?55:id==='interlagos'?38:16
 for(let i=0;i<96;i++){
   const a=TAU*i/96,b=TAU*(i+1)/96
   const ridge=k=>high*(.49+.19*Math.cos(k*6)+.13*Math.sin(k*4.0)+Math.sin(k*14)*.18)
   const ring=(k,h)=>V(Math.cos(k)*168,h,Math.sin(k)*168)
   ranges.quad(ring(a,-54),ring(b,-54),ring(b,ridge(b)),ring(a,ridge(a)),id==='spa'?0x2c5a61:0x578993)
 }
 const mountain=ranges.mesh(flora)
 scene.add(mountain)
 const glows=glowLayer(scene,lamps,radial)
 let stageN=1
 function stage(p){
   stageN=p
   const night=p<=8,sunset=p===9
   paint.color.set(night?0xe2eaff:sunset?0xffd7ab:0xffffff)
   barrier.color.copy(paint.color)
   flora.color.set(night?0x56739d:sunset?0xffbf82:0xffffff)
   base.material.color.set(water?(night?0x102343:0x318eb2):night?0x162538:grass)
   art.color.set(night?0xc5d0ff:sunset?0xffd498:0xffffff)
   buildings.color.set(night?0xffffff:sunset?0xffb382:0xb8d6e0)
   glows.visible=p<=7
   mountain.visible=p<=14&&!bay
 }
 function clip(s,distance,level=distance<=210?0:distance<=275?1:2){
  const origin=route.write(mountain.position,s,0,-5)
  const limit=distance+sector*.64+31,max=level===0?21500:level===1?46000:72000
  for(let i=0;i<N;i++){
   const chunk=sectors[i]
   const range=wrap(chunk.mid-s+L*.5,L)-L*.5
   const dx=origin.x-chunk.pivot.x,dz=origin.z-chunk.pivot.z
   const nearby=level===0?107:level===1?148:193
   const show=Math.abs(range)<limit||dx*dx+dz*dz<nearby*nearby
   chunk.body.visible=show
   chunk.details.visible=show&&stageN<=14&&chunk.size<=max
  }
 }
 return {clip,stage,tick(p,time,q){glows.visible=p<=7&&q.floodlights!==false}}
}

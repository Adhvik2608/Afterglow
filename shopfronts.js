// Retail elevations share one small page and one pool, including the projecting
// shop signs, fabric awnings, palms, menus, street posters and hanging bulbs.
import * as T from 'three'
import {brands,hues} from './addresses.js'
import {seeded} from './circuit.js'
const {PI,cos,sin}=Math
const w=1024,h=640
const titles=[...brands,'Vesper Collection','Aurelia Resort']
const accents=[...hues,'#fbca74','#82e8c3']
const short=['CASA','CAFÉ','RIVA','RACE','MART','PARK','AUTO','STAY']
const sub=['P R I V A T E   /   S T A Y','E S P R E S S O   B A R','S T R E E T W E A R','M O T O R   W O R K S','O P E N   2 4 H','P U B L I C   P A R K','S H O W R O O M','L A G O O N   L O U N G E']
function page(){
 const canvas=document.createElement('canvas')
 canvas.width=w;canvas.height=h
 const c=canvas.getContext('2d'),patches={},r=seeded(679)
 function patch(key,x,y,a,b){
   c.restore();c.save();c.translate(x,y);c.beginPath();c.rect(0,0,a,b);c.clip()
   patches[key]=[(x+1)/w,1-(y+b-1)/h,(a-2)/w,(b-2)/h]
 }
 function rect(x,y,a,b,color){c.fillStyle=color;c.fillRect(x,y,a,b)}
 function oval(x,y,a,b,color,angle=0){
   c.fillStyle=color;c.beginPath();c.ellipse(x,y,a,b,angle,0,2*PI);c.fill()
 }
 function word(x,y,size,label,col,width,font='bold'){
   c.textAlign='center';c.fillStyle=col;c.font=font+' '+size+'px Arial'
   c.fillText(label,x,y,width)
 }
 function fade(x,y,a,b,col){
   const g=c.createLinearGradient(0,y,0,y+b)
   col.forEach((k,i)=>g.addColorStop(i/(col.length-1),k));rect(x,y,a,b,g)
 }
 function neon(col,blur=6){c.shadowColor=col;c.shadowBlur=blur}
 const cream='#ffe9bc',dark='#101823'
 c.save()
 for(let i=0;i<8;i++){
   const ink=accents[i]
   patch('brand'+i,i%4*256,(i>>2)*64,256,64)
   fade(0,0,256,64,['#2c3546','#111722','#090f18'])
   rect(0,3,256,2,ink);rect(0,58,256,2,ink)
   neon(ink)
   word(128,36,31,titles[i].toUpperCase(),ink,232,'italic 900')
   c.shadowBlur=0;word(128,51,9,sub[i],'#fff',223)
   patch('crest'+i,i*128,384,128,128)
   oval(64,64,63,63,dark);oval(64,64,60,60,ink);oval(64,64,56,56,'#151b25')
   neon(ink);word(64,79,39,short[i],ink,105,'italic 900')
   word(64,42,16,'★',cream,22);rect(42,92,44,2,cream)
   patch('window'+i,i%4*256,128+(i>>2)*128,256,128)
   fade(0,0,256,128,['#171721',i===1?'#b87548':'#725c59','#887260','#181421'])
   for(let x=0;x<256;x+=10){
    rect(x,0,1,108,'#190b1148');rect(x+1,0,1,108,'#ffd9bb26')
   }
   for(let x of [18,89,167,227]){
    rect(x,0,1,24,dark)
    oval(x,24,10,4,dark);neon('#ffb65c',12);oval(x,26,8,2,cream)
    fade(x-25,28,50,42,['#ffd57d52','#ffde9520','#ffc67200']);c.shadowBlur=0
   }
   if(i===0||i===7){
    // Drapes, console, tall reading lamp and a framed coastal print.
    for(let x of [0,202])for(let t=0;t<58;t+=6){
     rect(x+t,0,7,128,t%4?'#392731':'#77454a')
    }
    rect(93,31,66,42,cream);fade(95,33,62,38,['#224862','#e7b882','#4d8996']);oval(144,49,5,5,cream)
    rect(57,87,133,7,'#4e3230');rect(70,80,72,6,'#ce9b72')
    rect(168,52,2,44,'#1b1215');neon('#fcad55',10);rect(157,48,25,14,cream)
   }else if(i===1||i===4){
    // Coffee menu, roasting tins, or produce shelving for the market.
    for(let y of [49,64,80]){
     for(let x=6;x<245;x+=9){
      const height=5+r()*9
      rect(x,y-height,7,height,[cream,'#be6a31','#d8a773','#ab4230','#687c5b'][r()*5|0])
      rect(x,y-height,7,2,dark);rect(x+1,y-height*.5,5,2,'#fff8de')
     }
     rect(0,y,256,3,'#493431');rect(0,y,256,1,cream)
    }
    rect(68,30,112,51,'#c59570');rect(70,32,108,47,'#192527')
    word(124,47,14,i===1?'FRESH BREW':'FRESH DAILY',cream,92)
    for(let j=0;j<3;j++){
     rect(78,54+j*7,48+r()*20,2,'#f4e3c9ca');rect(154,54+j*7,16,2,'#f4e3c9')
    }
    if(i===1){
     fade(9,71,50,26,['#a7a8aa','#1f2634','#c2b3a4']);rect(16,81,35,12,dark)
     for(let x=72;x<213;x+=14){rect(x,87,8,11,cream);rect(x-1,85,10,3,'#403233')}
    }else for(let x=40;x<215;x+=8)oval(x,91,5,5,x%3?'#e69c29':'#c23219')
    rect(0,98,256,4,cream);rect(0,102,256,24,'#38252b')
    for(let x=3;x<254;x+=4)rect(x,102,1,24,'#c08656')
   }else if(i===5){
    // Espresso bar and pastry case in the cafe's second display bay.
    for(let x=9;x<248;x+=16){
     rect(x,34,12,19,'#4c251b');rect(x,34,12,3,'#bb854e')
     rect(x+3,41,6,9,cream);rect(x+4,41,4,2,'#563122')
    }
    rect(0,53,256,4,'#322127');rect(0,56,256,1,cream)
    fade(22,64,67,28,['#d8bfa3','#61504a','#302327']);rect(31,73,51,17,dark)
    for(let x=27;x<88;x+=10){rect(x,59,7,5,cream);rect(x+1,61,5,1,'#d8bf8e')}
    for(let x of [38,55,72]){rect(x,74,3,10,'#b2a789');rect(x-2,85,8,5,cream)}
    rect(115,61,117,31,'#150e1c')
    for(let y of [74,89]){
      for(let x=124;x<229;x+=13){
       oval(x,y-4,6,4,y===74?'#d79864':'#bc7548')
       oval(x-2,y-6,3,1,'#ffe0a2')
      }
      rect(115,y,117,2,cream)
    }
    fade(115,60,117,32,['#ffd08870','#72626838','#25173222'])
    rect(0,92,256,4,cream);rect(0,96,256,32,'#321b17')
    for(let x=0;x<256;x+=4)rect(x,97,1,31,'#b78a65')
   }else if(i===2){
    rect(0,35,256,2,'#140d17')
    for(let j=0;j<21;j++){
      const x=9+j*12
      rect(x,36,1,6,cream)
      const col=['#693540','#ef914a','#3d5f77','#e0c7a1','#304454'][j%5]
      rect(x-6,42,14,42+r()*9,col);rect(x-7,42,3,36,'#20192355')
    }
    for(const x of [64,194]){
     oval(x,37,9,13,'#e8c6ab')
     rect(x-4,48,8,8,'#bd8c76')
     rect(x-12,72,24,49,'#242938');rect(x-1,95,2,25,'#171822')
     oval(x,63,18,13,x>100?'#ffa242':'#9be6e4')
     rect(x-15,61,31,25,x>100?'#ffa242':'#9be6e4')
     word(x,71,9,'AG',dark,20)
    }
   }else{
    for(let x of [29,92,156,220]){
     oval(x,64,30,30,dark);oval(x,64,22,22,'#d0bfa6');oval(x,64,20,20,dark)
     for(let j=0;j<7;j++){
       const a=j*2*PI/7
       oval(x+9*cos(a),64+9*sin(a),10,2,'#adb4be',a)
     }
     oval(x,64,4,4,ink)
    }
    rect(0,94,256,5,'#171321');rect(0,97,256,2,ink)
   }
   c.shadowBlur=0
   fade(0,0,256,128,['#0914229c','#233b500f','#101a3038','#0a142ae8'])
 }
 for(let i=0;i<4;i++){
   patch('awning'+i,i*128,512,128,128)
   for(let x=0;x<128;x+=8){
     rect(x,0,8,128,x%16?['#b54330','#087d78','#275a82','#d08335'][i]:'#e4d6ba')
     rect(x,0,1,128,'#160e1251')
   }
   fade(0,0,128,128,['#12162677','#14132602','#1d172847'])
   for(let x=0;x<128;x+=16){
    rect(x+2,0,1,127,'#ffffff68');rect(x+14,0,1,127,'#18131e52')
   }
   for(let y=3;y<128;y+=4)rect(0,y,128,.6,'#29140f35')
   rect(0,114,128,3,'#27161f92');rect(0,118,128,2,'#ffeed1')
   rect(0,123,128,4,'#ecd8aa')
 }
 patch('menu',512,512,84,128)
 rect(0,0,84,128,'#b98957');rect(4,4,76,120,'#112627')
 word(42,26,16,'EMBER',cream,64,'italic 900')
 word(42,46,13,'coffee',cream,64,'italic')
 for(let j=0;j<3;j++)word(42,70+j*16,10,['Espresso','Flat White','Cold Brew'][j],cream,69)
 patch('shrub',596,512,174,128)
 for(let i=0;i<79;i++){
   const a=r()*2.54-1.27,l=36+r()*66
   const x=87+sin(a)*l*.74,y=125-cos(a)*l
   oval(x,y,r()*5+2,r()*17+7,['#20534c','#587946','#5d985f','#b1bb68'][i%4],a)
 }
 patch('open',770,512,128,64)
 rect(0,0,128,64,dark);neon('#ff5132');word(64,47,41,'OPEN','#ff8668',114)
 patch('lamp',898,512,126,128)
 const halo=c.createRadialGradient(63,64,0,63,64,61)
 halo.addColorStop(0,'#fff');halo.addColorStop(.26,'#ffefbb');halo.addColorStop(.29,'#ffcc785d');halo.addColorStop(1,'#ffcc7800')
 rect(0,0,126,128,halo)
 patch('wire',770,576,12,64);rect(0,0,12,64,'#181d27')
 for(let k=0;k<2;k++){
   patch('poster'+k,782+k*58,576,58,64)
   fade(0,0,58,64,k?['#002946','#016782','#03a6bd']:['#301048','#85253b','#e65627'])
   oval(31,27,15,15,k?'#b0f8fc':'#ffcc78')
   for(let j=0;j<9;j++)rect(0,23+j*2.6,58,.69+j*.13,k?'#047893':'#952234')
   rect(0,0,58,10,dark);rect(0,45,58,19,dark)
   word(29,8,8,k?'VESPER BAY':'AFTERGLOW',cream,53)
   word(29,57,12,k?'SURF':'LIVE',cream,48,'italic 900')
 }
 c.restore()
 const map=new T.CanvasTexture(canvas)
 map.colorSpace=T.SRGBColorSpace;map.anisotropy=2
 return {patches,map}
}
export function shopArt(scene){
 const {map,patches}=page()
 const mat=new T.MeshBasicMaterial({map,side:T.DoubleSide,alphaTest:.29})
 const g=new T.PlaneGeometry(1,1),mesh=new T.InstancedMesh(g,mat,768)
 const slot=new T.InstancedBufferAttribute(new Float32Array(mesh.count*4),4)
 const matrix=new T.Matrix4(),rot=new T.Quaternion(),euler=new T.Euler(),pos=new T.Vector3(),scale=new T.Vector3()
 g.setAttribute('tile',slot)
 mat.onBeforeCompile=shader=>{
   shader.vertexShader='attribute vec4 tile; varying vec2 backUv;\n'+shader.vertexShader.replace('#include <uv_vertex>',`
     #include <uv_vertex>
     vMapUv=tile.xy+tile.zw*uv;
     backUv=tile.xy+tile.zw*vec2(1.-uv.x,uv.y);
   `)
   shader.fragmentShader='varying vec2 backUv;\n'+shader.fragmentShader.replace('#include <map_fragment>',
     'diffuseColor*=texture2D(map,gl_FrontFacing?vMapUv:backUv);')
 }
 mesh.frustumCulled=false;scene.add(mesh);mesh.count=0
 function place(id,x,y,z,width,height,yaw=-PI/2,tilt=0,roll=0){
   const n=mesh.count++,a=patches[id]
   if(n>=slot.count)throw Error('Shop decoration pool overflow')
   slot.setXYZW(n,...a)
   rot.setFromEuler(euler.set(tilt,yaw,roll,'YXZ'))
   mesh.setMatrixAt(n,matrix.compose(pos.set(x,y,z),rot,scale.set(width,height,1)))
 }
 function festival(box,glow){
   // Posters under glass at pavement level, mounted clear of all addresses.
   for(const s of [-1,1])for(const z of [36,56,78,101]){
     const x=12.18*s,k=(z===36||z===78)===(s>0)?0:1
     if(z===36||z===78){
       box(x,.41,z,.75,.53,3.68,0x3e4951)
       box(x,.68,z,.82,.08,3.77,0x916341)
       glow(x-.38*s,.6,z,.026,.032,3.58,0xffcc89)
       for(let j=-1;j<=1;j++){
         place('shrub',x,1.23,z+j*1.1,1.55,1.25,-PI*.5)
         place('shrub',x,1.23,z+j*1.1,1.16,1.25,0)
       }
     }else{
       box(x,.48,z,.4,.72,.35,0x394450)
       box(x,1.72,z,1.1,1.55,.23,0x16223a)
       for(const d of [-1,1])place('poster'+k,x,1.74,z+.118*d,1.02,1.37,d===1?0:PI)
       glow(x,2.46,z,1.06,.043,.286,k?0x99f6fb:0xff955a)
     }
   }
   // Two cross-street catenaries, high enough for delivery traffic.
   for(const z of [30,52]){
     const height=x=>7.7+.016*x*x
     for(let j=-3;j<30;j++){
       const x=(j-13)*1.025,y=height(x)
       place('wire',x+.5125,(y+height(x+1.025))*.5,z,1.13,.032,0,0,Math.atan2(height(x+1.025)-y,1.025))
       place('wire',x,y-.081,z,.035,.18,0)
       place('lamp',x,y-.16,z,.57,.62,0)
     }
   }
 }
 return {map,mesh,place,festival,finish(){slot.needsUpdate=mesh.instanceMatrix.needsUpdate=true;mesh.visible=!!mesh.count}}
}

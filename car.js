import {packed} from './gpu-packing.js'
// AFTERGLOW • open-wheel chassis. All dimensions are in metres.
import * as THREE from 'three';

const TAU=Math.PI*2, v=(x,y,z)=>new THREE.Vector3(x,y,z);
const black=0x11131b, rubber=0x262933, metal=0x9ba3ad, coal=0x070a0f;
function paintTexture(w,h,draw){
  const c=document.createElement('canvas');
  c.width=w; c.height=h; draw(c.getContext('2d'),w,h);
  const map=new THREE.CanvasTexture(c);
  map.colorSpace=THREE.SRGBColorSpace;
  map.anisotropy=4;
  return map;
}
function mark(c,x,y,w,h,t,color='#fff',slant=.20,font='Arial'){
  c.save();c.translate(x,y); c.fillStyle=color;
  c.transform(1,0,-slant,1,0,0);
  c.font='1000 160px '+font+', Arial, sans-serif';
  c.textBaseline='alphabetic'; c.textAlign='center'; c.lineJoin='round';
  const m=c.measureText(t);
  c.scale((w-h*slant)/(m.width+5),h/(m.actualBoundingBoxAscent+m.actualBoundingBoxDescent+7||127));
  c.lineWidth=5; c.strokeStyle=color;
  const b=(m.actualBoundingBoxAscent-m.actualBoundingBoxDescent)*.5;
  c.fillText(t,0,b); c.strokeText(t,0,b); c.restore();
}
function slashes(c,x,y,u,fill){
  c.save();c.translate(x,y); c.transform(1,0,-.34,1,0,0);
  c.fillStyle=fill;
  for(let i=0;i<3;i++)c.fillRect((i-1.35)*u*.29,-u*.5,u*.202,u);
  c.restore();
}
const atlases=new Map(), tyreAtlases=new Map();

function decalMap(color,accent,number,brand,hero){
  const key=[color,accent,number,brand,hero].join(',');
  if(atlases.has(key))return atlases.get(key);
  const map=paintTexture(hero?1024:512,hero?512:256,(c,w,h)=>{
    if(!hero){c.scale(.5,.5);w*=2;h*=2;}
    const hex='#'+new THREE.Color(color).getHexString(), a='#'+new THREE.Color(accent).getHexString();
    c.fillStyle='#0b0d13';c.fillRect(0,0,1024,160);
    c.fillStyle=hex;c.fillRect(0,0,w,11); c.fillRect(0,153,w,7);
    c.fillStyle='#20232b';
    for(let j=14;j<151;j+=5)for(let i=j%2?0:4;i<w;i+=8)c.fillRect(i,j,4,2);
    slashes(c,80,80,102,hex);
    mark(c,570,80,842,105,brand,'#fff',.25);
    c.fillStyle=a;c.fillRect(0,164,256,164);
    mark(c,128,246,204,137,String(number).padStart(2,'0'),'#11151d');
    mark(c,635,237,700,99,'V E S P E R','#fff');
    slashes(c,90,412,109,'#fff');
    mark(c,589,410,804,112,brand,a);
  });
  if(atlases.size>16)atlases.delete(atlases.keys().next().value);
  atlases.set(key,map);
  return map;
}

function tyreMap(hero){
  if(tyreAtlases.has(hero))return tyreAtlases.get(hero);
  const map=paintTexture(hero?1024:512,hero?1024:512,(c,w,h)=>{
    if(!hero){c.scale(.5,.5);w*=2;h*=2;}
    c.fillStyle='#15171e';c.fillRect(0,0,w,h);
    c.fillStyle='#1d2027'; c.fillRect(0,512,w,512);
    let seed=17;
    const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    for(let i=0;i<18000;i++){
      const s=12+Math.floor(random()*45);
      c.fillStyle='rgba('+s+','+(s+2)+','+(s+7)+',.6)';
      c.fillRect(random()*w,512+random()*505,2+random()*29,random()*2.5);
    }
    // Shallow sipes cut towards the shoulders on the wet-weather tyre.
    for(let y of [583,702,833,952]){
      c.fillStyle='#0b0d13'; c.fillRect(0,y,w,7);
      c.fillStyle='#34363e'; c.fillRect(0,y+8,w,2);
    }
    for(let i=0;i<36;i++){
      c.lineWidth=3; c.strokeStyle='#0d1016'; c.beginPath();
      c.moveTo(i*30,496); c.lineTo(i*30-14,676); c.lineTo(i*30-11,738); c.stroke();
      c.beginPath(); c.moveTo(i*30,1030); c.lineTo(i*30-14,843); c.lineTo(i*30-11,796); c.stroke();
    }
    c.translate(256,256);
    function ring(r,col,l=0){
      c.beginPath(); c.arc(0,0,r,0,TAU);
      if(l){c.lineWidth=l;c.strokeStyle=col;c.stroke()}
      else { c.fillStyle=col; c.fill() }
    }
    ring(255,'#171a22');ring(232,'#464851',1.5);ring(225,'#ee9c2e',5);
    ring(194,'#3d4148',3);ring(179,'#111318',5);ring(162,'#464954',5);
    ring(151,'#080a10');ring(147,'#252a30',4);ring(142,'#555964',4);
    ring(138,'#0c0e12');ring(111,'#393738');ring(100,'#151519');
    ring(95,hero?'#e54e1e':'#773529',7);
    for(let i=0;i<20;i++){
      c.rotate(TAU/20); c.fillStyle=i%2?'#2a2e33':'#171b23';
      c.fillRect(-6,24,12,115);c.fillStyle='#606368';c.fillRect(5,25,1,112);
    }
    ring(55,'#16181d');ring(39,'#11161d');ring(33,'#60666d',3);ring(22,'#21272c');ring(17,'#e9b956',3);
    for(let i=0;i<4;i++){
      c.rotate(TAU/4);
      let name=i%2?'V E S P E R':'A F T E R G L O W';
      const span=i%2?1:1.28;
      for(let j=0;j<name.length;j++){
        c.save();c.rotate(span*(j/(name.length-1)-.5));mark(c,0,-208,i%2?28:23,23,name[j],i%2?'#f3dcab':'#ffb02d',.1);
        c.restore();
      }
    }
  });
  tyreAtlases.set(hero,map);
  return map;
}

// A compact local geometry builder. Bake transformed parts into a small
// number of meshes, preserving vertex normals, materials, UVs and paint.
class Batch{
  constructor(){this.p=[]; this.i=[]; this.n=[]; this.u=[]; this.c=[]; this.tint=new THREE.Color()}
  flush(parent,material){
    if(!this.geometry){
      if(!this.p.length){material.dispose();return}
      const g=new THREE.BufferGeometry();
      for(const [k,a,d] of [['position',this.p,3],['normal',this.n,3],['uv',this.u,2],['color',this.c,3]])
        g.setAttribute(k,packed(k,a,d));
      g.setIndex(this.i);
      this.geometry=g;
      this.p=this.i=this.n=this.u=this.c=null;
    }
    const mesh=new THREE.Mesh(this.geometry,material);
    parent.add(mesh); return mesh;
  }
  pt(x,y,z,nx,ny,nz,col,u=0,v=0){
    const t=this.tint.set(col);
    this.p.push(x,y,z);this.n.push(nx,ny,nz);this.u.push(u,v);this.c.push(t.r,t.g,t.b);
  }
  put(g,col){
    const off=this.p.length/3, a=g.attributes;
    for(let i=0;i<a.position.count;i++)
      this.pt(a.position.getX(i),a.position.getY(i),a.position.getZ(i),a.normal.getX(i),a.normal.getY(i),a.normal.getZ(i),col,a.uv?.getX(i)||0,a.uv?.getY(i)||0);
    if(g.index)for(const n of g.index.array)this.i.push(n+off);
    else for(let i=0;i<a.position.count;i++)this.i.push(off+i);
    g.dispose();
  }
  box(col,x,y,z,w,h,d,rx=0,ry=0,rz=0){
    this.put(new THREE.BoxGeometry(w,h,d).rotateX(rx).rotateY(ry).rotateZ(rz).translate(x,y,z),col);
  }
  rod(col,a,b,r,seg=7,r2=r){
    const dir=v(...b).sub(v(...a)), mid=v(...b).add(v(...a)).multiplyScalar(.5);
    this.put(new THREE.CylinderGeometry(r2,r,dir.length(),seg)
      .applyQuaternion(new THREE.Quaternion().setFromUnitVectors(v(0,1,0),dir.normalize())).translate(...mid),col);
  }
  oval(col,x,y,z,w,h,d,seg=16){
    this.put(new THREE.SphereGeometry(1,seg,Math.floor(seg*.66)).scale(w,h,d).translate(x,y,z),col);
  }
  // Horizontal cross-sections with an adjustable superellipse profile.
  hull(col,sections,n=16,p=.65){
    const pos=[],ind=[],pow=a=>Math.sign(a)*Math.pow(Math.abs(a),p);
    for(let j=0;j<sections.length;j++){
      const [z,x,y,w,h]=sections[j];
      for(let i=0;i<n;i++){
        const t=TAU*i/n;
        pos.push(x+pow(Math.cos(t))*w,y+pow(Math.sin(t))*h,z);
        if(j>0){
          const k=j*n+i, b=j*n+(i+1)%n;
          ind.push(k-n,b-n,k,b-n,b,k);
        }
      }
    }
    for(let i=1,b=(sections.length-1)*n;i<n-1;i++)ind.push(0,i+1,i,b,b+i,b+i+1);
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setIndex(ind);
    g.computeVertexNormals();this.put(g,col);
  }
  quad(col,a,b,c,d,uv=[0,0,1,1]){
    const normal=v(...b).sub(v(...a)).cross(v(...d).sub(v(...a))).normalize();
    const k=this.p.length/3;
    const [u,l,h,t]=uv;
    this.pt(...a,...normal,col,u,l); this.pt(...b,...normal,col,h,l);
    this.pt(...c,...normal,col,h,t); this.pt(...d,...normal,col,u,t);
    this.i.push(k,k+1,k+2,k,k+2,k+3);
  }
}
const wheelTemplates=new Map(), chassisTemplates=new Map();
function wheelGeo(r,w,segs,fine){
  const key=[r,w,segs,fine].join(',');
  if(wheelTemplates.has(key))return wheelTemplates.get(key);
  const b=new Batch();
  const half=w/2;
  const prof=fine?[
    [-1,.004,0],[-1,.62,0],[-.99,.67,0],[-1,.71,0],[-1,.91,0],[-.98,.952,0],
    [-.91,.982,0],[-.82,.999,0],[-.82,.999,1],[-.67,1,1],[.67,1,1],[.82,.999,1],[.82,.999,0],[.91,.982,0],
    [.98,.952,0],[1,.91,0],[1,.71,0],[.99,.67,0],[1,.62,0],[1,.004,0]
  ]:[[-1,.005,0],[-1,.95,0],[-.81,1,0],[-.81,1,1],[.81,1,1],[.81,1,0],[1,.95,0],[1,.005,0]];
  for(let j=0;j<prof.length;j++){
    const [x,rad,tread]=prof[j], sx=Math.sign(x);
    const ns=(tread||rad>=.999)?(Math.abs(x)>.8?.13:0):rad>.975?.52:rad>.94?.89:1;
    const ny=Math.sqrt(1-ns*ns);
    for(let i=0;i<=segs;i++){
      const q=i/segs,c=Math.cos(q*TAU),s=Math.sin(q*TAU);
      b.pt(x*half,rad*r*c,rad*r*s,ns*sx,c*ny,s*ny,0xffffff,
        tread?q:.25-sx*.245*s*rad,tread?.25+x*.277:.75+.245*c*rad);
      if(i&&j){
        const k=j*(segs+1)+i;
        b.i.push(k-segs-2,k-segs-1,k,k-segs-2,k,k-1);
      }
    }
  }
  wheelTemplates.set(key,b);
  return b;
}

// Between visual stages the same chassis often receives several
// lighting and material treatments. Reuse buffers across those changes.
function chassis(color,accent,hero,aero,decals){
  const key=[color,accent,hero,aero,decals].join(',');
  if(chassisTemplates.has(key))return chassisTemplates.get(key);
  const detail=decals&&hero;
  const c=new Batch(),trim=new Batch(),label=new Batch(),led=new Batch(),marker=new Batch();
  const t=aero?(hero?16:12):8;
  const red=0xf93514;
  const paint=new THREE.Color(color), deep=paint.clone().multiplyScalar(.40).getHex();
  // Main monocoque and the tapered dorsal engine cover.
  if(aero){
    c.hull(color,[
      [-2.735,0,.212,.045,.020],[-2.68,0,.218,.100,.047],
      [-2.35,0,.272,.112,.077],[-1.83,0,.333,.152,.106],
      [-1.42,0,.352,.206,.199],[-1.09,0,.367,.248,.271],
      [-.71,0,.37,.305,.277],[-.49,0,.356,.352,.259],
      [-.14,0,.345,.372,.255],[.25,0,.343,.363,.274],
      [.45,0,.341,.345,.289],[.86,0,.313,.281,.244],
      [1.25,0,.277,.222,.199],[1.56,0,.263,.148,.176],[1.94,0,.28,.121,.13]
    ],t,.61);
    c.hull(color,[
      [.127,0,.670,.092,.133],[.190,0,.716,.163,.256],
      [.284,0,.747,.211,.333],[.37,0,.746,.207,.346],
      [.60,0,.707,.171,.314],[.927,0,.598,.121,.254],
      [1.28,0,.514,.088,.175],[1.57,0,.441,.073,.107],
      [1.91,0,.392,.078,.071],[2.068,0,.389,.065,.059]
    ],t,.91);
    trim.hull(black,[
      [.31,0,.990,.023,.036],[.50,0,1.01,.022,.056],
      [1.56,0,.729,.011,.202],[1.69,0,.605,.010,.153]
    ],8,.46);
    trim.hull(coal,[[.124,0,.902,.102,.105],[.16,0,.907,.130,.13],[.271,0,.932,.138,.127]],t,.83);
    trim.oval(black,0,.612,-.074,.268,.092,.459,hero?20:12);
    trim.oval(0x262730,0,.714,.034,.19,.094,.153,12);
    for(const s of [-1,1]){
      trim.rod(0x20222a,[s*.133,.716,.006],[s*.198,.68,-.187],.05);
      trim.rod(0x272a32,[s*.198,.68,-.187],[s*.105,.735,-.328],.043);
      c.oval(color,s*.106,.727,-.324,.046,.053,.045,10);
    }
    trim.box(black,0,.717,-.344,.221,.091,.055,.134);
    trim.hull(black,[[-2.741,0,.213,.047,.021],[-2.706,0,.216,.091,.044],[-2.433,0,.269,.072,.093],[-1.84,0,.367,.087,.083],
      [-1.44,0,.447,.099,.111],[-1.069,0,.533,.131,.11],[-.702,0,.563,.144,.096],[-.527,0,.598,.159,.036]],10,.86);
    if(decals){
      // Nose number, cockpit stripe and airbox camera.
      label.quad(0xffffff,[-.105,.658,-1.06],[.105,.658,-1.06],[.093,.562,-1.485],[-.093,.562,-1.485],[.002,.363,.247,.676]);
      trim.box(coal,0,1.105,.292,.339,.049,.084);
      trim.box(0xf2fd6d,0,1.124,.301,.303,.027,.075);
      trim.box(black,0,1.055,.349,.097,.10,.182);
      if(hero){
        trim.rod(black,[0,.652,-.807],[0,.809,-.821],.006);
        trim.rod(0xc8cbd8,[0,.663,-.907],[0,.774,-.906],.005);
      }
    }
    if(detail){
      // Tapered black chevrons flank the spine, with painted borders.
      for(let s of [-1,1]){
        // Decals on the triangular tailfin and the colored intake shell.
        label.quad(0xffffff,[s*.023,.796,1.14],[s*.018,.739,1.445],[s*.018,.911,1.445],[s*.023,.937,1.14],
          s<0?[.002,.363,.247,.676]:[.247,.363,.002,.676]);
        const panel=[[.336,.216,.805],[.60,.183,.742],[.927,.13,.626],[1.28,.105,.539]];
        const pt=(j,off)=>[s*(panel[j][1]+.001),panel[j][2]+off,panel[j][0]];
        for(let k=0;k<3;k++){
          trim.quad(black,pt(k,-.092),pt(k+1,-.092),pt(k+1,.054),pt(k,.054));
          trim.quad(accent,pt(k,.054),pt(k+1,.054),pt(k+1,.070),pt(k,.070));
          const u=i=>s<0?.018+i*.322:.984-i*.322;
          const badge=(j,y)=>{const p=pt(j,y);p[0]+=s*.002;return p};
          label.quad(0xffffff,badge(k,-.085),badge(k+1,-.085),badge(k+1,.048),badge(k,.048),
             [u(k),.071,u(k+1),.312]);
        }
        trim.rod(black,[.107*s,.337,-2.31],[.104*s,.436,-1.83],.012,6);
        trim.rod(accent,[.121*s,.333,-2.31],[.117*s,.435,-1.83],.005,6);
        trim.rod(black,[.104*s,.436,-1.83],[.145*s,.645,-1.09],.018,6);
        trim.rod(accent,[.117*s,.435,-1.83],[.163*s,.631,-1.09],.006,6);
      }
    }
    // Safety halo, helmet, reflective visor.
    const helmet=hero?0xffc522:accent;
    c.oval(helmet,0,.789,-.063,.140,.155,.158,hero?22:12);
    trim.oval(0x082333,0,.823,-.106,.142,.067,.143,hero?20:12);
    if(detail){
      c.box(0x07e0d0,0,.95,-.072,.05,.019,.1);
      c.oval(0x11c0bf,0,.765,-.061,.146,.023,.161);
      c.oval(0x162533,0,.739,-.052,.146,.016,.162);
      trim.oval(0x6ff5ff,.024,.855,-.136,.11,.009,.107);
      trim.rod(black,[-.03,.733,-.183],[.04,.733,-.183],.013);
    }
    trim.rod(black,[0,.671,-.576],[0,.843,-.479],.022,8,.028);
    for(let s of [-1,1]){
      let last=[0,.843,-.479];
      for(const q of [[.13,.841,-.446],[.223,.835,-.331],[.262,.834,-.16],[.247,.831,.028],[.203,.812,.116],[.179,.693,.187]]){
        const p=[q[0]*s,q[1],q[2]];
        trim.rod(black,last,p,.024,hero?9:6); last=p;
      }
      trim.rod(black,[.286*s,.614,-.473],[.515*s,.674,-.456],.016);
      trim.rod(black,[.38*s,.564,-.418],[.493*s,.674,-.457],.013);
      c.box(color,.537*s,.69,-.470,.169,.064,.098,.05,s*-.15);
      trim.box(metal,.536*s,.692,-.42,.145,.047,.012,0,s*-.15);
    }
  }else{
    c.box(color,0,.283,-1.24,.497,.383,1.904);
    c.box(color,0,.337,.29,1.255,.477,2.245);
    c.box(color,0,.335,1.411,.566,.438,1.252);
    c.box(color,0,.186,-2.284,.27,.169,.62);
    trim.box(black,0,.561,-.088,.485,.088,.801);
    c.box(0xffdc54,0,.683,-.097,.265,.214,.292);
    trim.box(black,0,.691,-.138,.278,.081,.278);
    c.box(color,0,.709,.557,.317,.487,.58);
  }
  // Floor, sidepod undercuts, suspension links, leading flap and footplate.
  trim.box(black,0,.074,.191,1.51,.064,2.531);
  for(let s of [-1,1]){
    if(aero){
      const pods=[
        [-.485,.511*s,.468,.168,.059],[-.416,.503*s,.446,.233,.107],
        [-.267,.497*s,.430,.282,.158],[-.09,.488*s,.416,.317,.171],
        [.108,.478*s,.401,.337,.170],[.429,.456*s,.365,.333,.179],
        [.702,.44*s,.315,.304,.172],[.996,.395*s,.262,.268,.161],
        [1.217,.338*s,.227,.211,.139],[1.43,.275*s,.223,.163,.114],
        [1.72,.19*s,.235,.135,.109],[1.82,.178*s,.224,.09,.082]
      ];
      c.hull(color,pods,t,.65);
      trim.hull(black,[[-.492,s*.508,.464,.166,.064],[-.446,s*.516,.433,.202,.088],[-.392,s*.52,.402,.205,.106]],t,.54);
      trim.hull(black,[[-.408,.476*s,.155,.231,.074],[.127,.515*s,.172,.247,.112],[.681,.478*s,.153,.245,.082],[1.204,.414*s,.129,.198,.045]],10,.59);
      trim.box(black,.789*s,.081,.153,.063,.05,2.218);
      c.box(color,.826*s,.094,.239,.014,.016,1.90);
      trim.rod(black,[.753*s,.08,-.82],[.79*s,.221,-.56],.023);
      if(decals){
        // Project the livery onto the curved shoulder, including the
        // tapered tail. Interpolate along each planar facet of the pod.
        function podPt(j,angle,h=.002){
          const [z,x,y,w,b]=pods[j], p=a=>Math.sign(a)*Math.pow(Math.abs(a),.65);
          const u=angle*t/TAU, n=Math.floor(u), f=u-n;
          const vx=(1-f)*p(Math.cos(n*TAU/t))+f*p(Math.cos((n+1)*TAU/t));
          const vy=(1-f)*p(Math.sin(n*TAU/t))+f*p(Math.sin((n+1)*TAU/t));
          return [x+s*(w+h)*vx,y+(b+h)*vy,z];
        }
        for(let j=1;j<10;j++){
          const slant=j=>Math.pow(Math.max(0,(j-3)/7),1.61)*.825;
          const low=j=>-.72+slant(j)*1.91;
          const high=j=>.478+slant(j);
          const pt=(j,f,add)=>podPt(j,low(j)+(high(j)-low(j))*f+add,.0075);
          for(let k=0;k<6;k++)trim.quad(black,pt(j,k/6,0),pt(j+1,k/6,0),pt(j+1,(k+1)/6,0),pt(j,(k+1)/6,0));
          trim.quad(accent,pt(j,1,.002),pt(j+1,1,.002),pt(j+1,1,.107),pt(j,1,.107));
        }
        const face=(j,a)=>podPt(j,a,.013);
        for(let j=2;j<6;j++){
          const u=k=>s<0?.263+(k-2)*.182:.991-(k-2)*.182;
          label.quad(0xffffff,face(j,-.235),face(j+1,-.235),face(j+1,.209),face(j,.209),
            [u(j),.392,u(j+1),.666]);
        }
        if(detail){
          // Three diagonals on each shoulder read in the chase view.
          const slashPt=(j,a)=>podPt(j,1.54+s*a,.010);
          for(let i=0;i<3;i++){
            const a=(i-1)*.26;
            const at=(j,off)=>slashPt(j,a+off+(j-6)*.08);
            for(let j=5;j<=6;j++)
              trim.quad(accent,at(j,-.088),at(j,.088),at(j+1,.088),at(j+1,-.088));
          }
          // Carbon bargeboards and a pair of copper catches.
          for(let k=0;k<3;k++){
            trim.box(black,s*(.708+.038*k),.145+.02*k,-.422-.04*k,.015,.11+.039*k,.534,-.087,s*.018);
            trim.box(color,s*(.708+.038*k),.205+.04*k,-.422-.04*k,.015,.017,.526,-.087,s*.018);
          }
          // Slotted engine louvers and rear shell fasteners.
          for(let i=0;i<8;i++){
            const z=.133+.058*i;
            trim.box(black,(.419-.006*i)*s,.584-.011*i,z,.185,.009,.018,.02,s*-.28,s*-.054);
          }
          for(let i=0;i<5;i++)trim.box(metal,.828*s,.111,-.706+i*.374,.011,.009,.023);
        }
      }
    }
    for(let rear of [false,true]){
      const z=rear?1.74:-1.77, wheelX=(rear?.617:.697)*s, axle=rear?.08:.063;
      const linkage=(shade,h,xx,offset,dh,r)=>trim.rod(shade,[xx*s,h+dh,z+offset],[wheelX,h,z],r,hero?7:5);
      linkage(black,.269,axle,-.32,rear?-.066:-.012,.027);
      linkage(black,.269,axle,.325,-.041,.027);
      linkage(black,.441,axle,-.231,rear?-.026:-.094,.026);
      linkage(black,.441,axle,.29,rear?-.06:-.013,.026);
      if(aero){
        linkage(0x383e4a,.276,axle,-.089,rear?.172:.111,.019);
        trim.rod(0x303541,[axle*s,.351,z],[wheelX,.363,z],.032,8);
        if(detail){
          linkage(0x353939,.367,axle,.24,-.121,.013);
          trim.rod(metal,[.495*s,.365,z],[wheelX,.365,z],.041,9);
          trim.rod(metal,[.181*s,.23,z+.251],[wheelX,.318,z+.042],.011,6);
        }
      }
    }
    if(aero){
      trim.box(black,.993*s,.156,-2.447,.028,.23,.581,.063);
      c.box(color,.995*s,.264,-2.458,.029,.023,.548,.075);
      c.box(color,.101*s,.187,-2.448,.044,.174,.22,.32);
      for(let j=0;j<(detail?4:2);j++){
        const h=detail?j:2*j;
        const shade=h===0?black:h===2?deep:color;
        trim.box(shade,.51*s,.105+h*.038,-2.636+h*.104,.949-h*.045,.022,.202,-.227,-.052*s,s*(.041+h*.013));
        if(detail)trim.box(accent,.542*s,.135+h*.039,-2.543+h*.104,.849-h*.041,.013,.021,-.22,-.052*s,s*(.041+h*.013));
      }
    }else{
      trim.box(black,.473*s,.125,-2.532,.976,.107,.424,-.058);
      c.box(color,.942*s,.181,-2.544,.045,.26,.497);
    }
  }
  // Rear crash structure, split diffuser and transmission.
  trim.hull(black,[[1.30,0,.13,.475,.075],[1.77,0,.125,.514,.081],[2.13,0,.129,.546,.079],[2.369,0,.193,.555,.049]],10,.37);
  trim.hull(0x15181e,[[1.541,0,.271,.189,.128],[1.953,0,.312,.149,.144],[2.191,0,.314,.12,.114],[2.503,0,.29,.103,.13],[2.536,0,.29,.087,.11]],12,.49);
  if(decals){
    for(let i=-5;i<=5;i++){
      const x=i*.105;
      trim.box(black,x,.121,2.219,.018,.178,.443,-.121,i*.014);
      if(detail)trim.box(0x393d47,x,.145,2.438,.017,.15,.015,-.125);
    }
    trim.box(0x545460,0,.229,2.355,1.036,.014,.034,-.24);
    trim.rod(0x353642,[0,.478,1.675],[0,.527,2.254],.084,t,.089);
    trim.rod(0x010205,[0,.525,2.243],[0,.527,2.258],.078,t);
    for(let s of [-1,1]){
      trim.rod(black,[.363*s,.113,1.74],[.185*s,.36,2.114],.022);
      trim.rod(black,[.192*s,.201,2.21],[.527*s,.262,2.365],.019);
      trim.box(black,s*.335,.364,2.199,.491,.044,.178,-.4,0,s*.195);
      c.box(color,s*.333,.397,2.303,.499,.015,.022,-.4,0,s*.195);
      if(detail){
        trim.rod(0x555765,[.119*s,.41,1.869],[.124*s,.469,2.22],.035,10);
        trim.rod(0x0d0d0c,[.124*s,.469,2.22],[.124*s,.469,2.224],.028,10);
        for(let i=0;i<3;i++)trim.box(0x262934,.465*s,.313+i*.024,2.16,.165,.01,.082,-.38,0,s*.099);
      }
    }
  }
  if(aero){
    // Supported aerofoil with curved swan-neck pylons.
    for(let s of [-1,1]){
      trim.box(black,.118*s,.61,2.063,.031,.538,.105,.421,s*.033);
      trim.rod(black,[.118*s,.791,2.148],[.123*s,.853,2.227],.034);
      trim.box(black,.598*s,.582,2.085,.039,.414,.206,.226,s*-.074,-s*.175);
      trim.box(black,.638*s,.805,2.249,.025,.433,.352,.328,s*.012,-s*.054);
      c.box(color,.665*s,.891,2.285,.041,.329,.407,.082,0);
      c.box(deep,.665*s,.703,2.333,.043,.211,.281,.303);
      c.box(color,.67*s,.876,2.48,.044,.363,.066,.05);
      if(decals){
        marker.box(0xff1004,.675*s,.846,2.52,.021,.167,.009,.05);
        marker.box(0xff170a,.675*s,1.00,2.528,.021,.084,.009,.05);
        label.quad(0xffffff,[.687*s,.782,2.174],[.687*s,.782,2.407],[.687*s,.955,2.407],[.687*s,.955,2.174],
          s<0?[.002,.363,.247,.676]:[.247,.363,.002,.676]);
        if(detail){
          c.box(black,.664*s,.700,2.445,.051,.057,.106);
          for(const y of [.736,.801,.866,.931,.996])
            trim.box(0x3c424b,.687*s,y,2.157,.012,.013,.016);
        }
      }
    }
    trim.box(black,0,.691,2.174,1.266,.074,.403,-.36);
    c.box(color,0,.782,2.356,1.305,.038,.061,-.249);
    c.box(color,0,.923,2.309,1.359,.142,.327,-.347);
    trim.box(black,0,.811,2.388,1.311,.038,.110,-.41);
    trim.box(black,0,.941,2.464,1.335,.214,.096,.078);
    c.box(color,0,1.05,2.475,1.363,.023,.111,-.08);
    trim.box(black,0,.689,2.318,.112,.041,.154,-.46);
    if(decals){
      label.quad(0xffffff,[-.653,.826,2.521],[.653,.826,2.521],[.653,1.044,2.538],[-.653,1.044,2.538],
        [.002,.689,.998,.997]);
      // The upper face is also legible at the high chase angle.
      label.quad(0xffffff,[-.463,1.034,2.394],[.463,1.034,2.394],[.463,.95,2.166],[-.463,.95,2.166],
        [.255,.392,.992,.675]);
      if(detail){
        trim.box(0x393b46,0,.898,2.044,.043,.054,.275,-.219);
        
        for(let x of [-.61,.61])trim.box(accent,x,.759,2.356,.063,.052,.065,-.14);
      }
    }
  }else{
    trim.box(black,0,.627,2.281,.094,.629,.153);
    c.box(color,0,.875,2.323,1.302,.244,.284,-.181);
    for(let s of [-1,1])trim.box(black,s*.64,.807,2.306,.034,.422,.353,-.143);
  }
  if(decals){
    trim.box(coal,0,.290,2.538,.164,.233,.033);
    if(detail){
      for(let j=0;j<6;j++)for(let i=0;i<4;i++)led.box(0xff210b,(i-1.5)*.035,.29+(j-2.5)*.034,2.559,.026,.027,.01);
      for(let x of [-.070,.07])for(let y of [.18,.4])trim.box(metal,x,y,2.562,.011,.011,.008);
    }else led.box(red,0,.29,2.56,.127,.184,.012);
  }

  const parts={c,trim,label,led,marker};
  if(chassisTemplates.size>=32)chassisTemplates.delete(chassisTemplates.keys().next().value);
  chassisTemplates.set(key,parts);
  return parts;
}

// Analytic clear-coat reflection for the close car. Directional rows describe
// the paired pit lane bars, white light boxes and the amber lower guardrail.
// No cube map generation or environment prefilter is required on stage changes.
function finishPaint(material,state,coated){
  material.customProgramCacheKey=()=>coated?'vesper-wet-shell-v3':'vesper-foil-v3';
  material.onBeforeCompile=shader=>{
    shader.uniforms.motion=state;
    shader.vertexShader='uniform vec4 motion;varying vec3 shell;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      shell=position;
      // Rear flap and its livery share a pivot. Fixed endplates and linkages
      // are outside the flap bounds. The wheel meshes never enter this path.
      if(abs(position.x)<.669 && position.z>2.405 && position.y>.806) {
        float a=motion.x*1.04;
        vec2 q=position.yz-vec2(1.045,2.486);
        transformed.yz=mat2(cos(a),-sin(a),sin(a),cos(a))*q+vec2(1.045,2.486);
      }
      if(abs(position.x)>.61&&position.z<1.4){
        float crush=motion.y*smoothstep(.61,.95,abs(position.x));
        transformed.x*=1.-.05*crush;
        transformed.y+=sin(position.z*23.)*.016*crush;
      }
    `);
    if(!coated)return;
    shader.fragmentShader='uniform vec4 motion;varying vec3 shell;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 eye=normalize(vViewPosition);
      float rim=1.-abs(dot(eye,normal));
      float fresnel=.042+.79*rim*rim*rim*rim;
      vec3 ray=reflect(-eye,normal);
      float u=ray.y+.04*shell.y;
      float horizon=1.-smoothstep(.0,.19,abs(u-.09));
      float fixture=1.-smoothstep(.035,.17,abs(u-.54));
      float strip=1.-smoothstep(.008,.041,abs(u-.34));
      float band=1.-smoothstep(.009,.078,abs(u+.10));
      float boxes=.44+.56*smoothstep(-.53,.78,sin(ray.x*23.+ray.z*14.+motion.z+shell.z*.55));
      float coverage=mix(.27,1.,smoothstep(.06,.62,shell.y));
      vec3 sky=mix(vec3(.028,.056,.117),vec3(.102,.183,.285),smoothstep(.08,.96,u));
      // Reflected floodlights are wider on the carbon trim. Keep the
      // deepest shadows between the sidepods and the undertray.
      float glaze=smoothstep(.018,.4,max(vColor.r,max(vColor.g,vColor.b)));
      float carbon=1.-glaze;
      float bodyShade=.56+.44*smoothstep(.078,.37,shell.y);
      float bank=1.-smoothstep(.033,.24,abs(u-.36));
      float lamp=1.-smoothstep(.076,.36,abs(ray.x+.41*sin(motion.z*.6+ray.z*8.)));
      vec3 spec=vec3(.13,.28,.55)*horizon+vec3(.65,.86,1.)*((fixture*boxes*2.7+strip*1.6));
      spec+=vec3(1.,.18,.034)*band*(.52+.34*boxes);
      spec+=vec3(.47,.68,.91)*bank*(.14+.54*lamp);
      outgoingLight*=bodyShade*mix(.65,1.,coverage);
      outgoingLight+=coverage*(sky*fresnel+(fresnel+.016+.06*glaze)*spec)*motion.w*(1.-.42*carbon);
      // Gently roll off hot paint while retaining the livery colour.
      vec3 peak=max(vec3(0.),outgoingLight-.72);
      outgoingLight-=peak*peak/(peak+.28);
      // A bounded local scratch mask stays attached to the carbon body.
      if(motion.y>.001&&abs(shell.x)>.6&&shell.z<1.3){
        float streak=shell.y*113.+shell.z*3.5+.48*sin(shell.z*23.);
        float scratch=smoothstep(.6,1.,sin(streak))*smoothstep(.78,.96,cos(1.73*streak));
        outgoingLight=mix(outgoingLight,vec3(.54,.58,.65),scratch*motion.y*.9);
      }
      #include <opaque_fragment>
    `);
  };
  return material;
}
// One additive draw covers all eight lights. Even on the hot P1 car this
// avoids a separate sprite material, sort key and renderer call per emitter.
function lightBank(root,hot){
 const g=new THREE.InstancedBufferGeometry();
 g.setAttribute('position',new THREE.Float32BufferAttribute([-.5,-.5,0,.5,-.5,0,.5,.5,0,-.5,.5,0],3));
 g.setIndex([0,1,2,0,2,3]);
 const points=[0,.29,2.596,0,0,.29,2.599,1];
 const sizes=[.87,.75,1.22,.097];
 for(const sign of [-1,1]){
   points.push(.672*sign,.934,2.550,2);
   sizes.push(.201,.419);
   if(hot){
     points.push(sign*.56,.352,1.963,3,sign*1.027,.359,1.74,4);
     sizes.push(.623,.652,.413,.458);
   }
 }
 g.instanceCount=points.length/4;
 g.setAttribute('origin',new THREE.InstancedBufferAttribute(new Float32Array(points),4));
 g.setAttribute('extent',new THREE.InstancedBufferAttribute(new Float32Array(sizes),2));
 const gain=new THREE.Vector3(1,1,.68);
 const m=new THREE.ShaderMaterial({
   uniforms:{gain:{value:gain}},transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
   vertexShader:`
     attribute vec4 origin;attribute vec2 extent;varying vec2 local;varying vec3 lamp;uniform vec3 gain;
     void main(){
       local=position.xy*2.;
       vec4 p=modelViewMatrix*vec4(origin.xyz,1.);
       p.xy+=extent*position.xy;
       float strength=origin.w<.5?gain.x:origin.w<1.5?gain.y:origin.w<2.5?.61:gain.z;
       lamp=vec3(1.,origin.w<2.5?.028:.102,.005)*strength;
       gl_Position=projectionMatrix*p;
     }
   `,
   fragmentShader:`
     varying vec2 local; varying vec3 lamp;
     void main(){
       float d=max(0.,1.-length(local));
       gl_FragColor=vec4(lamp*d*d*d,1.);
     }
   `
 });
 const o=new THREE.Mesh(g,m);o.frustumCulled=false;o.renderOrder=2;root.add(o);
 return gain;
}

export function makeCar({color=0xff4d11,accent=0xffffff,number=7,brand='AFTERGLOW',stage=1,hero=true}={}){
  const root=new THREE.Group();
  const aero=stage<=13, decals=stage<=12, glossy=stage<=11, night=stage<=8;
  const {c,trim,label,led,marker}=chassis(color,accent,hero,aero,decals);
  const rotor=new Batch();
  const state={value:new THREE.Vector4(0,0,0,stage<=5?1:.43)};
  function material(props){
    const common={vertexColors:true,side:THREE.DoubleSide};
    if(stage>=16)return new THREE.MeshBasicMaterial({...common,map:props.map??null});
    if(!glossy)return new THREE.MeshLambertMaterial({...common,flatShading:!aero,map:props.map??null});
    const lit=new THREE.MeshPhongMaterial({...common, map:props.map||null, shininess:props.map?26:67,specular:props.map?0x282c34:0x758ba6,emissive:props.emissive||0,emissiveIntensity:props.emissiveIntensity||0});
    return hero&&!props.map?finishPaint(lit,state,true):lit;
  }
  // Static parts are batched once. Only four independent wheel pivots
  // and the light materials need changing in a frame.
  c.flush(root,material({metalness:.27,roughness:.285,envMapIntensity:.84,
    emissive:color,emissiveIntensity:night?.083:.018}));
  trim.flush(root,material({metalness:.40,roughness:.361,envMapIntensity:.48}));
  if(decals){
    const map=decalMap(color,accent,number,brand,hero);
    const vinyl=new THREE.MeshBasicMaterial({map,vertexColors:true,alphaTest:.22,side:THREE.DoubleSide,
      polygonOffset:true,polygonOffsetUnits:-1,polygonOffsetFactor:-1,toneMapped:false});
    label.flush(root,hero&&glossy?finishPaint(vinyl,state,false):vinyl);
  }
  const lightMat=new THREE.MeshBasicMaterial({vertexColors:true,toneMapped:false});
  led.flush(root,lightMat);
  marker.flush(root,new THREE.MeshBasicMaterial({vertexColors:true,toneMapped:false}));
  const discMat=new THREE.MeshBasicMaterial({vertexColors:true,toneMapped:false,side:THREE.DoubleSide});
  const wheels=[], tyreTex=stage<=14?tyreMap(hero):null;
  const tyres=material({map:tyreTex,metalness:.08,roughness:stage<=5?.366:.60,envMapIntensity:.25});
  if(!tyreTex)tyres.color.setHex(rubber);
  for(const front of [true,false]){
    const rad=.365,w=front?.35:.426;
    const tyre=wheelGeo(rad,w,!aero?12:hero?28:16,hero&&aero);
    for(const side of [-1,1]){
      const pivot=new THREE.Group();
      const x=(front?.85:.811)*side,z=front?-1.77:1.74;
      pivot.position.set(x,rad,z); root.add(pivot);
      const wheel=tyre.flush(pivot,tyres);
      if(!tyreTex){
        const rim=new Batch();
        rim.rod(0x62636c,[0,0,0],[side*(w/2+.001),0,0],.194,10);
        rim.flush(wheel,material({roughness:.48}));
      }
      if(stage===1){
        const x0=x-side*(w/2+.067);
        rotor.rod(0xff4208,[x0,.365,z],[x0+.053*side,.365,z],.194,hero?28:14);
        rotor.rod(0xffb42f,[x0+.021*side,.365,z],[x0+.034*side,.365,z],.196,hero?28:14);
        trimDisc(x0,side,z);
        if(hero){
          // Slotted outer cooling vents. The alternating dark spokes are
          // part of the hub, so they rotate with the tyre at road speed.
          const vents=new Batch();
          const local=(r,angle)=>[(w/2+.0016)*side,Math.cos(angle)*r,Math.sin(angle)*r];
          for(let j=0;j<20;j++){
            const l=TAU*(j+.16)/20,r=TAU*(j+.84)/20;
            const wedge=(rad1,rad2,col)=>vents.quad(col,local(rad1,l),local(rad1,r),local(rad2,r),local(rad2,l));
            wedge(.083,.126,0xc62504);
            wedge(.126,.158,0xff5206);
            wedge(.158,.164,0xff9c2a);
            wedge(.164,.169,0xff3004);
          }
          // A second perforated face is visible from the cockpit.
          const ventFace=(radius,angle)=>[-(w/2+.0678)*side,Math.cos(angle)*radius,Math.sin(angle)*radius];
          for(let j=0;j<28;j++){
            const a=TAU*j/28;
            for(const rad of [.158,.177]){
              const start=a+rad*3;
              vents.quad(0x621000,ventFace(rad,start),ventFace(rad+.007,start+.009),
                ventFace(rad+.007,start+.05),ventFace(rad,start+.047));
            }
          }
          vents.flush(wheel,discMat);
        }
      }
      if(stage===1&&hero){let face=wheel.children[wheel.children.length-1];if(face?.material===discMat)face.material=discMat.clone();}
      wheels.push({wheel,pivot,front});
    }
  }
  function trimDisc(x0,s,z){
    // Small concentric rings leave a crescent of the rotor visible.
    rotor.rod(0x39201a,[x0-.01*s,.365,z],[x0,.365,z],.148,16);
    rotor.rod(0x110f0c,[x0-.022*s,.365,z],[x0-.008*s,.365,z],.091,14);
  }
  rotor.flush(root,discMat);
  const lights=night&&hero?lightBank(root,stage===1):null;
  let brakeHeat=.16,lastHit=0;
  root.userData.update=(dt,speed,steer,brake,time,temperatures,drs=false,hit=0,ride=null)=>{
    const motion=state.value;
    motion.x+=((drs?1:0)-motion.x)*Math.min(1,dt*14);
    if(hit>lastHit+.05)motion.y=Math.min(1,motion.y+.28);
    lastHit=hit;
    motion.z=(motion.z+dt*speed*.22)%TAU;
    for(let i=0;i<wheels.length;i++){
      const {wheel,pivot,front}=wheels[i];
      if(front)pivot.rotation.y=-steer*.35;
      if(hero){
        pivot.position.y=.365+(ride?ride.road[i]-ride.heave-pivot.position.x*ride.roll+pivot.position.z*ride.pitch:0)
        pivot.rotation.z=ride?-ride.roll:0
      }
      wheel.rotation.x-=dt*speed/.365;
    }
    const blink=(Math.sin(time*10+number)>.15||brake>.15)?1:.65;
    lightMat.color.setRGB(1,blink*1.32,blink);
    if(lights)lights.set((.46+.49*brake)*blink,(.29+.23*brake)*blink,0);
    if(stage===1){
      brakeHeat+=(.12+Math.min(1,Math.abs(speed)/61)*.24+brake*.73-brakeHeat)*Math.min(1,dt*(brake>0?8:1.31));
      if(temperatures)brakeHeat=.16+.96*(temperatures[0]+temperatures[1]+temperatures[2]+temperatures[3])*.25
      for(let j=0;j<4;j++){
        const m=wheels[j].wheel.children[0]?.material
        const h=temperatures ? .16+temperatures[j] : brakeHeat
        if(m)m.color.setRGB(h,h*1.69,h)
      }
      discMat.color.setRGB(brakeHeat,brakeHeat*1.69,brakeHeat);
      if(lights)lights.z=Math.max(0,brakeHeat-.22)*.57;
    }
  };
  root.userData.update(0,0,0,0,0);
  return root;
}

// Retire textures from earlier stages too. Some are no longer referenced by
// the last car on screen when switching from a detailed model to a basic one.
export function releasePaint(){
  for(const atlas of atlases.values())atlas.dispose()
  for(const atlas of tyreAtlases.values())atlas.dispose()

}

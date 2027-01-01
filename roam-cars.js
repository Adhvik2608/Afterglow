import {uploadPrefix,uploadBatch} from './instance-range.js'
import {sight,inside} from './river-visibility.js'
import {coachwork,lightStrip,contactPatch} from './coachwork.js'
import {packed} from './gpu-packing.js'
import {heightAt,grade} from './terrain.js'
import * as T from 'three'
import {PI,TAU,sin,cos,clamp,abs} from './roam-drive.js'
import {tex,radial} from './world.js'
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
const ink=0x0b1020,carbon=0x10131d,dark=0x090a0f,silver=0xb2cce5,jet=0x0d2443,ruby=0xff0725
// Traffic and network bikes carry a rider in the same instance as the frame.
// Finish 14 is leather, 15 follows the bike livery and 16 is the visor.
// The local bike always uses the player's own articulated driver instead.
export function riderState(speed,parked=false){
 return parked?-1:clamp(abs(speed||0)/32,0,1)
}
function motorcycleRider(patch){
 const suit=0x263447,boot=0x131b26,seam=0xdee6e8
 // Rings in the rider's sagittal plane, from the seat up to the helmet.
 function loft(rows,steps=10){
   let last
   for(const [y,z,w,r,col,kind=14] of rows){
     const ring=[]
     for(let k=0;k<steps;k++){
       const a=k*TAU/steps,point=V(w*sin(a),y,z-r*cos(a))
       point.shading=V(sin(a),w<.1?.75:.12,-cos(a)).normalize()
       ring.push(point)
     }
     if(last)for(let k=0;k<steps;k++){
       const j=(k+1)%steps,glass=kind===16&&(k<=1||k>=steps-2)
       patch(last[k],last[j],ring[j],ring[k],glass?jet:col,kind===16&&!glass?14:kind)
     }
     last=ring
   }
 }
 loft([[.886,.258,.128,.11],[.989,.245,.173,.169,boot],[1.038,.205,.162,.146,suit],
   [1.068,.188,.166,.144,seam],[1.254,.087,.207,.149,suit],[1.312,.049,.225,.15,0xffffff,15],
   [1.334,.034,.205,.143,seam],[1.371,-.007,.162,.144,suit],[1.408,-.046,.112,.124,boot],[1.484,-.078,.101,.108,boot]])
 loft([[1.35,-.082,.081,.107],[1.38,-.095,.126,.162,boot],[1.445,-.099,.153,.182,0xffffff,15],
   [1.528,-.101,.159,.18,boot,16],[1.551,-.097,.156,.168,seam],
   [1.605,-.091,.14,.151,0xffffff,15],[1.644,-.086,.098,.102,0xffffff,15],[1.658,-.082,.001,.001,seam]],16)
 // Each straight section overlaps its neighbour at the joint. The hands
 // close on the bars, while ankles and knees sit outside the bodywork.
 function segment(start,end,r0,r1,col,kind=14){
   const along=end.clone().sub(start).normalize()
   const u=V(1,0,0).cross(along).normalize(),v=V().crossVectors(along,u)
   const a=start.clone().addScaledVector(along,-.027),b=end.clone().addScaledVector(along,.027)
   let prev,tail
   for(let i=0;i<=7;i++){
     const n=u.clone().multiplyScalar(cos(i*TAU/7)).addScaledVector(v,sin(i*TAU/7))
     const x=a.clone().addScaledVector(n,r0),y=b.clone().addScaledVector(n,r1)
     x.shading=y.shading=n
     if(i)patch(prev,tail,y,x,col,kind)
     prev=x;tail=y
   }
 }
 function pad(center,radius,col){
   let last
   for(let j=0;j<=3;j++){
     const angle=(j/3-.5)*PI,ring=[]
     for(let k=0;k<=7;k++){
       const a=k*TAU/7,n=V(cos(a)*cos(angle),sin(angle),sin(a)*cos(angle))
       const p=center.clone().addScaledVector(n,radius)
       p.shading=n;ring.push(p)
       if(j&&k)patch(last[k-1],last[k],p,ring[k-1],col,14,j===1?1:j===3?-1:0)
     }
     last=ring
   }
 }
 for(const j of [-1,1]){
   const point=(x,y,z)=>V(j*x,y,z)
   const knee=point(.268,.743,-.102),bootTop=point(.243,.508,.086)
   const elbow=point(.324,1.062,-.148),wrist=point(.319,.957,-.457)
   segment(point(.125,.985,.273),knee,.116,.093,suit)
   pad(knee,.102,boot)
   segment(knee,bootTop,.091,.077,boot)
   segment(bootTop,point(.234,.357,.115),.082,.068,suit)
   segment(point(.235,.362,.161),point(.239,.349,-.068),.084,.055,boot)
   segment(point(.182,1.319,.048),elbow,.094,.073,suit)
   pad(point(.182,1.319,.048),.098,suit)
   pad(elbow,.078,suit)
   segment(elbow,point(.323,1.039,-.236),.079,.084,0xffffff,15)
   segment(point(.323,1.039,-.236),wrist,.078,.055,suit)
   segment(wrist,point(.315,.937,-.599),.061,.054,boot)
 }
}
// All panels, glass, trim, wheel pivots and lights share one indexed shell.
export function shell(type,shape='bridge',id=0){
 const arrow=shape==='arrow',muscle=shape==='muscle',low=shape==='hydraulic',tuner=shape==='tuner',dune=shape==='dune'
 const vintage=shape==='vintage'||shape==='atlantic',tail=shape==='tail',wedge=shape==='wedge'||arrow,spyder=shape==='spyder'
 const suv=shape==='suv',van=shape==='van',truck=shape==='pickup'||dune,utility=suv||van||truck
 const formula=shape==='formula',bike=shape==='bike',race=formula||bike
 const spoiler=['bridge','wing','tail','coupe','tuner','arrow'].includes(shape)
 const wingHeight=tuner?.401:arrow?.114:shape==='wing'?.33:tail?-.08:0
 const cabin=muscle?.249:low?.105:arrow?-.112:vintage?.42:shape==='tour'?.27:tail?-.22:0

 const p=[],n=[],c=[],e=[],flags=[],idx=[]
 let door=false,axle=0
 const tint=new T.Color(),normal=V(),other=V()
 const hero=type===0,patrol=type===1
 const gt=hero&&['bridge','coupe','wing'].includes(shape)
 const coat=patrol?0xf2f7ff:0xffffff
 function patch(a,b,d,f,color,kind=0,cap=0){
   const i=p.length/3
   normal.copy(b).sub(a).cross(other.copy(d).sub(a)).normalize()
   tint.set(color)
   for(let v of [a,b,d,f]){
    const N=v.shading||normal
    p.push(v.x,v.y,v.z);n.push(N.x,N.y,N.z)
    c.push(tint.r,tint.g,tint.b);e.push(kind);flags.push(+door,axle)
   }
   if(cap!==1)idx.push(i,i+1,i+2)
   if(cap!==-1)idx.push(i,i+2,i+3)
 }
 function box(x,y,z,w,h,l,col,k=0){
   const pt=(i,j,r)=>V(x+w*i*.5,y+h*j*.5,z+l*r*.5)
   for(let b of [-1,1]){
    patch(pt(-1,-1,b),pt(1,-1,b),pt(1,1,b),pt(-1,1,b),col,k)
    patch(pt(b,-1,1),pt(b,-1,-1),pt(b,1,-1),pt(b,1,1),col,k)
    if(hero||b===1)patch(pt(-1,b,1),pt(1,b,1),pt(1,b,-1),pt(-1,b,-1),col,k)
   }
 }
 const body=[
  [-2.35,.78,.52,.42],[-2.23,.977,.62,.50],[-1.72,1.055,.75,.57],[-1.39,1.056,.82,.62],
  [-.93,.987,.807,.634],[-.52,.961,.764,.6],[.53,.987,.78,.61],
  [1.02,1.05,.829,.655],[1.52,1.091,.879,.674],[1.87,1.071,.849,.628],[2.22,1.012,.788,.59],[2.32,.913,.726,.534]]
 if(vintage||tail||wedge||utility)for(let k=0;k<body.length;k++){
  const r=body[k]
  if(utility){r[2]+=van?.51:.24;r[3]+=.125}
  if(vintage){r[1]*=.935;r[2]+=Math.cos(k*1.24)*.065;r[2]+=k<6?.12:.03}
  if(wedge||tail){r[2]+=k/45-.11;r[3]+=k/87-.075}
 }
 if(arrow||muscle||low||tuner||dune)for(let k=0;k<body.length;k++){
   const r=body[k]
   if(arrow){r[1]*=k<2?.97:k>6?1.081:1.038;r[2]=k===0?.486:k===1?.591:k<4?.805:.778+.025*(k-4)}
   if(muscle){r[1]=k===0?.921:k===11?.963:1.013;r[2]=.887+.035*cos(k*.63);r[3]=.727}
   if(low){r[1]=k===0||k===11?.994:1.034;r[2]=.812+.039*cos(k*.73);r[3]=.652}
   if(tuner){r[1]*=k===5||k===6?1:1.072;r[2]+=.069}
   if(dune){r[1]*=1.07;r[2]+=.14;r[3]+=.14}
 }
 function skin(z,w,h,m,j,s){
   return j===0?V(0,h-.035,z):j===1?V(s*w*.77,h,z):j===2?V(s*w*.96,h-.068,z):j===3?V(s*w,m,z):j===4?V(s*w*.98,.32,z):V(s*w*.91,.155,z)
 }
 if(gt)coachwork({V,patch,box,hinge:value=>door=value,id,shape})
 else if(!race){
 for(const sign of [-1,1]){
   // Smooth the shoulders along each model's original cross sections.
   // Cap and sill vertices retain separate normals for a crisp panel break.
   const panels=body.map((row,i)=>[0,1,2,3,4,5].map((j)=>{
     const vertex=skin(...row,j,sign)
     const a=skin(...body[Math.max(0,i-1)],j,sign),b=skin(...body[Math.min(body.length-1,i+1)],j,sign)
     const nx=sign*[0,.088,.655,.945,1,1][j],ny=[1,.994,.753,.32,.04,0][j]
     vertex.shading=V(nx,ny,-(nx*(b.x-a.x)+ny*(b.y-a.y))/(b.z-a.z)).normalize()
     return vertex
   }))
   for(let i=0;i<body.length-1;i++){
     for(let j=0;j<5;j++){
       const black=j===4||patrol&&j>1
       door=hero&&sign<0&&i>=4&&i<=5&&j>=2&&j<=3
       patch(panels[i][j],panels[i+1][j],panels[i+1][j+1],panels[i][j+1],black?carbon:coat,black?0:1)
       door=false
     }
   }
   for(let side of [0,body.length-1]){
     let row=body[side]
     for(let j=0;j<5;j++){
       const a=skin(...row,j,sign),b=skin(...row,j+1,sign)
       patch(a,b,V(0,b.y,b.z),V(0,a.y,a.z),j>1?dark:coat,j>1?0:1)
     }
   }
 }
 // Low canopy, canted rear glass, B-pillars.
 const roof=low?1.298:muscle?1.376:tuner?1.331:van?2.19:truck?1.82:suv?1.74:vintage?1.39:patrol||shape==="sedan"?1.48:wedge?1.07:spyder?1.08:1.225+(id%3)*.025
 const line=[[-1.11,.787,.781],[-.36,roof-.025,.68],[-.19,roof,.663],[.55,roof,.671],[.78,roof-.052,.692],[1.55,.84,.794]]
 for(let k=0;k<line.length;k++)line[k][0]+=cabin
 if(low||muscle||tuner){
   line[0][1]=low?.842:.893;line[5][1]=low?.8:.93
   line[2][2]=low?.768:.7;line[3][2]=low?.79:.715
   line[4][0]=low?1.1:muscle?.94:.89
   if(low){line[1][0]=-.58;line[5][0]=1.473}
 }
 if(utility){
   line[0]=[-1.34,1.04,.88];line[1][0]=-.75
   line[3][0]=truck?.25:1.78;line[4][0]=truck?.27:1.96;line[5]=[truck?.39:2.14,1,.918]
   if(van)box(0,1.44,1.02,1.92,1.52,2.47,coat,1)
   if(truck)box(0,1,1.35,1.83,.09,1.51,carbon)
   box(0,.87,2.29,1.81,.32,.081,coat,1)
 }
 if(spyder){
  line[1][0]=-.49
  for(const s of [-1,1]){
   box(s*.43,.853,.36,.51,.42,.31,ink)
   box(s*.43,1.104,.36,.33,.18,.2,carbon)
   box(s*.43,.943,.76,.56,.25,.61,coat,1)
  }
 }
 for(let i=0;i<(spyder?1:line.length-1);i++){
   const a=line[i],b=line[i+1]
   for(let k of [-1,1]){
     const p=V(k*a[2],a[1],a[0]),q=V(k*b[2],b[1],b[0])
     const x=V(k*.87,.745,a[0]),y=V(k*.87,.745,b[0])
     const col=patrol&&i!==0?ink:coat
     const glass=i===0||i===4
     patch(p,q,V(0,b[1]+.031,b[0]),V(0,a[1]+.031,a[0]),glass?jet:col,glass?2:1)
     door=hero&&k<0&&(i===1||i===2)
     patch(p,q,y,x,i===4?col:jet,i===4?1:2)
     door=false
     if(i===0||i===2||i===3)patch(p,q,q.clone().add(V(k*.02,-.033,0)),p.clone().add(V(k*.02,-.033,0)),col,1)
   }
 }
 if(hero){
   // Recessed interior visible through the moving driver door.
   box(-.808,.48,-.17,.04,.423,1.42,ink)
   box(-.813,.661,-.17,.041,.034,1.42,0x43516b)
   box(-.693,.806,.21,.124,.324,.26,carbon)
   box(0,.328,-2.325,1.68,.247,.072,ink)
   box(0,.191,-2.371,1.931,.044,.119,carbon)
   for(let j=-8;j<=8;j++)box(j*.091,.315,-2.368,.012,.154,.014,vintage?silver:0x32405a)
   if(vintage){box(0,.244,2.414,2.01,.071,.1,silver);box(0,.221,-2.407,1.93,.044,.069,silver)}
   if(arrow){
     box(0,.656,2.336,1.86,.339,.06,ink)
     box(0,.732,2.389,.362,.139,.046,silver)
     box(0,.732,2.417,.305,.105,.04,carbon)
     for(let j=0;j<6;j++)box(0,.958+j*.018,1.741-j*.071,1.345-j*.055,.025,.059,carbon)
   }
   if(muscle){
     box(0,.805,-2.351,1.874,.201,.071,ink)
     box(0,.919,-1.615,.717,.203,.833,coat,1)
     box(0,1.017,-1.727,.63,.063,.621,carbon)
     box(0,.966,-2.04,.621,.08,.036,ink)
     box(0,.815,2.276,1.968,.123,.168,carbon)
     box(0,.622,2.345,1.936,.273,.048,ink)
     box(0,.466,2.365,1.962,.032,.043,silver)
   }
   if(low){
     box(0,.752,2.337,1.988,.041,.085,silver)
     box(0,.307,2.354,2.136,.092,.121,silver)
     box(0,.31,-2.399,2.127,.105,.106,silver)
     box(0,.582,-2.374,1.918,.218,.053,ink)
     for(let n=-3;n<=3;n++)box(0,.587+n*.027,-2.409,1.81,.007,.012,silver)
     box(0,1.332,.254,1.51,.031,1.546,0xfff4df)
     box(0,.832,1.899,.052,.047,.807,silver)
   }
   if(tuner){
     box(0,.181,-2.391,2.218,.047,.211,carbon)
     box(0,.172,-2.501,2.162,.025,.013,0x19ecd3,3)
     box(0,.69,2.311,2.043,.163,.085,coat,1)
     box(0,.938,2.117,1.967,.033,.108,carbon)
     box(0,.17,2.356,2.173,.054,.146,carbon)
     for(let i=-3;i<=3;i++)box(i*.172,.894,-1.451,.122,.026,.413,ink)
   }
   if(dune){
     box(0,1.882,-.48,1.698,.083,.188,ink)
     for(let j=-4;j<=4;j++)box(j*.175,1.974,-.48,.138,.112,.154,0xffe8a0,3)
     box(0,.489,-2.454,2.105,.119,.153,carbon)
     box(0,.895,-2.436,1.486,.083,.123,silver)
     box(0,.798,2.389,2.172,.117,.119,carbon)
     box(0,1.429,1.324,1.766,.082,.091,carbon)
     // Spare tyre carried flat under the diagonal bed cage.
     for(let i=0;i<28;i++){
       const a=i/28*TAU,b=(i+1)/28*TAU
       const point=(u,y,r)=>V(cos(u)*r,y,1.306+sin(u)*r)
       patch(point(a,1.1,.472),point(b,1.1,.472),point(b,1.399,.472),point(a,1.399,.472),dark)
       patch(point(a,1.399,.472),point(b,1.399,.472),point(b,1.399,.26),point(a,1.399,.26),carbon)
     }
   }
   if(shape==='atlantic'){box(0,1.42,.6,.043,.077,1.21,silver);box(0,.88,-1.41,.046,.081,1.54,silver)}
 }
 }else if(formula){
   box(0,.49,-.86,.415,.35,2.99,coat,1)
   box(0,.266,.43,1.58,.315,2.52,carbon)
   box(0,.637,.53,.66,.6,1.86,coat,1)
   box(0,.79,-.069,.61,.43,.69,ink)
   box(0,1.015,-.1,.32,.279,.321,0xffba53,1)
   box(0,1.087,.494,.36,.335,.31,coat,1)
   box(0,.177,-2.169,1.95,.118,.569,carbon)
   box(0,1.024,1.935,1.35,.229,.382,coat,1)
   box(0,.548,2.051,.132,.15,.035,ruby,4)
   for(let s of [-1,1]){
    box(s*.57,.53,.34,.479,.32,1.422,coat,1)
    box(s*.34,.735,1.87,.049,.65,.263,carbon)
    box(s*.944,.255,-2.169,.054,.272,.61,coat,1)
    box(s*.712,1.021,1.93,.058,.377,.46,ink)
    box(s*.576,.364,-1.446,.784,.081,.141,carbon)
   }
 }else{
    // Rounded fairings follow transverse rings. Keep the saddle, rider,
    // steering pivots and wheel contacts in one motorcycle coordinate frame.
    function cowl(rows,col,finish=0,steps=8,x=0){
      let last
      for(let j=0;j<rows.length;j++){
        const [z,y,w,r]=rows[j],ring=[]
        const prev=rows[Math.max(0,j-1)],next=rows[Math.min(rows.length-1,j+1)]
        for(let i=0;i<=steps;i++){
          const t=TAU*i/steps,u=sin(t),v=cos(t),p=V(x+w*u,y+r*v,z)
          const slope=((prev[2]-next[2])*u*u+((prev[3]-next[3])*v+prev[1]-next[1])*v)/(next[0]-prev[0])
          p.shading=V(u,v,slope).normalize()
          ring.push(p)
          if(i&&last)patch(last[i-1],last[i],p,ring[i-1],col,finish)
        }
        last=ring
      }
    }
    // Engine cases, fuel tank, saddle, and layered tail.
    cowl([[-.55,.54,.038,.017],[-.41,.52,.149,.213],[-.19,.468,.187,.23],[.173,.493,.174,.2],[.43,.63,.03,.062]],carbon)
    cowl([[-.676,.763,.072,.083],[-.493,.711,.208,.241],[-.318,.718,.235,.318],[-.126,.763,.206,.247],[.082,.765,.148,.16],[.366,.841,.135,.05]],coat,1)
    cowl([[-.057,.878,.051,.013],[.153,.863,.167,.076],[.403,.896,.176,.066],[.675,.964,.138,.046],[.81,.968,.022,.008]],ink)
    cowl([[.139,.736,.114,.065],[.432,.79,.161,.134],[.718,.905,.171,.09],[.961,.96,.084,.028]],coat,1)
    cowl([[.82,.94,.124,.031],[.965,.959,.083,.025],[.981,.962,.003,.002]],ruby,4,8)
    // Split nose, convex lens and raked smoked flyscreen.
    cowl([[-.953,.89,.044,.018],[-.875,.91,.165,.102],[-.72,.916,.215,.135],[-.53,.898,.153,.102]],coat,1)
    cowl([[-.967,.91,.029,.011],[-.925,.926,.117,.04],[-.874,.936,.152,.032]],0xd7efff,3)
    cowl([[-.865,.954,.112,.025],[-.717,1.025,.182,.064],[-.568,1.139,.136,.036],[-.498,1.164,.073,.009]],jet,2)
    box(0,.935,-.577,.755,.043,.041,carbon)
    for(let s of [-1,1]){
      const left=(x,y,z)=>V(x*s,y,z)
      // Twin fork stanchions sweep back from the axle into the headstock.
      for(let k=0;k<6;k++){
        const fork=(u,h)=>left(.127+.03*sin(u),.357+h*.59,-.794+.235*h+.033*cos(u))
        const a=k*TAU/6,b=(k+1)*TAU/6
        patch(fork(a,0),fork(b,0),fork(b,.58),fork(a,.58),0xb28b55)
        patch(fork(a,.58),fork(b,.58),fork(b,1),fork(a,1),silver)
      }
      patch(left(.129,.329,.846),left(.129,.415,.818),left(.151,.515,.068),left(.149,.368,.046),0x435062)
      patch(left(.177,.465,.083),left(.181,.493,.077),left(.139,.873,.589),left(.13,.816,.651),silver)
      patch(left(.204,.765,-.491),left(.242,.791,-.33),left(.203,.897,-.169),left(.237,.829,-.339),ink)
      for(let i=0;i<4;i++){
        const y=.448+.033*i
        patch(left(.193,y,-.251),left(.193,y,-.005),left(.193,y+.014,-.005),left(.193,y+.014,-.251),0x747b87)
      }
      box(s*.216,.291,.079,.181,.042,.076,carbon)
      box(s*.317,.935,-.577,.134,.057,.054,dark)
    }
    cowl([[.09,.31,.042,.039],[.29,.348,.067,.069],[.732,.522,.074,.073],[.786,.558,.049,.05]],0x687581,0,8,.217)
    cowl([[.769,.548,.056,.058],[.81,.568,.046,.047],[.812,.568,.001,.001]],dark,0,8,.217)
    if(!hero)motorcycleRider(patch)
 }
 for(const side of [-1,1]){
  if(!race&&!gt){
  box(side*.991,.23,0,.081,.15,1.93,carbon)
  box(side*1.022,.15,0,.055,.05,1.9,coat,1)
  door=hero&&side<0
  box(side*.94,.817,-.559,.284,.055,.087,dark)
  box(side*1.075,.858,-.558,.207,.121,.168,coat,1)
  if(hero){
    box(side*1.075,.858,-.471,.195,.107,.013,carbon)
    box(side*1.075,.858,-.462,.173,.086,.009,silver,13)
  }
  door=false
  if(!hero){
    // Set the daytime running lights proud of the nose on the pooled
    // vehicles. The earlier lamp strip was behind the front body panel.
    const y=utility?.77:.561
    box(side*.64,y,-2.365,.46,.14,.076,ink)
    box(side*.64,y+.026,-2.411,.407,.044,.017,0xe1f7ff,3)
    box(side*.835,y-.015,-2.41,.054,.088,.019,0xffad55,3)
    box(side*.237,y-.115,-2.376,.478,.114,.032,dark)
    box(side*.64,.637,2.36,.405,.064,.034,ruby,4)
  }
  const a=V(.94*side,.518,-2.246),b=V(.539*side,.551,-2.336)
  patch(a,b,b.clone().add(V(0,.058,.028)),a.clone().add(V(0,.049,.034)),0xcaefff,3)
  box(side*.44,.548,2.311,.908,.18,.053,dark)
  if(tuner||dune){
   const y=dune?.836:.601
   const x=dune?.871:.633
   box(side*x,y,-2.364,dune?.331:.408,.126,.065,ink)
   box(side*x,y+.017,-2.401,dune?.295:.357,.055,.019,0xdbf5ff,3)
   box(side*(x+.145),y-.031,-2.404,.058,.037,.018,0xff9428,3)
  }
  if(arrow){
   for(let n=0;n<3;n++){
     const x=.335+.223*n
     for(const h of [-1,1]){
       const a=V(side*x,.576,2.381),b=V(side*(x+.166),.576+h*.088,2.381)
       patch(a,b,b.clone().add(V(0,.039,0)),a.clone().add(V(0,.039,0)),ruby,4)
     }
   }
   patch(V(side*1.099,.749,.12),V(side*1.154,.869,1.013),V(side*1.097,.234,.871),V(side*1.079,.27,.693),carbon)
   patch(V(side*.954,.453,-2.26),V(side*.524,.429,-2.377),V(side*.961,.351,-2.323),V(side*1.018,.426,-2.23),ink)
   box(side*1.116,.174,.12,.111,.072,1.95,carbon)
  }else if(muscle||low){
   if(muscle){
     for(let k=0;k<3;k++)box(side*(.557+.128*k),.624,2.382,.067,.182,.017,ruby,4)
     for(let j=0;j<4;j++)box(side*.963,1.178-j*.061,.762+j*.084,.059,.034,.236,carbon)
     box(side*1.027,.522,-.046,.049,.059,2.132,ink)
     box(side*1.047,.277,-.014,.073,.077,1.924,silver)
   }else{
     box(side*1.039,.665,.013,.026,.038,4.479,silver)
     box(side*1.041,.443,.011,.023,.012,4.49,0xffce78)
     box(side*1.018,.245,.014,.051,.056,4.459,silver)
     box(side*.89,.817,1.771,.094,.154,1.122,coat,1)
     box(side*.858,.805,1.774,.054,.157,1.125,silver)
   }
   for(let n=0;n<(low?3:2);n++){
     const radius=low?.093:.083
     const x=side*(.808-n*.218)
     for(let k=0;k<18;k++){
       const a=k*TAU/18,b=(k+1)*TAU/18
       const pt=(u,r,z)=>V(x+sin(u)*r,z>0?.56+r*cos(u):.585+r*cos(u),z)
       for(const face of low?[2.378,-2.432]:[-2.423]){
         patch(pt(a,radius,face),pt(b,radius,face),pt(b,radius*.82,face),pt(a,radius*.82,face),silver)
         patch(pt(a,radius*.82,face),pt(b,radius*.82,face),pt(b,0,face),pt(a,0,face),face>0?ruby:0xffefca,face>0?4:3)
       }
     }
   }
  }else if(dune){
   box(side*.892,.766,2.367,.21,.378,.071,ink)
   box(side*.89,.789,2.407,.163,.25,.042,ruby,4)
   box(side*.89,.618,2.404,.163,.032,.042,0xffb325,3)
   box(side*.68,.688,-2.46,.082,.47,.087,silver)
   box(side*.899,1.269,1.34,.083,.195,1.812,carbon)
   box(side*.89,1.427,.408,.096,.902,.096,carbon)
   patch(V(side*.915,1.79,.482),V(side*.915,1.871,.495),V(side*.915,1.325,2.07),V(side*.915,1.237,2.061),silver)
  }else if(vintage||tuner||id%5===2){
    for(let n=0;n<(vintage?1:2);n++){
      const x=side*(.719-n*.284),y=.559,z=2.356
      for(let i=0;i<14;i++){
       const a=i*TAU/14,b=(i+1)*TAU/14
       const ring=(r,t)=>V(x+sin(t)*r,y+cos(t)*r,z)
       patch(ring(.126,a),ring(.126,b),ring(.06,b),ring(.06,a),ruby,4)
       patch(ring(.131,a),ring(.131,b),ring(.126,b),ring(.126,a),silver)
      }
    }
  }else{
  box(side*.446,.598,2.349,.921,.026,.035,ruby,4)
  box(side*.698,.542,2.353,.457,.028,.042,ruby,4)
  patch(V(side*.912,.57,2.349),V(side*.912,.61,2.349),V(side*1.016,.676,2.19),V(side*1.016,.614,2.19),ruby,4)
  }
  }
  for(const end of [-1,1]){
    const z=end*(bike?.793:1.446),y=dune?.461:low?.327:.364
    const scale=dune?1.265:low?.898:1
    if(tuner||dune||arrow){
      const width=tuner||arrow?1.202:1.251
      const radius=tuner||arrow?.410:.526
      for(let i=0;i<10;i++){
        const a=(i/10-.5)*PI,b=((i+1)/10-.5)*PI
        const arch=(u,r,x)=>V(side*x,y+r*cos(u),z+r*sin(u))
        patch(arch(a,radius,width),arch(b,radius,width),arch(b,radius+.063,width),arch(a,radius+.063,width),dune?carbon:coat,dune?0:1)
        patch(arch(a,radius+.063,width),arch(b,radius+.063,width),arch(b,radius+.116,.946),arch(a,radius+.116,.946),coat,1)
      }
      if(tuner){
        box(side*1.081,.192,.047,.11,.092,1.822,carbon)
        box(side*1.147,.179,.049,.027,.02,1.836,0x39ffd0,3)
      }
    }
    axle=end
    const sides=hero?36:bike?20:12
    const ring=(t,r,dx)=>V(side*(bike?.02+dx*.68:formula?.936+dx*1.48:vintage?.962+dx:dune?1.129+dx:arrow?1.115+dx:tuner?1.097+dx:1.016+dx),y+cos(t)*r*scale,z+sin(t)*r*scale)
    for(let i=0;i<sides;i++){
     const a=i/sides*TAU,b=(i+1)/sides*TAU
     const edge=hero||bike?.06:.086
     patch(ring(a,.369,bike?-.03:-.21),ring(b,.369,bike?-.03:-.21),ring(b,.369,edge),ring(a,.369,edge),0x191c21)
     if(hero||bike)patch(ring(a,.369,.06),ring(b,.369,.06),ring(b,.345,.085),ring(a,.345,.085),0x24262a)
     patch(ring(a,hero||bike?.345:.369,.086),ring(b,hero||bike?.345:.369,.086),ring(b,.252,.089),ring(a,.252,.089),0x191a1d)
     patch(ring(a,.252,.089),ring(b,.252,.089),ring(b,.235,.089),ring(a,.235,.089),0x8799ad,hero?11:0)
     patch(ring(a,.235,.089),ring(b,.235,.089),ring(b,.005,.089),ring(a,.005,.089),0x1e2944,hero?7:0)
     if(!bike&&!hero&&i%3===0){
       patch(ring(a,.231,.093),ring(b,.231,.093),ring(b+.16,.047,.097),ring(a+.16,.047,.097),0x88919b)
     }
     if(bike&&!hero){
       if(i%4===0)patch(ring(a,.243,.098),ring(b,.243,.098),ring(b+.24,.049,.101),ring(a+.24,.049,.101),0x8492a3)
       patch(ring(a,.137,.102),ring(b,.137,.102),ring(b,.062,.102),ring(a,.062,.102),0x616b77)
     }
     if(hero){
      if(low)patch(ring(a,.341,.091),ring(b,.341,.091),ring(b,.284,.091),ring(a,.284,.091),0xfffce7)
      if(dune&&i%2===0)patch(ring(a,.377,-.215),ring(b,.377,-.215),ring(b,.377,.095),ring(a,.377,.095),0x363947)
      patch(ring(a,.204,.09),ring(b,.204,.09),ring(b,.115,.09),ring(a,.115,.09),0x435063,7)
      if(i%(low?2:3)===0)patch(ring(a,.23,.096),ring(b,.23,.096),ring(b+.14,.042,.102),ring(a+.14,.042,.102),vintage?silver:0x8596ab,11)
      patch(ring(a,.059,.105),ring(b,.059,.105),ring(b,.022,.105),ring(a,.022,.105),0x212533)
      patch(ring(a,.024,.107),ring(b,.024,.107),ring(b,.001,.107),ring(a,.001,.107),silver)
      patch(ring(a,.305,.091),ring(b,.305,.091),ring(b,.301,.091),ring(a,.301,.091),0x36373a)
      if(i>=sides*.5&&i<sides*.64)patch(ring(a,.218,.092),ring(b,.218,.092),ring(b,.139,.092),ring(a,.139,.092),0xe13d12,12)
     }
    }
  }
  axle=0
  if(gt){
   const h=wingHeight
   const fin=(x,y,z)=>V(side*x,y+h,z)
   box(side*.591,.882+h*.5,1.921,.037,.301+h,.135,ink,8)
   patch(fin(.962,.996,1.746),fin(.962,1.109,1.899),fin(.962,1.121,2.117),fin(.962,.972,2.087),carbon,8)
   patch(fin(.967,1.094,1.894),fin(.967,1.112,1.915),fin(.967,1.121,2.119),fin(.967,1.099,2.119),coat,9)
   for(let k=0;k<5;k++){
     const blade=(j,z,y)=>fin(.193*j,1.005+y+.032*(j/5)**2,z-.063*(j/5)**2)
     const edge=(z,y,Z,Y,col)=>patch(blade(k,z,y),blade(k+1,z,y),blade(k+1,Z,Y),blade(k,Z,Y),col,8)
     edge(1.769,0,1.862,.026,carbon);edge(1.862,.026,2.116,.033,carbon)
     edge(2.116,.033,2.116,.012,0x45505e);edge(2.116,.012,1.769,0,dark)
   }
  }
  if(hero&&!race&&!gt){
   if(!vintage&&!utility&&!muscle&&!low&&!arrow){
    const x=side*.995
    patch(V(x,.318,.147),V(side*1.071,.377,.993),V(side*1.067,.68,.98),V(side*1.013,.594,.477),ink)
    patch(V(x,.318,.147),V(side*1.071,.377,.993),V(side*1.078,.402,.961),V(x,.337,.147),0x536176)
    box(side*.985,.614,.146,.032,.033,.155,0x343d4b)
   }
   box(side*.72,.275,2.339,.228,.156,.079,silver)
   box(side*.72,.275,2.386,.191,.129,.021,dark)
   if(spoiler){
   box(side*.55,.882+wingHeight*.5,1.92,.043,.29+wingHeight,.155,ink,8)
   box(side*.984,1.061+wingHeight,1.965,.041,.143,.396,ink,8)
   box(side*.974,1.092+wingHeight,1.965,.061,.029,.388,coat,9)
   }
   box(side*.88,.78,.137,.068,.039,1.2,coat,1)
   for(let l=0;l<4;l++){
    box(side*.697,.354+l*.022,2.354,.369,.013,.014,0x3c465e)
    if(!vintage&&!arrow&&!low&&!muscle&&!tuner&&!dune&&id%5!==2)box(side*(.362+.105*l),.54,2.37,.018,.075,.009,ruby,4)
    if(!low&&!muscle&&!dune)box(side*(.067+l*.131),.142,2.298,.024,.161,.201,ink)
   }
  }
 }
 if(hero&&spoiler&&!gt){
   box(0,1.011+wingHeight,1.975,1.988,.051,.28,carbon,8)
   box(0,1.021+wingHeight,2.111,1.93,.013,.014,0xff8847,8)
   box(0,.716,2.24,1.77,.056,.088,coat,1)
   box(0,.184,2.305,1.85,.04,.112,carbon)
   if(!arrow)for(let k=0;k<7;k++)box(0,.87+.036*k,1.51-.073*k,1.34,.015,.069,0x151623)
 }
 if(hero&&!bike){
   const y=formula?1.32:van?2.29:suv?1.91:truck?1.36:spoiler?1.21+wingHeight:1.17
   const z=formula?1.94:2.008
   box(0,y,z,2.052,.05,.263,carbon,10)
   box(0,y+.017,z+.135,2,.015,.009,0xff743a,10)
   for(const sign of [-1,1]){
    box(.656*sign,y-.14,z,.047,.31,.15,ink,10)
    box(1.015*sign,y,z,.035,.18,.343,ink,10)
    box(1.015*sign,y+.08,z,.04,.026,.329,0xff7035,10)
   }
 }
 if(hero&&bike)for(const side of [-1,1])box(side*.26,.66,-.43,.219,.033,.298,carbon,10)
 if(patrol){
   box(0,1.49,0,1.19,.093,.301,ink)
   box(.299,1.575,0,.571,.146,.279,0xff101f,5)
   box(-.299,1.575,0,.571,.146,.279,0x0077ff,6)
   for(let sign of [-1,1]){
     box(sign*.956,.519,0,.078,.317,1.8,0xffffff)
     box(sign*.99,.549,0,.055,.139,1.82,0x2652d0,3)
   }
 }
 const geo=new T.BufferGeometry()
 geo.setAttribute('assembly',new T.Int8BufferAttribute(flags,2))
 geo.setAttribute('position',new T.Float32BufferAttribute(p,3));geo.setAttribute('normal',packed('normal',n,3))
 geo.setAttribute('shade',packed('shade',c,3));geo.setAttribute('finish',new T.Uint8BufferAttribute(e,1));geo.setIndex(idx)
 return geo
}
export const vtx=`
 uniform float day,heat,wing,damage;
 #if defined(HERO) || defined(STREET)
 uniform vec3 probeSun;
 uniform vec4 probeAir;
 #endif
 #ifdef HERO
 uniform vec4 kit;
 uniform vec4 motion;
 uniform vec3 chassis;
 uniform vec4 travel,rotationPhase,dents;
 uniform vec2 frontAngles;
 attribute vec2 assembly;
 #endif
 #if defined(STREET) || defined(CONVOY)
 attribute vec2 assembly;
 attribute vec3 axleState;
 #endif
 attribute vec3 shade;
 attribute float finish;
 #ifdef CONVOY
 attribute vec4 bodyWear,scratches;
 attribute vec2 attitude;
 #endif
 attribute vec2 state;
 varying vec3 tint;
 varying float d;
 #ifdef STREET
 varying vec4 reflectedLane;
 #endif
 #ifdef HERO
 varying vec3 localPos,ray,paint,viewN;
 varying float kind;
 #endif
 void main(){
   vec3 local=position,axis=normal;
   #if defined(STREET) || defined(CONVOY)
   if(assembly.y!=0.){
     float spin=axleState.x;
     vec2 hub=vec2(.364,assembly.y*abs(axleState.z));
     mat2 wheel=mat2(cos(spin),sin(spin),-sin(spin),cos(spin));
     local.yz=hub+wheel*(local.yz-hub);
     axis.yz=wheel*axis.yz;
     if(assembly.y<0.){
       float angle=axleState.y;
       mat2 swivel=mat2(cos(angle),sin(angle),-sin(angle),cos(angle));
       vec2 axle=vec2(axleState.z<0.?0.:sign(local.x)*1.016,hub.y);
       local.xz=axle+swivel*(local.xz-axle);
       axis.xz=swivel*axis.xz;
     }
   }
   #endif
   #ifndef HERO
   if(finish>=14.){
     // Negative state means the remote player has dismounted. Tuck the
     // shoulders and helmet with speed, keeping the seat and grips fixed.
     float tuck=state.y*smoothstep(.99,1.52,local.y);
     local.yz-=vec2(.074,.12)*tuck;
     if(state.y<0.)local=vec3(0.);
   }
   #endif
   if(finish==8.||finish==9.)local.y+=wing*.145;
   #ifdef HERO
   if(assembly.x>.5 && motion.x>0.){
    float theta=motion.x*1.08;
    vec2 hinge=vec2(-.954,-.93);
    axis.xz=mat2(cos(theta),sin(theta),-sin(theta),cos(theta))*normal.xz;
    local.xz=hinge+mat2(cos(theta),sin(theta),-sin(theta),cos(theta))*(position.xz-hinge);
   }
   if(assembly.y!=0.){
    int wheel=(assembly.y<0.?0:2)+(local.x>0.?1:0);
    vec2 hub=vec2(chassis.x,assembly.y*motion.w);
    if(finish!=12.){
      float angle=rotationPhase[wheel];
      mat2 spin=mat2(cos(angle),sin(angle),-sin(angle),cos(angle));
      local.yz=hub+spin*(local.yz-hub);
      axis.yz=spin*axis.yz;
    }
    if(assembly.y<0.){
      float turn=frontAngles[wheel];
      mat2 swivel=mat2(cos(turn),sin(turn),-sin(turn),cos(turn));
      vec2 axle=vec2(sign(local.x)*.975,-motion.w);
      local.xz=axle+swivel*(local.xz-axle);
      axis.xz=swivel*axis.xz;
    }
    local.y+=travel[wheel];
    local.x*=1.-clamp(motion.y-(chassis.x>.45?.093:chassis.x<.34?-.053:0.),-.03,.03)*1.1;
   }else local.y+=motion.y+chassis.y*(.52-.255*position.z);
   if(finish==10.){
    if(kit.w<.5)local=vec3(0.);
    else{
     local.x*=kit.w>1.5?1.041:.88;
     local.y+=wing*.15+(kit.w>1.5?.103:0.);
    }
   }
   if(assembly.y==0.&&damage>0.){
     float across=smoothstep(-.83,.83,position.x);
     float front=mix(dents.x,dents.y,across);
     float rear=mix(dents.z,dents.w,across);
     float pressure=mix(front,rear,smoothstep(-1.4,1.4,position.z));
     float crush=pressure*smoothstep(.35,1.45,1.93-position.y);
     float end=smoothstep(1.12,2.42,abs(position.z));
     float seam=sin(13.1*position.x+5.6*position.z)*sin(12.4*position.y);
     local.z-=sign(position.z)*crush*end*(.49+.078*seam+.073*sin(position.x*9.));
     local.x-=sign(position.x)*crush*(.196+.043*seam)*smoothstep(.52,1.12,abs(position.x));
     local.y+=crush*end*.094*sin(position.z*12.+position.x*5.);
   }
   #endif
   #ifdef CONVOY
   if(assembly.y==0.){
     // Load transfer about the chassis roll axis. Leave tire contact
     // points on the road, including when a motorcycle leans into a turn.
     float roll=attitude.x,dive=attitude.y;
     mat2 bank=mat2(cos(roll),sin(roll),-sin(roll),cos(roll));
     local.xy=vec2(0.,.36)+bank*(local.xy-vec2(0.,.36));
     axis.xy=bank*axis.xy;
     local.y+=local.z*dive;
   }
   float across=smoothstep(-.83,.83,position.x);
   vec4 corners=vec4(1.-across,across,1.-across,across);
   float back=smoothstep(-1.4,1.4,position.z);
   corners*=vec4(1.-back,1.-back,back,back);
   float crush=dot(bodyWear,corners)*smoothstep(.35,1.45,1.93-position.y);
   float end=smoothstep(1.12,2.42,abs(position.z));
   float seam=sin(13.1*position.x+5.6*position.z)*sin(12.4*position.y);
     local.z-=sign(position.z)*crush*end*(.49+.078*seam+.073*sin(position.x*9.));
   local.x-=sign(position.x)*crush*(.196+.043*seam)*smoothstep(.52,1.12,abs(position.x));
   local.y+=crush*end*.094*sin(position.z*12.+position.x*5.);
   #endif
   vec4 v=instanceMatrix*vec4(local,1.);
   vec3 base=shade;
   if(finish==1.||finish==9.||finish==15.)base*=instanceColor;
   #ifdef CONVOY
   if(finish==1.)base=mix(base,vec3(.26,.27,.28),dot(scratches,corners)*(.38+.35*sin(81.*position.y)));
   #endif
   // Diffuse sky, cool fill, directional key. The traffic shader stays
   // per-vertex and shares its uniform layout with multiplayer proxies.
   vec3 n=mat3(instanceMatrix)*axis;
   n*=inversesqrt(max(.000001,dot(n,n)));
   vec3 eye=normalize(cameraPosition-v.xyz);
   n*=dot(n,eye)<0.?-1.:1.;
   vec3 R=reflect(-eye,n);
   float grazing=1.-clamp(dot(n,eye),0.,1.);
   float F=grazing*grazing*grazing;
   #if defined(HERO) || defined(STREET)
   vec3 solar=probeSun;
   #else
   vec3 solar=normalize(vec3(-1.,.12+.36*day,-.4));
   #endif
   float key=max(0.,dot(n,solar)),up=max(0.,n.y);
   float horizon=1.-smoothstep(.018,.21,abs(R.y-.15));
   vec3 glint=mix(vec3(.084,.141,.263),vec3(.49,.66,.82),day)*(.13+.74*up+1.5*horizon);
   float occlusion=.44+.56*smoothstep(.08,.61,local.y);
   tint=base*(.28+.24*day+.45*up+key*(.23+.53*day))*occlusion;
   if(finish==0.||finish==8.||finish==10.){
     tint+=glint*(.012+.075*F)*occlusion;
   }
   #ifdef STREET
   reflectedLane=vec4(R,(finish==1.?.16:finish==2.?.36:0.)*(.48+F));
   #endif
   #ifndef HERO
   if(finish==1.)tint+=glint*(.075+.54*F);
   if(finish==2.)tint=vec3(.006,.011,.018)+glint*(.12+.51*F);
   if(finish==16.)tint=vec3(.01,.025,.041)+glint*(.34+.73*F)+vec3(.09,.17,.24)*horizon;
   if(finish==15.)tint+=glint*(.035+.41*F);
   #else
   if(finish==11.){
     vec3 alloy=kit.z<.5?vec3(.53,.63,.74):kit.z<1.5?vec3(.024,.028,.045):kit.z<2.5?vec3(.925,.447,.064):vec3(.24,.88,1.);
     float brushed=.52+.35*sin(19.*local.y+local.z*5.);
     tint=alloy*(brushed+.37*key+.31*day)*occlusion+glint*.23;
   }
   if(finish==12.)tint=vec3(.75,.046,.007)+heat*vec3(.25,.37,.13);
   if(finish==13.)tint=(base*(.18+.43*day+.36*key)+glint*(.26+.38*up))*occlusion;
   if(finish==7.)tint+=vec3(1.,.13,.02)*heat;
   localPos=position;
   paint=base;
   viewN=n;
   ray=v.xyz-cameraPosition;
   kind=finish;
   #endif
   if(finish==3.){
     tint=shade;
     #if defined(HERO) || defined(STREET)
       if(min(shade.r,shade.g)>.51)tint*=.36+.73*probeAir.w;
     #endif
   }
   if(finish==4.)tint=mix(vec3(.85,.002,.008),vec3(1.,.087,.025),state.x);
   if(finish==5.)tint=mix(shade*.13,vec3(1.,.11,.04),state.y);
   if(finish==6.)tint=mix(vec3(.18,.55,1.),shade*.11,state.y);
   d=distance(v.xyz,cameraPosition);
   gl_Position=projectionMatrix*viewMatrix*v;
 }`
export const frag=`
 #ifdef STREET
 varying vec4 reflectedLane;
 uniform sampler2D facades;
 #endif
 uniform vec4 kit;
 #ifdef HERO
 uniform sampler2D buildings,skyProbe;
 uniform vec4 scuffs;
 uniform float roadFilm;
 uniform vec4 probeAir;
 uniform vec3 probeSun;
 uniform vec4 weather;
 #endif
 varying vec3 tint;
 varying float d;
 #ifdef HERO
 varying vec3 localPos,ray,paint,viewN;
 varying float kind;
 #endif
 void main(){
   vec3 color=tint;
   #ifdef STREET
   if(reflectedLane.w>.001&&d<68.){
     vec3 dir=normalize(reflectedLane.xyz);
     vec2 uv=vec2(atan(dir.x,dir.z+.00001)*.159155+.5,.24+.69*dir.y);
     vec3 strip=textureLod(facades,vec2(uv.x,clamp(uv.y,.02,.98)),1.5).rgb;
     color+=reflectedLane.w*(.06+strip*1.7)*(1.-smoothstep(40.,68.,d));
   }
   #endif
   #ifdef HERO
   if(kind==1.||kind==2.){
     vec3 I=normalize(ray),n=viewN*inversesqrt(max(.000001,dot(viewN,viewN)));
     float u=abs(localPos.x),h=localPos.y,s=localPos.z;
     vec3 r=reflect(I,n);
     float f=clamp(1.+dot(I,n),0.,1.);
     float fresnel=f*f*f*f;
     // World-space projection preserves parallax while orbiting a parked
     // car. A mip chain limits shimmer on distant, small and matte panels.
     float day=weather.x,amber=weather.y,rain=weather.z;
     vec3 solar=probeSun;
     vec2 world=ray.xz+cameraPosition.xz;
     vec2 dir=r.xz/max(length(r.xz),.001);
     float path=dot(world,vec2(.63,.78));
     float skyline=atan(dir.x,dir.y+.00001)*.159155+path*.008;
     float v=.235+.76*r.y+.028*h;
     float blur=(kit.x<.5&&kind==1.)?2.65:.12;
     vec4 frontage=texture2D(buildings,vec2(skyline,clamp(v,.01,.99)),blur);
     float urban=weather.w*frontage.a*(1.-smoothstep(.79,.96,r.y));
     float rim=1.-smoothstep(.0,.15,abs(r.y-.1));
     vec3 horizon=mix(vec3(.079,.135,.225),vec3(.72,.83,.92),day);
     horizon=mix(horizon,vec3(1.,.41,.19),amber);
     vec3 sky=mix(vec3(.015,.034,.087),vec3(.085,.32,.69),day);
     sky=mix(sky,vec3(.27,.098,.18),amber);
     vec3 air=mix(horizon,sky,smoothstep(.005,.65,r.y));
     air=mix(air,texture2D(skyProbe,vec2(atan(dir.x,dir.y+.00001)*.159155+.5,clamp(r.y,0.,1.))).rgb,.76);
     vec3 light=mix(vec3(.014,.02,.029),air,smoothstep(-.25,.04,r.y));
     light=mix(light,vec3(.013,.026,.055)+day*vec3(.11,.14,.17),urban*.93);
     light+=frontage.rgb*(1.-.69*day)*urban*(1.9+rain*.67);
     // Soft overhead highlights run across curved paint, with stronger
     // light on wet varnish and a low sun to match the sky dome.
     float rise=abs(r.y-.365-.042*dir.y);
     float lamp=1.-smoothstep(.006,.049+blur*.06,rise);
     float broad=1.-smoothstep(.02,.26,rise);
     float segment=.46+.54*smoothstep(-.55,.89,sin(path*.221+dir.x*6.+dir.y*8.));
     light+=vec3(.48,.72,.98)*segment*(.33*broad+2.55*lamp)*weather.w;
     light+=horizon*(.51+rain*.31)*rim;
     // A travelling clear-coat highlight from the waterfront, projected
     // in reflection space on both the windshield and painted panels.
     float curtain=abs(r.y-.21-.17*sin(3.7*dir.y+dir.x+path*.006));
     vec3 neon=mix(vec3(.026,.78,1.),vec3(.82,.094,.61),smoothstep(-.6,.68,dir.y));
     float streak=abs(r.y-.11+.095*sin(dir.x*8.+path*.081)+.044*h);
     light+=neon*probeAir.w*(.58*exp(-5.*curtain)*(1.-probeAir.x)+
       (.15+.85*rain)*(.12+2.2*exp(-streak*59.))*smoothstep(-.42,.14,r.y));
     float spec=max(0.,dot(r,solar));
     float star=spec*spec;star*=star;star*=star;star*=star;star*=star;star*=star;
     light+=vec3(1.,.81,.58)*(day+amber)*(1.-.9*probeAir.x)*(1.-.6*urban)*star*(2.+6.*star*star*star);
     // The windshield and rear deck catch the same bank of lamps as
     // the doors. Distortion follows the curve of the glass and panel.
     float skyArc=abs(r.y-.61+.14*sin(dir.y*4.+path*.067+u*.63));
     light+=neon*weather.w*probeAir.w*(.36*exp(-3.*skyArc)+.85*exp(-36.*skyArc));
     float shine=.069+.65*fresnel+.046*rain;
     if(kind==1.)light*=mix(vec3(.63),vec3(1.),sqrt(max(paint,vec3(0.))));
     vec3 coat=paint;
     if(kind==1.){
       if(kit.x<.5){shine*=.23;light*=.7;}
       else if(kit.x>2.5){
         shine=.146+.75*fresnel+.045*rain;
         coat*=.91;
         light+=.39*horizon*lamp;
       }else if(kit.x>1.5){
        vec3 shift=.5+.5*cos(vec3(.18,2.28,4.34)+8.6*fresnel+.62*r.y);
        coat=mix(coat,shift,.21+.48*fresnel);
        shine*=1.27;
       }
       float mask=0.;
       vec3 ink=vec3(.031,.046,.076);
       if(kit.y==1.&&h>.46){
         mask=1.-smoothstep(.076,.089,abs(u-.158));
         if(u>.269&&u<.293){mask=1.;ink=vec3(.87,.94,.99);}
       }
       if(kit.y==2.){
        float slash=s+h*.63+u*.29;
        mask=step(.28,slash)*step(slash,1.05)*step(.065,fract(slash*4.));
        ink=vec3(.94,.97,1.);
       }
       if(kit.y==3.&&u>.66&&h>.32&&h<.63){
        mask=1.;ink=mix(vec3(.026),vec3(.95),mod(floor(s*10.)+floor(h*10.),2.));
       }
       if(kit.y==4.){
        mask=smoothstep(.46,.57,.5+.5*sin(17.*s+26.*h+11.*u));
        ink=mix(vec3(.03,.75,1.),vec3(.79,.02,.54),smoothstep(-1.4,1.4,s));
       }
       coat=mix(coat,ink,mask);
     }
     float up=max(0.,n.y),key=max(0.,dot(n,solar));
     vec3 ambient=vec3(.154,.181,.224)+vec3(.29,.38,.46)*up+day*vec3(.145,.183,.211);
     vec3 beam=mix(vec3(.88,.86,.82),vec3(1.,.4,.12),amber);
     ambient+=beam*(key*(.24+.52*day+.65*amber)+.09*up);
     float occlusion=.25+.75*smoothstep(.16,.77,h);
     color=coat*ambient*occlusion*(1.-.41*fresnel)+light*shine*occlusion;
     if(kind==1.){
       float shoulder=smoothstep(.38,.965,u)*(1.-smoothstep(.9,1.08,u));
       float led=exp(-abs(u-.848+.041*(s-1.1))*42.);
       color+=neon*weather.w*(.3+.7*probeAir.w)*(.15*shoulder+.38*led)*smoothstep(.57,.89,h)*(.25+.75*rain);
     }
     color+=coat*vec3(.34,.21,.15)*spec*spec*(.16+day+amber);
     if(kind==2.){
       color=vec3(.003,.008,.014)+light*(.129+.57*fresnel);
       float mapped=smoothstep(.735,1.325,h);
       color+=vec3(.01,.023,.042)*mapped*(.64+.54*day);
       if(s>.816&&abs(n.y)>.54){
         float trace=abs(fract(s*11.)-.5);
         color+=vec3(.013,.011,.008)*(1.-smoothstep(.004,.082,trace));
       }
     }
     // Local coordinates anchor spray, bare metal and clear-coat scratches
     // to their original panel as the suspension and camera move.
     if(kind==1.&&d<32.){
       float side=smoothstep(-.72,.72,localPos.x);
       float rub=mix(mix(scuffs.x,scuffs.y,side),mix(scuffs.z,scuffs.w,side),smoothstep(-1.27,1.27,s));
       vec2 p=vec2(s+localPos.x*.58,h+u*.14);
       if(rub>.004){
         float scar=h-.49-.043*s+.084*localPos.x;
         float track=scar+.009*sin(p.x*11.)+.002*sin(p.x*63.);
         float streak=abs(fract(track*28.)-.5);
         float lines=1.-smoothstep(.05,.14+.31*min(1.,fwidth(track)*28.),streak);
         float score=(1.-smoothstep(.065,.21,abs(scar)))*smoothstep(.35,.85,u+abs(s)*.43);
         float chip=smoothstep(.14,.51,.32+.27*sin(p.x*9.+floor(track*28.)*57.)+.19*cos(p.x*19.));
         color=mix(color,vec3(.17,.19,.21)*ambient+light*.145,rub*score*chip*lines);
       }
       if(roadFilm>.002){
         vec2 st=floor(p*vec2(107.,153.));
         vec3 n3=fract(st.xyx*vec3(.1031,.103,.0973));
         n3+=dot(n3,n3.yzx+33.33);
         float grit=fract((n3.x+n3.y)*n3.z);
         float plume=1.-smoothstep(.25,.95,h-.14*cos(s*4.)-.23*grit);
         color=mix(color,vec3(.176,.099,.048)*ambient*(.45+.82*grit),roadFilm*plume*(.33+.65*grit));
       }
     }
     // Filmic highlight shoulder preserves saturated body colours.
     color=min(color,vec3(.72))+.28*(1.-exp(-max(vec3(0.),color-.72)*3.57));
   }
   #endif
   gl_FragColor=vec4(mix(color,vec3(.02,.043,.13),smoothstep(65.,176.,d)),1.);
   #include <colorspace_fragment>
 }`
export function fleet(scene,g){
 const fleets=[],tmp=V(),rot=new T.Quaternion(),Y=V(0,1,0),matrix=new T.Matrix4(),unit=V(1,1,1),clr=new T.Color(),scale=V()
 const white=new T.Color(0xffffff)
 const uniforms={chassis:{value:new T.Vector3(.364,0,0)},kit:{value:new T.Vector4(1,0,0,0)},motion:{value:new T.Vector4()},day:{value:0},heat:{value:0},wing:{value:0},damage:{value:0}}
 const mat=new T.ShaderMaterial({uniforms,side:T.DoubleSide,vertexShader:vtx,fragmentShader:frag})
 const playerMat=mat.clone();playerMat.defines={HERO:1};mat.defines={STREET:1}
 const travel=new T.Vector4(),spins=new T.Vector4(),dents=new T.Vector4(),frontAngles=new T.Vector2()
 Object.assign(playerMat.uniforms,{travel:{value:travel},rotationPhase:{value:spins},dents:{value:dents},frontAngles:{value:frontAngles}})
 playerMat.uniforms.roadFilm={value:0};playerMat.uniforms.scuffs={value:new T.Vector4(0,0,0,0)}
 playerMat.uniforms.buildings={value:tex(512,128,lightStrip)}
 uniforms.facades=playerMat.uniforms.buildings
 playerMat.uniforms.weather={value:new T.Vector4()}
 const atmosphere=scene.userData.street
 playerMat.uniforms.skyProbe=atmosphere?.skyProbe??playerMat.uniforms.buildings
 uniforms.probeAir=playerMat.uniforms.probeAir=atmosphere?.air??{value:new T.Vector4()}
 uniforms.probeSun=playerMat.uniforms.probeSun=atmosphere?.sun??{value:new T.Vector3(0,1,0)}
 const shapes=[g.vehicle.shape,'sedan','bridge','sedan','pickup','suv','van','bike']
 let id=g.vehicle.id
 const euler=new T.Euler()
 function heroGeo(){
  const geo=shell(0,g.vehicle.shape,g.vehicle.id)
  geo.setAttribute('state',new T.InstancedBufferAttribute(new Float32Array(2),2))
  return geo
 }
 for(let i=0;i<shapes.length;i++){
   let count=i===0?1:i===1?5:12,geo=shell(i,shapes[i],id)
   geo.setAttribute('state',new T.InstancedBufferAttribute(new Float32Array(count*2),2))
   if(i)geo.setAttribute('axleState',new T.InstancedBufferAttribute(new Float32Array(count*3),3))
   const mesh=new T.InstancedMesh(geo,i===0?playerMat:mat,count)
   mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);mesh.frustumCulled=false;mesh.setColorAt(0,white);scene.add(mesh);fleets.push(mesh)
 }
 const plate=tex(256,96,(c,w,h)=>{
   c.fillStyle='#59616c';c.fillRect(0,0,w,h)
   c.fillStyle='#0b101a';c.fillRect(3,3,w-6,h-6)
   c.fillStyle='#dd6023';c.fillRect(28,12,200,4)
   c.font='bold italic 54px Arial';c.fillStyle='#edf1ef';c.textAlign='center';c.fillText('VESPER',128,74)
   for(const x of [14,242]){
     c.fillStyle='#858a95';c.beginPath();c.arc(x,48,5,0,TAU);c.fill()
   }
 })
 const tag=new T.Mesh(new T.PlaneGeometry(.576,.194),new T.MeshBasicMaterial({map:plate}))
 scene.add(tag)
 const quad=new T.PlaneGeometry(1,1),shadow=new T.InstancedMesh(quad,new T.MeshBasicMaterial({transparent:true,map:tex(128,128,contactPatch),depthWrite:false,color:0x02040a,opacity:1}),66)
 const halos=new T.InstancedMesh(quad,new T.MeshBasicMaterial({map:radial('#ffffff',2.4),blending:T.AdditiveBlending,depthWrite:false,transparent:true}),424)
 shadow.frustumCulled=halos.frustumCulled=false
 scene.add(shadow,halos)
 const ground=new T.Quaternion().setFromAxisAngle(V(1,0,0),-PI*.5),flat=new T.Quaternion()
 const anchor=V(),bodyFrame=new T.Matrix4()
 const paint=[0xff184b,0x9eedff,0x526ac5,0xffbb16,0x5898ad,0x75409f,0x3bcce7,0xffffff,0xb9def0]
 function lamp(x,h,z,w,d,color,rotation,gain=1){
   const i=halos.count++
   halos.setMatrixAt(i,matrix.compose(tmp.set(x,h,z),rotation,scale.set(w,d,1)))
   halos.setColorAt(i,clr.set(color).multiplyScalar(gain))
 }
 const cone={}
 function add(c,type,cam,cockpit){
   if(type&&g.x>6950&&!inside(cone,c.x,c.z,13))return
   const y=type===0&&Number.isFinite(g.vehicleY)?g.vehicleY:c.roadY??heightAt(c.x,c.z)
   const ds=(c.x-g.x)**2+(c.z-g.z)**2
   if(ds>172*172||!c.alive)return
   const mesh=fleets[type],index=mesh.count++,a=-c.a
   rot.setFromAxisAngle(Y,a)
   flat.copy(rot)
   if(type===0){
     const bike=g.vehicle.shape==='bike'
     const uphill=g.roadPitch??grade(c.x,c.z,sin(c.a),-cos(c.a)),bank=g.roadBank??grade(c.x,c.z,cos(c.a),sin(c.a))
     if(!g.airborne)flat.setFromEuler(euler.set(Math.atan(uphill),a,Math.atan(bank),'YXZ'))
     rot.setFromEuler(euler.set(Math.atan(uphill)-g.pitch,a,Math.atan(bank)+(bike?g.character.bank:g.roll),'YXZ'))
     unit.set(.965+g.vehicle.track*.019,1,.85+g.vehicle.wheelbase*.048)
   }else{
     unit.set(1,1,1)
     const near=ds<96**2
     const uphill=c.express?Math.atan(c.roadGrade||0):near&&y?Math.atan(grade(c.x,c.z,sin(c.a),-cos(c.a))):0
     const cross=near&&y?Math.atan(grade(c.x,c.z,cos(c.a),sin(c.a))):0
     flat.setFromEuler(euler.set(uphill,a,cross,'YXZ'))
     rot.setFromEuler(euler.set(uphill+(c.dive||0),a,cross+(c.tilt||0),'YXZ'))
     const dist=c.odometer??g.time*c.v
     mesh.geometry.attributes.axleState.setXYZ(index,-dist/.369%TAU,c.steering||0,type===7?-.793:1.446)
   }
   matrix.compose(tmp.set(c.x,y+(type===0?g.ride-g.vehicle.ride:0),c.z),rot,unit)
   mesh.setMatrixAt(index,matrix)
   mesh.setColorAt(index,type===0?clr.set(g.paint):type>=2?clr.set(paint[c.id%paint.length]):white)
   const blink=+(sin(g.time*16+c.id)>.05)
   mesh.geometry.attributes.state.setXY(index,c.brake,type===7?riderState(c.v):blink)
   flat.multiply(ground)
   const bike=type===7||type===0&&g.vehicle.shape==='bike'
   const base=type===0&&g.airborne?g.groundY:y
   const stance=type===0?(g.mods?.stance||0)*.001:0
   if(type===0){
     bodyFrame.copy(matrix)
     const tagZ=g.vehicle.shape==='arrow'?2.447:2.396
     const lift=(g.lift||0)*(.52-.255*tagZ)
     tag.position.set(0,.362+stance+lift+(g.vehicle.shape==='dune'?.095:g.vehicle.shape==='hydraulic'?-.023:0),tagZ).applyMatrix4(bodyFrame)
     tag.quaternion.copy(rot)
   }
   shadow.setMatrixAt(shadow.count++,matrix.compose(tmp.set(c.x,base+.014,c.z),flat,bike?scale.set(1.21,3.69,1):scale.set(3.7*unit.x,6.8*unit.z,1)))
   if(ds>96*96)return
   const fx=sin(a),fz=cos(a)
   if(c.police){
     const beacon=blink?0xff1023:0x167aff
     lamp(c.x,y+1.63,c.z,5.33,3.5,beacon,cam.quaternion)
     lamp(c.x,y+1.63,c.z,9.45,.14,beacon,cam.quaternion)
     lamp(c.x,y+.04,c.z,6.6,8.75,beacon,flat)
   }
   if(bike||type===0&&g.vehicle.shape==='formula')return
   const lampGain=.08+.92*g.lampGain,wet=g.wetness??g.rain
   const braking=clamp(c.brake||0,0,1)
   if(c!==g||!cockpit){
    for(let s=-1;s<=1;s+=2){
     if(type===0)anchor.set(s*.652,.579+stance,2.409).applyMatrix4(bodyFrame)
     else anchor.set(c.x+2.419*fx+s*.652*fz,y+.579,c.z+2.419*fz-s*.652*fx)
     lamp(anchor.x,anchor.y,anchor.z,1.18,.36+braking*.25,0xff0813,cam.quaternion,lampGain*(.18+.55*braking))
     // The pavement already reflects the player's tail lamps. Reserve
     // the extra pool for wet traffic, hard braking and boost.
     if(wet>.03&&(type!==0||braking>.1||c.boosting)){
       const gain=lampGain*wet*((type===0?0:.103)+.24*braking+(c.boosting?.38:0))
       lamp(anchor.x+fx*.77,base+.019,anchor.z+fz*.77,.96,3.4+braking*1.8,c.boosting?0x24afff:0xec0a16,flat,gain)
     }
     if(c===g&&g.boosting){
       anchor.set(s*.651,.28+stance,2.45).applyMatrix4(bodyFrame)
       lamp(anchor.x,anchor.y,anchor.z,1.17,.61,0x67dfff,cam.quaternion)
     }
     if(type===0)anchor.set(s*.72,.511+stance+(g.lift||0)*1.14,-2.419).applyMatrix4(bodyFrame)
     else anchor.set(c.x-2.4*fx+s*.72*fz,y+.58,c.z-2.4*fz-s*.72*fx)
     lamp(anchor.x,anchor.y,anchor.z,1.32,.58,0xc8ecff,cam.quaternion,.46*lampGain)
    }
   }
 }
 return function update(cam,mode){
  const seat=mode===2
  if(g.vehicle.id!==id){
   fleets[0].geometry.dispose();fleets[0].geometry=heroGeo();id=g.vehicle.id
  }
  uniforms.day.value=playerMat.uniforms.day.value=g.day
  const car=g.walking?g.park:g
  playerMat.uniforms.roadFilm.value=g.dirt||0
  if(g.scuffs)playerMat.uniforms.scuffs.value.fromArray(g.scuffs)
  playerMat.uniforms.weather.value.set(g.day,g.sunset,g.wetness??g.rain,Math.max(clamp((6650-Math.max(abs(car.x),abs(car.z)))*.01,0,1),clamp((20700-car.x)/170,0,1)*clamp((car.x-6860)/180,0,1)*clamp((6300-abs(car.z))/240,0,1)))
  const fit=g.mods
  playerMat.uniforms.kit.value.set(fit?.finish??1,fit?.decal||0,fit?.wheels||0,fit?.aero||0)
  const dune=g.vehicle.shape==='dune',low=g.vehicle.shape==='hydraulic'
  playerMat.uniforms.chassis.value.set(dune?.461:low?.327:.364,g.lift||0,g.vehicle.shape==='bike'?0:g.turn*.162)
  playerMat.uniforms.motion.value.set(g.door||0,(fit?.stance||0)*.001+(dune?.093:low?-.053:0),-g.s/(dune?.466:low?.332:.369)%TAU,g.vehicle.shape==='bike'?.793:1.446)
  const replay=g.director?.active,bike=g.vehicle.shape==='bike'
  const phase=playerMat.uniforms.motion.value.z
  frontAngles.set(bike?0:replay?g.turn*.16:g.wheelAngleRad[0],bike?0:replay?g.turn*.16:g.wheelAngleRad[1])
  dents.fromArray(g.dents)
  for(let k=0;k<4;k++){
    const j=bike?(k&2):k
    travel.setComponent(k,bike?.5*(g.wheelTravel[j]+g.wheelTravel[j+1]):g.wheelTravel[j])
    spins.setComponent(k,replay?phase:g.wheelSpin[j])
  }
  playerMat.uniforms.heat.value=clamp((g.disc-395)/430,0,1)
  playerMat.uniforms.damage.value=g.damage;playerMat.uniforms.wing.value=g.wing
  tag.visible=mode!==2&&mode!==3&&g.vehicle.shape!=='bike'&&g.vehicle.shape!=='formula'
  for(let i=0;i<shapes.length;i++)fleets[i].count=0
  shadow.count=halos.count=0
  sight(cone,cam)
  if(!seat)add(car,0,cam,seat)
  if(!fleets[0].count)tag.visible=false
  for(let i=0;i<g.cops.length;i++)add(g.cops[i],1,cam,false)
  for(let i=0;i<g.traffic.length;i++)add(g.traffic[i],2+i%6,cam,false)
  for(let i=0;i<shapes.length;i++){
    const mesh=fleets[i]
    mesh.visible=mesh.count>0
    if(mesh.visible){
     uploadBatch(mesh)
     uploadPrefix(mesh.geometry.attributes.state,mesh.count)
     uploadPrefix(mesh.geometry.attributes.axleState,mesh.count)
    }
  }
  uploadPrefix(shadow.instanceMatrix,shadow.count)
  uploadBatch(halos)
  return halos.count+shadow.count*2
 }
}

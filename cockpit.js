// Driver cell. The dash, button bank, glove shells and rim are one rotating assembly.
// Coordinates use the wheel axis as origin, positive Z toward the driver's eye.
import * as T from 'three'

const PI = Math.PI, TAU = PI*2
const v=(...a)=>new T.Vector3(...a)
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x))
const std = (color,shininess=22,specular=0x4d525a,map=null)=>new T.MeshPhongMaterial({color,shininess,specular,map,side:T.DoubleSide})
const unlit = (color,map=null)=>new T.MeshBasicMaterial({color,map,side:T.DoubleSide})
function painted(w,h,fn,repeat=false){
 const c=document.createElement('canvas');c.width=w;c.height=h
 const x=c.getContext('2d');fn(x,w,h)
 const map=new T.CanvasTexture(c)
 map.colorSpace=T.SRGBColorSpace
 if(repeat)map.wrapS=map.wrapT=T.RepeatWrapping
 map.anisotropy=2
 return map
}
function carbonPattern(c,w,h,stride=7){
 c.fillStyle='#121820';c.fillRect(0,0,w,h)
 let tile=document.createElement('canvas');tile.width=tile.height=stride*4
 let t=tile.getContext('2d')
 t.fillStyle='#11171c';t.fillRect(0,0,tile.width,tile.height)
 for(let i=0;i<4;i++)for(let j=0;j<4;j++){
  const row=(i+j)%4<2
  t.save()
  t.translate((i+.5)*stride,(j+.5)*stride)
  if(row)t.rotate(PI/2)
  for(let u=0;u<stride-1;u++){
   let a=12+Math.round((row?21:9)*Math.sin((u+1)/stride*PI))+2*(u%2)
   t.fillStyle='rgb('+a+','+(a+4)+','+(a+9)+')';t.fillRect(-stride/2,u-stride/2,stride,1)
  }
  t.restore()
 }
 c.fillStyle=c.createPattern(tile,'repeat')
 c.fillRect(0,0,w,h)
}
// Batch static solids by material to keep the cockpit draw cost independent of the
// number of dial teeth, contours and upholstery seams.
function compactLight(){
 return new T.ShaderMaterial({
  uniforms:{light:{value:new T.Vector3(1.28,2.53,2.65)}},
  side:T.DoubleSide,
  vertexShader:`
   uniform vec3 light;
   attribute vec3 coat;
   attribute vec4 trim;
   varying vec3 lit;
   void main(){
    vec4 p=modelViewMatrix*vec4(position,1.);
    vec3 n=normalize(normalMatrix*normal);
    vec3 eye=normalize(-p.xyz);
    if(dot(n,eye)<0.)n=-n;
    vec3 L=normalize(vec3(.25,.67,1.));
    vec3 A=normalize(vec3(-1.,.32,-.82));
    vec3 B=normalize(vec3(1.,.30,-.79));
    vec3 diffuse=vec3(.195,.216,.251)*(.88+.53*n.y);
    vec3 key=vec3(1.,.88,.84)*light.x*.42;
    vec3 left=vec3(.016,.74,1.)*light.y*.53;
    vec3 right=vec3(1.,.12,.38)*light.z*.56;
    diffuse+=key*max(dot(n,L),0.)+left*max(dot(n,A),0.)+right*max(dot(n,B),0.);
    vec3 spec=key*pow(max(dot(n,normalize(L+eye)),0.),trim.w);
    spec+=left*pow(max(dot(n,normalize(A+eye)),0.),trim.w);
    spec+=right*pow(max(dot(n,normalize(B+eye)),0.),trim.w);
    float rim=pow(max(0.,1.-abs(dot(eye,n))),3.);
    lit=coat*diffuse+spec*trim.rgb*.54 + rim*mix(left,right,.5+.5*n.x)*.12;
    gl_Position=projectionMatrix*p;
   }`,
  fragmentShader:`
   varying vec3 lit;
   void main(){
    gl_FragColor=vec4(lit,1.);
    #include <colorspace_fragment>
   }`
 })
}
class Parts{
 constructor(){this.byMaterial=new Map()}
 append(geometry,material,x=0,y=0,z=0,rx=0,ry=0,rz=0){
  if(!this.byMaterial.has(material))this.byMaterial.set(material,{v:[],n:[],u:[],i:[]})
  let {v:verts,n,u,i}=this.byMaterial.get(material)
  let offset=verts.length/3
  if(rx||ry||rz)geometry.applyMatrix4(new T.Matrix4().makeRotationFromEuler(new T.Euler(rx,ry,rz)))
  let p=geometry.attributes.position,q=geometry.attributes.normal,t=geometry.attributes.uv
  for(let j=0;j<p.count;j++){
   verts.push(p.getX(j)+x,p.getY(j)+y,p.getZ(j)+z)
   n.push(q.getX(j),q.getY(j),q.getZ(j));u.push(t?t.getX(j):0,t?t.getY(j):0)
  }
  if(geometry.index){for(let j=0;j<geometry.index.count;j++)i.push(offset+geometry.index.getX(j))}
  else for(let j=0;j<p.count;j++)i.push(offset+j)
  geometry.dispose()
 }
 flush(parent,solid){
  // One draw per moving assembly, with the surface response stored per vertex.
  const all={v:[],n:[],c:[],p:[],i:[]}
  for(let [mat,{v:verts,n,u,i}] of this.byMaterial){
   if(!mat.map&&mat.isMeshPhongMaterial){
    const base=all.v.length/3
    for(let k=0;k<verts.length;k+=3){
     all.v.push(verts[k],verts[k+1],verts[k+2])
     all.n.push(n[k],n[k+1],n[k+2])
     all.c.push(mat.color.r,mat.color.g,mat.color.b)
     all.p.push(mat.specular.r,mat.specular.g,mat.specular.b,mat.shininess)
    }
    for(let k=0;k<i.length;k++)all.i.push(base+i[k])
    continue
   }
   const g=new T.BufferGeometry()
   g.setAttribute('position',new T.Float32BufferAttribute(verts,3))
   g.setAttribute('normal',new T.Float32BufferAttribute(n,3))
   g.setAttribute('uv',new T.Float32BufferAttribute(u,2))
   g.setIndex(i)
   parent.add(new T.Mesh(g,mat))
  }
  const packed=new T.BufferGeometry()
  packed.setAttribute('position',new T.Float32BufferAttribute(all.v,3))
  packed.setAttribute('normal',new T.Float32BufferAttribute(all.n,3))
  packed.setAttribute('coat',new T.Float32BufferAttribute(all.c,3))
  packed.setAttribute('trim',new T.Float32BufferAttribute(all.p,4))
  packed.setIndex(all.i)
  parent.add(new T.Mesh(packed,solid))
 }
 box(mat,x,y,z,w,h,d,angle=0){this.append(new T.BoxGeometry(w,h,d),mat,x,y,z,0,0,angle)}
 disk(mat,x,y,z,rad,d=4,r2=rad,segments=22){
   this.append(new T.CylinderGeometry(r2,rad,d,Math.min(segments,14)),mat,x,y,z,PI/2,0,0)
 }
 cable(mat,points,r,steps=16,sides=7){
   const curve=new T.CatmullRomCurve3(points.map(p=>v(...p)))
   this.append(new T.TubeGeometry(curve,Math.max(4,Math.ceil(steps*.71)),r,Math.min(6,sides),false),mat)
 }
 plate(mat,points,z,depth,bevel,range){
  let path=new T.Shape(points.map(p=>new T.Vector2(...p)))
  let g=new T.ExtrudeGeometry(path,{depth,bevelThickness:bevel,bevelSize:bevel,bevelSegments:1,curveSegments:3,bevelEnabled:!!bevel})
  const uv=g.attributes.uv,p=g.attributes.position
  if(range)for(let j=0;j<p.count;j++)uv.setXY(j,(p.getX(j)-range[0])/range[2],(p.getY(j)-range[1])/range[3])
  this.append(g,mat,0,0,z)
 }
 loft(mat,profile,side=1,slices=18,sharpness=1){
  let pos=[],uv=[],idx=[]
  for(let i=0;i<profile.length;i++){
   let [x,y,z,w,d,angle=0]=profile[i]
   for(let j=0;j<=slices;j++){
    let a=TAU*j/slices
    let u=Math.cos(a),f=Math.sin(a)
    u=Math.sign(u)*Math.pow(Math.abs(u),sharpness)
    f=Math.sign(f)*Math.pow(Math.abs(f),sharpness)
    pos.push(side*(x+Math.cos(angle)*u*w),y+Math.sin(angle)*u*w,z+f*d)
    uv.push(j/slices,i/(profile.length-1))
    if(i&&j){
     let k=i*(slices+1)+j, a=k-slices-2,b=k-slices-1
     if(side<0)idx.push(a,b,k,k,k-1,a);else idx.push(a,k,b,k,a,k-1)
    }
   }
  }
  let g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setIndex(idx);g.computeVertexNormals();this.append(g,mat)
 }
 // Parametric ribbons using custom UVs for the carbon weave.
 strip(mat,edge,side=1,repeat=8){
  let g=new T.BufferGeometry(),pos=[],idx=[],uv=[]
  for(let i=0;i<edge.length;i++){
    for(let j=0;j<2;j++){
     let [x,y,z]=edge[i][j];pos.push(x*side,y,z);uv.push(x/repeat/50,j*.25)
    }
    if(!i)continue
    let o=i*2
    idx.push(o-2,o-1,o,o,o-1,o+1)
  }
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setIndex(idx);g.computeVertexNormals();this.append(g,mat)
 }
}
function graphic(c,w,h){
 // 1 unit on the front surface = 3 texels
 c.scale(3,3);c.translate(w/6,h/6)
 carbonPatternPanel()
 function carbonPatternPanel(){
  c.save();c.resetTransform();carbonPattern(c,w,h,7);c.restore()
 }
 const text=(s,x,y,size,cl='#e8f0fa')=>{
  c.fillStyle=cl;c.font='bold '+size+'px Arial,sans-serif';c.textAlign='center';c.textBaseline='middle';c.fillText(s,x,-y)
 }
 const dot=(x,y,r,col)=>{c.fillStyle=col;c.beginPath();c.arc(x,-y,r,0,TAU);c.fill()}
 function box(x,y,w,h,r,color){
   c.fillStyle=color;c.beginPath();c.roundRect(x,-y-h,w,h,r);c.fill()
 }
 box(-108,-37,216,129,11,'#53616a')
 box(-107,-36,214,127,10,'#070b10')
 box(-104,-33,208,121,8,'#22282e')
 box(-102,-31,204,117,6,'#090d15')
 box(-94,99,188,21,9,'#080d15')
 for(let d of [-1,1]){
   let labels=d===-1?['RAD','DRS','N','PIT']:['OVR','BOX','RS','OK']
   for(let j=0;j<4;j++){
    const x=(j%2?155:127)*d,y=j<2?(j%2?70:77):j%2?25:31
    dot(x,y,13,'#444e57');dot(x,y,12,'#060a11')
    text(labels[j],x,y-18,8.1)
   }
   text(d<0?'DIFF':'BIAS',d*139,-41,8.2)
   for(let i=0;i<5;i++)box(d*159-2.5,-14-i*4,5,2,1,i<3?'#f55916':'#424950')
 }
 for(let k=-1;k<2;k++){
  let x=k*70,y=-76
  dot(x,y,32,'#11161f')
  for(let i=0;i<12;i++){
   let a=i*TAU/12,dx=Math.sin(a),dy=Math.cos(a)
   c.strokeStyle=i<3?'#ff641f':i<7?'#61daea':'#e8f0f1'
   c.lineWidth=2;c.beginPath();c.moveTo(x+dx*24,-y-dy*24);c.lineTo(x+dx*27,-y-dy*27);c.stroke()
   text(i+1,x+dx*31,y+dy*31,6.5)
  }
  text(['MIX','STRAT','ERS'][k+1],x,-114,7.3)
 }
 for(let s of [-1,1])for(let [x,y] of [[103,108],[108,-49],[174,4],[161,-72],[103,-110]]){
  dot(x*s,y,5,'#070909')
  dot(x*s,y,3.5,'#8894a0')
  dot(x*s,y,1.85,'#10131c')
 }
 // small white racing typemark
 c.save();c.transform(1,0,-.19,1,0,0)
 c.font='900 9px Arial';c.textAlign='center';c.fillStyle='#c6d6e1';c.fillText('V  E  S  P  E  R',10,-90)
 c.restore()
}
function displayDrawers(){
 let dash=painted(450,252,()=>{}),leds=painted(300,33,()=>{})
 for(let t of [dash,leds]){t.generateMipmaps=false;t.minFilter=T.LinearFilter;t.magFilter=T.LinearFilter}
 let dc=dash.image.getContext('2d'),lc=leds.image.getContext('2d')
 dc.scale(.75,.75);lc.scale(.75,.75);dc.textAlign='center';lc.textAlign='center'
 const text=(x,y,str,size,color,font='Arial')=>{
  dc.fillStyle=color;dc.font='bold '+size+'px '+font+',Arial,sans-serif';dc.fillText(str,x,y)
 }
 const box=(x,y,w,h,a)=>{dc.fillStyle=a;dc.fillRect(x,y,w,h)}
 let lastSpeed=-1,lastGear=0,lastCharge=-1,lastLap=0,lastPosition=0,lastMode=-1,lastBlink=-1,lastUpdate=-1
 function refresh(g,time){
  let speed=Math.round(g.v*3.6),gear=g.gear!=null?(g.gear||'N'):(g.v<.5?'N':Math.min(Math.floor(g.v/11.6)+1,8))
  let on=g.boosting?15:Math.round(g.rpm!=null?g.rpm*15:g.v<.5?2:5+clamp(g.v/97,0,1)*5+(g.v/11.6%1)*6)
  let charge=Math.round(g.boost*100),lap=g.lap||1,mode=g.boosting?3:g.brake?2:g.slip?1:0
  if(on!==lastBlink){
   lc.clearRect(0,0,400,44)
   for(let j=0;j<15;j++){
    let x=18+26*j,y=22,lit=j<on,col=j<5?'#43ffc1':j<9?'#ffb011':j<13?'#ff302d':'#8ac9ff'
    lc.fillStyle=lit?col:'#2c3640'
    if(lit){lc.shadowColor=col;lc.shadowBlur=12}
    lc.beginPath();lc.arc(x,y,9.4,0,TAU);lc.fill()
    lc.shadowBlur=0
    if(lit){lc.fillStyle='#fff';lc.beginPath();lc.arc(x,y,4.25,0,TAU);lc.fill()}
   }
   leds.needsUpdate=true;lastBlink=on
  }
  if(lastSpeed===speed&&lastGear===gear&&lastCharge===charge&&lastLap===lap&&lastPosition===g.place&&lastMode===mode)return
  if(lastGear===gear&&lastMode===mode&&time>lastUpdate&&time-lastUpdate<.041)return
  lastSpeed=speed;lastGear=gear;lastCharge=charge;lastLap=lap;lastPosition=g.place;lastMode=mode;lastUpdate=time
  box(0,0,600,336,'#020911')
  box(0,0,600,8,g.boosting?'#35eaff':'#ff641d')
  box(274,13,147,300,'#0b192a')
  box(275,15,5,297,'#293d4f')
  box(420,15,5,297,'#293d4f')
  const white='#f5faff',aqua='#6beeff',gold='#ffd55e',muted='#97afc7'
  text(140,58,'KM/H',42,aqua)
  text(139,207,speed,156,white,'"Barlow Condensed"')
  text(350,58,'GEAR',40,muted)
  text(349,233,gear,211,g.brake?'#ff5b32':gold,'"Barlow Condensed"')
  text(514,58,g.roam?'JOB':'LAP',38,muted)
  text(515,133,'0'+lap,78,white,'"Barlow Condensed"')
  text(514,181,g.roam?'HEAT':'POS',g.roam?31:36,muted)
  text(515,255,(g.roam?'':'P')+g.place,74,white,'"Barlow Condensed"')
  text(140,270,g.boosting?'DEPLOY':g.brake?'BRAKE':g.slip?'TOW':'ERS  '+charge+'%',40,g.brake?'#ff572e':aqua)
  for(let i=0;i<24;i++)box(18+i*23.6,292,19,29,i*4.167<charge?aqua:'#19334e')
  dash.needsUpdate=true
 }
 return {dash,leds,refresh}
}
function makeWheel(m,display){
 const b=new Parts()
 const mirrorShape=(p)=>[...p,...p.slice().reverse().map(([x,y])=>[-x,y])]
 const edge=mirrorShape([[98,124],[120,111],[157,103],[177,86],[178,20],[169,1],[181,-57],[174,-74],[117,-98],[99,-122]])
 b.plate(m.rubber,edge,-26,24,5)
 b.plate(m.face,edge,1,3,1,[-182,-128,364,256])
 b.plate(m.black,[[-99,82],[99,82],[99,-30],[-99,-30]],5,1,4)
 b.append(new T.PlaneGeometry(195,109),unlit(0xffffff,display.dash),0,26,10.2)
 const rev=unlit(0xffffff,display.leds);rev.transparent=true;rev.depthWrite=false
 b.append(new T.PlaneGeometry(188,21),rev,0,109,6.5)
 for(let d of [-1,1]){
   // Oval grip, open bottom and shifter paddles
   const grip=[[d*154,83,-8],[d*193,95,-9],[d*218,87,-9],[d*229,54,-8],[d*223,12,-15],[d*226,-40,-16],[d*210,-87,-10],[d*165,-83,-11],[d*130,-77,-10]]
   b.cable(m.handgrip,grip,19,30,10)
   b.cable(m.orange,grip.slice(0,4).map(([x,y,z])=>[x,y+6,z+17]),2.25,12)
   b.plate(m.steel,[[158,70],[192,82],[204,68],[200,9],[167,1]].map(([x,y])=>[x*d,y]),-51,6,2)
   // Pairs of thumb buttons in real machined recesses
   for(let j=0;j<4;j++){
    let x=(j%2?155:127)*d,y=j<2?(j%2?70:77):j%2?25:31
    let color=(d<0?[m.red,m.sky,m.white,m.amber]:[m.green,m.white,m.red,m.blue])[j]
    b.disk(m.steel,x,y,7,10.8,4,11,14)
    b.disk(m.black,x,y,10,9.5,2,9,14)
    b.disk(color,x,y,13,8.5,6.5,7,18)
   }
   b.box(m.black,139*d,-21,7,35,24,6)
   for(let i=0;i<6;i++)b.box(i===2?m.amber:m.steel,139*d,-30+i*3.4,13,26,1.6,6)
   b.box(m.orange,d*111,18,5,2,67,1)
 }
 for(let k=-1;k<=1;k++){
  const x=k*70,y=-76
  b.disk(m.black,x,y,9,22,6)
  b.disk(m.steel,x,y,12,19.4,5)
  for(let i=0;i<16;i++){
   let a=i*PI/8
   b.box(m.darkSteel,x+Math.sin(a)*18,y+Math.cos(a)*18,15,5,5,10,-a)
  }
  let metal=[m.orange,m.blue,m.amber][k+1],a=[.35,-.54,1.13][k+1]
  b.disk(metal,x,y,20,18,7,15,16)
  b.disk(m.black,x,y,25,13,4,11,16)
  b.box(m.white,x+Math.sin(a)*8,y+Math.cos(a)*8,29,3,14,4,-a)
 }
 return b
}
function makeGloves(b,m){
 for(let d of [-1,1]){
  let pts=A=>A.map(([x,y,z])=>[x*d,y,z])
  let loft=(mat,p,n=18,e=.79)=>b.loft(mat,p,d,Math.min(14,n),e)
  let cable=(mat,arr,r,steps=8)=>b.cable(mat,pts(arr),r,steps,6)
  // Palm. Wrist rolls out behind the thumb as it meets the cuff.
  loft(m.fabric,[
   [299,-116,51,51,39,.43],[286,-90,45,53,42,.43],[267,-63,38,53,39,.35],
   [249,-33,36,57,38,.2],[244,-3,37,56,33,.12],[240,31,35,51,30,.14],
   [233,56,29,40,26,.1],[231,66,19,29,19,.1],[230,72,13,10,9,.1]
  ])
  // Curled fingers, split at the outer knuckles
  for(let i=0;i<4;i++){
    let y=51-i*22,x=235+Math.sin(i*1.03)*9
    let p=pts([[x-29,y-8,-12],[x-23,y,-31],[x+9,y,-43],[x+21,y,-27],[x+23,y,-4],[x+14,y+1,18],[x+3,y+1,39]])
    b.cable(i===0?m.gloveOrange:m.fabric,p,12.5-i*.38,14,9)
    cable(m.suede,[[x+21,y+6,-29],[x+24,y+7,-1],[x+17,y+7,28]],1.4)
  }
  // Top grain leather padded panel on the back of each hand.
  loft(m.gloveOrange,[
   [268,-64,62,28,7,.4],[259,-54,61,39,16,.35],[251,-37,61,45,18,.27],
   [248,-3,60,48,17,.12],[245,22,56,44,17,.1],[243,41,46,38,18,.14],
   [236,59,33,29,17,.09],[230,67,20,21,14,.09],[229,68,13,14,8]
  ],16,.75)
  // Thumb comes over the inside of the wheel toward its switch bank.
  cable(m.fabric,[[222,-24,47],[205,-6,44],[187,10,41],[179,25,37],[183,38,34]],19,13)
  cable(m.gloveOrange,[[205,-5,55],[193,11,53],[186,21,49],[186,29,48]],11,10)
  cable(m.suede,[[180,7,52],[179,15,52],[175,26,49]],2)
  cable(m.fabric,[[178,26,36],[181,35,34],[186,42,30]],15)
  // Cuff, articulated crease and sewn piping
  loft(m.fabric,[
    [307,-121,55,62,45,.44],[301,-107,55,64,48,.46],[285,-81,52,63,46,.42],[275,-74,47,58,43,.42],
    [272,-71,47,58,40,.4],[265,-58,45,56,38,.4]
  ],18,.82)
  loft(m.gloveOrange,[[299,-107,56,64,48,.46],[298,-104,56,65,49,.46],[293,-95,54,65,49,.43],[292,-94,54,63,47,.43]],16,.82)
  loft(m.white,[[288,-86,52,65,48,.42],[287,-83,52,65,48,.42]],18,.82)
  cable(m.suede,[[222,45,58],[214,33,62],[208,17,66],[202,-7,71],[209,-28,71],[222,-48,69]],2.1,13)
  cable(m.suede,[[275,40,56],[285,17,66],[297,-6,69],[302,-24,68],[299,-40,68]],3,11)
  cable(m.white,[[277,32,58],[287,9,68],[290,-8,72],[295,-18,71]],1.5,10)
  // Reinforced knuckle channels. Independent stripes follow the glove crown.
  for(let i=0;i<3;i++){
   const y=38-i*6
   cable(m.fabric,[[217,y-10,68+i],[239,y-5,69+i*1.7],[257,y,66+i*2],[276,y+6,56+i*2]],2.15,8)
  }
  // Wing logo. Mounted on the crown instead of a floating rectangle.
  for(let k=0;k<3;k++){
   let x=234+k*10,y=-9+2*k
   b.box(m.white,d*x,y,79,6,29,2,d*-.32)
  }
  cable(m.suede,[[233,-40,77],[253,-37,80],[272,-31,77],[289,-24,70]],2.1)
  // Stitched outer thumb and cut-and-sew faux leather strips
  cable(m.fabric,[[249,-58,81],[265,-51,78],[281,-45,72]],3)
 }
}
function makeArm(m,d){
 const a=new Parts()
 const loft=(mat,p)=>a.loft(mat,p,d,16,.84)
 loft(m.fabric,[
  [0,-540,42,121,91],[0,-404,23,111,96],[0,-295,18,99,84],[0,-155,10,76,66],
  [0,-146,10,80,65],[0,-138,10,75,65],[0,-98,4,69,59],[0,-82,5,72,58],[0,-78,4,67,55],[0,-25,0,62,53],[0,8,0,54,40],[0,24,0,47,37]
 ])
 loft(m.gloveOrange,[[0,-390,31,110,94],[0,-286,22,101,87],[0,-158,15,79,66],[0,-144,14,80,66],[0,-134,9,73,64],[0,-98,6,70,59],[0,-95,5,68,58]])
 loft(m.white,[[0,-109,7,74,62],[0,-99,7,73,60]])
 loft(m.suede,[[0,-90,6,73,60],[0,-87,6,72,59]])
 for(let i=0;i<2;i++)a.cable(m.suede,[[d*(-62+i*103),-310,96],[d*(-49+i*87),-190,82],[d*(-48+i*90),-114,65],[d*(-45+i*87),-81,55]],3)
 const mount=new T.Group()
 a.flush(mount,m.solid)
 return mount
}
function makeTub(m){
 let body=new Parts()
 body.box(m.deep,0,-358,-318,4400,548,30)
 body.box(m.deep,0,-200,-318,882,468,30)
 body.box(m.rubber,0,-82,-287,425,297,20)
 body.disk(m.deep,0,-17,-243,131,64)
 body.disk(m.darkSteel,0,-17,-207,123,6)
 body.disk(m.deep,0,-17,-185,119,42)
 body.disk(m.rubber,0,-19,-151,85,33)
 body.box(m.black,0,-153,-158,129,190,44)
 // A stepped coaming, from the narrow central nose to the side impact shells.
 const prof=[
  [0,111,-330],[138,109,-326],[192,106,-310],[247,103,-289],[286,95,-250],
  [330,77,-195],[361,52,-134],[404,22,-34],[473,-5,90],[570,-31,230],
  [674,-40,331],[840,-45,409],[1100,-40,462]
 ]
 for(let d of [-1,1]){
  function band(mat,y1,z1,x1,y2,z2,x2){
   let pairs=prof.map(([x,y,z],i)=>[[x+x1*Math.min(1,i),y+y1,z+z1],[x+x2*Math.min(1,i),y+y2,z+z2]])
   body.strip(mat,pairs,d,3)
  }
  band(m.darkSteel,0,-9,0,-6,4,0)
  band(m.orange,-5,2,0,-12,17,5)
  band(m.blood,-12,17,5,-25,23,10)
  band(m.weave,-25,23,10,-82,34,17)
  band(m.rubber,-82,34,17,-244,44,30)
  band(m.white,-25,23.5,10,-28,26,12)
  band(m.deep,-75,34.5,17,-81,34.5,17)
  let rail=prof.slice(2).map(([x,y,z])=>[d*(x+3),y-6,z+6])
  body.cable(m.orange,rail,5,24)
  let edge=prof.map(([x,y,z])=>[d*x,y-28,z+28])
  body.cable(m.black,edge,8,20)
  // Outer air deflector. Stepped orange lip and fine bright pinstripe.
  const shoulder=[[302,85,-240],[385,64,-175],[476,43,-105],[600,24,-10],[716,12,96],[826,-1,183],[960,-12,252],[1300,-22,362]]
  body.strip(m.weave,shoulder.map(([x,y,z],i)=>[[x,y,z],[prof[i+4][0],prof[i+4][1]-13,prof[i+4][2]]]),d)
  body.cable(m.steel,shoulder.map(([x,y,z])=>[x*d,y-3,z-1]),7,18)
  const crest=shoulder.map(([x,y,z])=>[x*d,y-4,z+6])
  body.cable(m.orange,crest,5,16)
  body.strip(m.orange,shoulder.map(([x,y,z])=>[[x,y-1,z+5],[x+65,y-28,z+22]]),d)
  body.strip(m.blood,shoulder.map(([x,y,z])=>[[x+65,y-28,z+22],[x+73,y-37,z+23]]),d)
  body.strip(m.weave,shoulder.map(([x,y,z])=>[[x+73,y-37,z+23],[x+158,y-177,z+60]]),d)
  body.cable(m.white,shoulder.map(([x,y,z])=>[d*(x+71),y-33,z+25]),1.65,14)
  // Gauges are inset in the shadow between the front and side fairings.
  body.plate(m.black,[[254,52],[314,29],[390,-51],[389,-169],[131,-219],[123,43]].map(([x,y])=>[x*d,y]),-162,15,6)
  for(let j=0;j<4;j++)body.box(m.darkSteel,d*(281+j*10),25-j*12,-133,28,4,5,d*(-.42))
  body.disk(m.steel,293*d,7,-125,5)
  body.disk(m.black,293*d,7,-122,3)
 }
 return body
}
export function createCockpit(){
 const display=displayDrawers()
 const carbon=painted(256,256,(c,w,h)=>carbonPattern(c,w,h,8),true)
 const m={
   solid:compactLight(),
   face:std(0xfafaff,8,0x202a30,painted(1092,768,graphic)),
   weave:std(0xaab3c9,27,0x555962,carbon),
   black:std(0x060912,28,0x1a2128),
   rubber:std(0x141923,14,0x232a39),
   deep:std(0x080b12,20,0x0b1015),
   fabric:std(0x151d29,7,0x1c2029),
   suede:std(0x222835,15,0x363949),
   handgrip:std(0x101622,9,0x383d44),
   steel:std(0x8f9da9,37,0xadc4ce),
   darkSteel:std(0x394150,28,0x7b8799),
   orange:std(0xff3c05,29,0xe2c9bf),
   gloveOrange:std(0xfd4008,8,0x52413c),
   blood:std(0x801203,31,0xb34b2c),
   white:std(0xf8faff,16,0x41425a),
   amber:std(0xffb703,13,0xfaf9ab),
   red:std(0xff0e21,17,0xffaaa5),
   green:std(0x2aef65,24,0xb6ffc3),
   sky:std(0x00cfea,18,0xaceeff),
   blue:std(0x0a5aec,18,0xaaaaff),
   light:unlit(0xdff9ff)
 }
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(2*Math.atan(.33)*180/PI,1,30,3000)
 camera.position.z=1500
 const cell=new T.Group(),wheel=new T.Group()
 scene.add(cell);cell.add(wheel)
 makeTub(m).flush(cell,m.solid)
 const parts=makeWheel(m,display);makeGloves(parts,m);parts.flush(wheel,m.solid)
 let armL=makeArm(m,-1),armR=makeArm(m,1)
 cell.add(armL,armR)
 const sky=new T.HemisphereLight(0xc5e7ff,0x724f50,1.35)
 const key=new T.DirectionalLight(0xffece1,1.6),left=new T.DirectionalLight(0x1ee4ff,2.55),right=new T.DirectionalLight(0xff5099,2.72)
 key.position.set(.25,.67,1);left.position.set(-1,.32,-.82);right.position.set(1,.3,-.79)
 scene.add(sky,key,left,right)
 let prev=0,r=0,aspectLast=0
 const resize=aspect=>{
   const span=clamp(aspect/.98,.482,1)
   camera.aspect=aspect
   camera.updateProjectionMatrix()
   camera.projectionMatrix.elements[9]=.675+.245*(1-span)
   camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
   cell.scale.set(span,span,span)
   aspectLast=aspect
 }
 const positionArm=(arm,side)=>{
   const cos=Math.cos(r),sin=Math.sin(r),x=side*297*cos+100*sin,y=side*297*sin-100*cos
   arm.position.set(x,y,49)
   arm.rotation.z=Math.atan2(side*515-x,y+465)
 }
 const draw=(renderer,g,time,aspect)=>{
   if(aspect!==aspectLast)resize(aspect)
   let dt=clamp(time-prev,0,.08)
   prev=time
   const steer=g.steering??g.turn
   r+=(-clamp(steer,-1,1)*.78-r)*(1-Math.exp(-dt*21))
   const speed=clamp(g.v/90,0,1)
   wheel.rotation.z=r
   cell.rotation.z=g.stable?0:Math.sin(time*34)*speed*.0015
   cell.position.y=g.stable?0:clamp((g.shake||0)*Math.sin(time*31)*6+speed*Math.sin(time*21)*.59,-9,9)
   positionArm(armL,-1);positionArm(armR,1)
   key.intensity=1.42+Math.cos((g.s||0)*.16)*.19
   left.intensity=2.53+.41*Math.sin((g.s||0)*.063)
   right.intensity=2.65-.44*Math.sin((g.s||0)*.094)
   m.solid.uniforms.light.value.set(key.intensity,left.intensity,right.intensity)
   display.refresh(g,time)
   const a=renderer.autoClear
   renderer.autoClear=false;renderer.clearDepth()
   renderer.render(scene,camera)
   renderer.autoClear=a
 }
 // The same shader and materials are reused by the tub, gloves and sleeves.
 // Destroy GPU resources once when the world is unloaded, not on a camera toggle.
 function dispose(){
  const released=new Set()
  function drop(resource){
   if(resource&&!released.has(resource)){
    released.add(resource)
    resource.dispose()
   }
  }
  scene.traverse(n=>{
   drop(n.geometry)
   drop(n.material?.map)
   drop(n.material)
  })
  scene.clear()
 }
 return {draw,dispose}
}

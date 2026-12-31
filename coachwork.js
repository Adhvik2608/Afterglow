// One continuous shell for the GT family. Cross sections meet at the
// shoulder, sill and wheel openings. Normals follow the surface in both
// directions. A separate grid at each panel break keeps the crease sharp.
export function coachwork({V,patch,box,hinge,id,shape}){
 const black=0x080c11,carbon=0x171c23,steel=0x7d8c99,alloy=0xb6bec6,red=0xff0725,paint=0xffffff,glass=0x0c1b29
 const coupe=shape==='coupe'
 const arc=(count,fn)=>Array.from({length:count},(_,i)=>fn(i))
 function panel(rows,material,opening){
   const end=rows.length-1,last=rows[0].length-1
   for(let i=0;i<=end;i++)for(let j=0;j<=last;j++){
     const along=rows[Math.min(i+1,end)][j].clone().sub(rows[Math.max(0,i-1)][j])
     const across=rows[i][Math.min(j+1,last)].clone().sub(rows[i][Math.max(0,j-1)])
     if(rows[i][j].x===0)across.y=across.z=0
     rows[i][j].shading=along.cross(across).normalize()
   }
   for(let i=0;i<end;i++)for(let j=0;j<last;j++){
     const kind=material(i,j)
     hinge(!!opening&&opening(i,j))
     patch(rows[i][j],rows[i+1][j],rows[i+1][j+1],rows[i][j+1],kind===1?paint:kind===2?glass:carbon,kind)
   }
   hinge(false)
 }
 // Wheel arch tangent points are the ends of each quarter panel.
 const r=.402,axle=1.446
 const wheel=end=>arc(11,i=>{
   const a=(i/10-.5)*Math.PI
   return [end*axle+r*Math.sin(a),.364+r*Math.cos(a)]
 })
 const sections=[[-2.35],[-2.25],[-2.095],[-1.946],...wheel(-1),[-.93],[-.52],[.01],[.53],[.84],[.984],...wheel(1),[1.988],[2.16],[2.26],[2.32]]
 const taper=(t)=>Math.max(0,Math.min(1,t))
 for(const s of [-1,1]){
   const flank=sections.map(([z,arch])=>{
     const front=z<0,end=Math.abs(z),haunch=Math.exp(-((end-1.49)**2)*2.35)
     const nose=front?taper((end-1.39)/.96):0,tail=front?0:taper((end-1.56)/.76)
     const w=.977+(.136+(front?-.023:0))*haunch-.148*nose**4-.101*tail**3
     const h=.799+.095*haunch-.241*nose*nose-.061*tail*tail+(front?-.028:.019)
     const top=h-(.039+.066*haunch)*(1-nose*.64)
     const edge=arch??.155
     const waist=h-.128
     const zc=z-.009*tail+.018*nose
     return [V(0,top+.017,z),V(.53*s*w,top,z),V(.735*s*w,h-.019,z),V(.854*s*w,h,zc),
       V(.947*s*w,h-.028,zc),V(.994*s*w,h-.074,zc),V(s*w,Math.max(waist,edge+.027),zc),
       V(s*(w-.008),Math.max(edge+.015,waist*.58+edge*.42),zc),V(s*(w-.036),edge,zc)]
   })
   panel(flank,(_,j)=>j===7?0:1,(i,j)=>s<0&&j>=4&&sections[i][0]>=-.93&&sections[i][0]<.53)
   for(const end of [0,flank.length-1]){
     const row=flank[end]
     for(let j=0;j<8;j++){
       const a=row[j],b=row[j+1]
       const cap=v=>V(v.x,.154,end?2.32:-2.35)
       if(j<5){
         const lip=v=>V(v.x,end?.67:.435,v.z)
         patch(a,b,lip(b),lip(a),paint,1)
         patch(lip(a),lip(b),cap(b),cap(a),black)
       }
     }
   }
   // An inset lip and liner leave a visible clearance around each tyre.
   for(let i=0;i<flank.length-1;i++){
     const a=flank[i][8],b=flank[i+1][8]
     const liner=v=>V(.77*s,v.y,v.z)
     patch(a,b,liner(b),liner(a),black)
     if(sections[i][1]&&sections[i+1][1]){
       const lip=v=>V(s*1.124,v.y,v.z)
       const edge=v=>V(s*1.119,v.y+.028,v.z+(v.z-Math.sign(v.z)*axle)*.075)
       patch(a,b,lip(b),lip(a),black)
       patch(lip(a),lip(b),edge(b),edge(a),paint,1)
       patch(edge(a),edge(b),flank[i+1][6],flank[i][6],paint,1)
     }else{
       const sill=v=>V(s*(Math.abs(v.x)-.01),.152,v.z)
       patch(a,b,sill(b),sill(a),carbon)
     }
   }
   // Curved windscreen and roof. The black reveal is part of the glass
   // surround. The forward side window follows the opening driver's door.
   const roof=1.232+(id%3)*.026+(coupe?.027:0)
   const canopy=[[-1.196,.754,.81],[-.94,.932,.757],[-.528,roof-.083,.696],[-.343,roof-.014,.668],[-.194,roof+.009,.656],
     [.183,roof+.018,.65],[.536,roof-.004,.659],[.737,roof-.043,.677],[.918,roof-.107,.712],[1.243,.961,.775],[1.621,.815,.817]]
   panel(canopy.map(([z,y,w],i)=>[0,.47,.79,.972,1].map(u=>V(s*w*u,y+.043*(1-u*u),z+u*u*(i<4?.081:i>=7?-.044:0)))),(i,j)=>j===3||i>=3&&i<7?1:2)
   const side=canopy.map(([z,y,w],i)=>{
     const base=V(s*(.861-.017*Math.cos(z*2)),.735+.052*Math.abs(z),z)
     const top=V(s*w,y,z+(i<4?.081:i>=7?-.044:0))
     const mid=t=>top.clone().lerp(base,t).add(V(.014*s*Math.sin(t*Math.PI),0,0))
     return [top,mid(.077),mid(.56),mid(.89),base]
   })
   panel(side,(i,j)=>i===0||i>=8||j===0||j===3?1:2,(i,j)=>s<0&&i>=1&&i<6&&j>0)
   for(const i of [1,6,8]){
     for(let j=0;j<4;j++){
       const edge=(n,d)=>side[i][n].clone().add(V(.006*s,0,d))
       patch(edge(j,0),edge(j+1,0),edge(j+1,.03),edge(j,.03),i===1?paint:carbon,i===1?1:0)
     }
   }
   // Swept mirror cap and recessed silvered glass.
   hinge(s<0)
   box(s*.923,.86,-.588,.223,.037,.06,black)
   const mirror=(k,u)=>V(s*(1.068+Math.sin(u)*k*.143),.91+Math.cos(u)*k*.067,-.59+.034*Math.sin(u))
   for(let j=0;j<10;j++){
     const a=j*Math.PI/5,b=a+Math.PI/5
     const face=(u,k,z)=>mirror(k,u).add(V(0,0,z))
     patch(face(a,1,.04),face(b,1,.04),face(b,.51,-.077),face(a,.51,-.077),paint,1)
     patch(face(a,.51,-.077),face(b,.51,-.077),face(b,0,-.091),face(a,0,-.091),carbon)
     patch(face(a,1,.04),face(b,1,.04),face(b,.83,.041),face(a,.83,.041),black)
     patch(face(a,.83,.041),face(b,.83,.041),face(b,0,.033),face(a,0,.033),steel,13)
   }
   box(s*.998,.641,.258,.026,.024,.159,carbon)
   hinge(false)
   // Sill blades, recessed cooling channel and dark rear quarter inlet.
   const sideFace=(a,b,c,d,col,k=0)=>patch(...[a,b,c,d].map(([x,y,z])=>V(x*s,y,z)),col,k)
   sideFace([1.018,.167,-1.045],[1.043,.251,-1.034],[1.088,.301,1.043],[1.063,.163,1.043],carbon)
   sideFace([1.018,.15,-1.045],[1.018,.167,-1.045],[1.063,.163,1.043],[1.063,.14,1.043],paint,1)
   sideFace([1.026,.299,.008],[1.066,.578,.594],[1.105,.663,.976],[1.087,.302,.992],black)
   sideFace([1.026,.299,.008],[1.087,.302,.992],[1.088,.342,.993],[1.024,.323,-.008],paint,1)
   for(let j=0;j<3;j++)box(s*(1.079+.005*j),.445,.715+.078*j,.017,.183+.043*j,.027,carbon)
   // The front opening and light guides follow the rake of the hood.
   const front=(x,y)=>V(s*x,y,-2.381+.045*Math.max(0,x-.68)+.112*Math.max(0,y-.43))
   const nose=(x,X,y,Y,col,k=0)=>patch(front(x,y),front(X,y+.031),front(X,Y+.031),front(x,Y),col,k)
   nose(.414,.879,.409,.519,black)
   patch(front(.414,.519),front(.879,.55),V(s*.883,.573,-2.25),V(s*.414,.55,-2.31),carbon)
   patch(front(.879,.44),front(.879,.55),V(s*.883,.573,-2.25),V(s*.883,.44,-2.25),black)
   const strip=(x,X,y,Y,col,k,z)=>patch(...[front(x,y),front(X,y+.031),front(X,Y+.031),front(x,Y)].map(v=>v.add(V(0,0,z))),col,k)
   strip(.435,.863,.487,.508,0xd4f5ff,3,-.005)
   for(let i=0;i<3;i++)strip(.566+i*.086,.633+i*.086,.434+.005*i,.466+.005*i,0xb2d6f0,3,-.007)
   strip(.851,.877,.431,.497,0xff9d3e,3,-.009)
   box(s*.73,.307,-2.351,.407,.168,.062,black)
   for(let k=0;k<3;k++)box(s*.739,.262+k*.042,-2.384,.307,.011,.015,carbon)
   box(s*.498,.31,-2.376,.044,.204,.047,paint,1)
   // Curved smoked lens, twin light pipes and three inset brake segments.
   const rear=(x,h,d=0)=>V(s*x,h+.042*x*x,2.361-.025*x*x+d)
   const lens=(x,X,y,Y,col,k=0,d=0)=>patch(rear(x,y,d),rear(X,y,d),rear(X,Y,d),rear(x,Y,d),col,k)
   lens(0,.916,.447,.645,0x14131a)
   lens(0,.914,.646,.682,paint,1)
   lens(0,.908,.591,.616,red,4,.004)
   lens(.338,.908,.494,.584,0x380510,0,.004)
   lens(.389,.918,.501,.517,red,4,.007)
   for(let i=0;i<3;i++){
     const x=.485+.139*i
     patch(rear(x,.531,.009),rear(x+.064,.531,.009),rear(x+.099,.574,.009),rear(x+.036,.574,.009),red,4)
   }
   patch(rear(.909,.497,.008),rear(.909,.613,.008),V(s*1.023,.687,2.156),V(s*1.023,.651,2.156),red,4)
   lens(.346,.898,.184,.441,carbon)
   for(let k=0;k<3;k++)lens(.39,.871,.353+k*.028,.369+k*.028,black,0,.006)
   lens(.722,.875,.396,.409,red,4,.009)
   // Rolled metal exhaust with a recessed bore.
   const pipe=(a,r,z)=>V(s*.641+Math.sin(a)*r*1.36,.288+Math.cos(a)*r,z)
   for(let j=0;j<18;j++){
     const a=j*Math.PI/9,b=a+Math.PI/9
     const sleeve=(r,R,z,Z,col,k=0)=>patch(pipe(a,r,z),pipe(b,r,z),pipe(b,R,Z),pipe(a,R,Z),col,k)
     sleeve(.083,.084,2.325,2.412,steel,13)
     sleeve(.084,.067,2.412,2.418,alloy,13)
     sleeve(.067,.054,2.418,2.354,black)
     sleeve(.054,0,2.356,2.356,black)
   }
   for(let i=0;i<3;i++)box(s*(.146+.131*i),.165,2.288,.019,.116,.24,carbon)
   box(s*.904,.198,2.331,.044,.117,.106,carbon)
 }
 // Inner door card and sill are revealed during boarding.
 box(-.817,.591,-.172,.045,.519,1.45,black)
 box(-.825,.682,-.163,.044,.032,1.419,steel)
 box(0,.821,-.669,1.526,.107,.324,black)
 box(0,.791,.021,1.621,.052,1.332,black)
 for(const s of [-1,1]){
   box(s*.435,.887,.258,.446,.351,.116,carbon)
   box(s*.435,1.066,.276,.26,.134,.125,black)
 }
 box(0,.173,-2.369,1.929,.049,.154,carbon)
 box(0,.294,-2.364,.991,.195,.043,black)
 for(let k=-6;k<=6;k++)box(k*.07,.302,-2.395,.009,.134,.012,0x37424a)
 box(0,.363,2.346,.681,.234,.044,black)
 box(0,.464,2.371,.614,.017,.032,steel)
 box(0,.191,2.305,1.861,.04,.106,carbon)
 // Small two-piece chevron centred below the continuous tail strip.
 for(const s of [-1,1])patch(V(0,.496,2.374),V(s*.085,.552,2.374),V(s*.041,.552,2.374),V(0,.527,2.374),alloy,13)
}

// Two city blocks wrap around the car. The RGB mips encode shop lights,
// window rows and lamp gantries. Alpha separates the skyline from the sky.
// A small static reflection source avoids extra scene renders per frame.
export function lightStrip(c,w,h){
 let seed=512
 const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 const fill=(color,x,y,b,d)=>{c.fillStyle=color;c.fillRect(x,y,b,d)}
 const hues=['#bee9ff','#ffe3b1','#a6b8fa','#a1f8fc','#ff8261','#ffd7b6']
 const horizon=h*.76
 for(let x=0;x<w;){
   const width=13+Math.floor(29*rnd()),y=Math.floor(6+rnd()*h*.46)
   fill('#0a101d',x,y,width,h-y)
   fill('#243d52',x,y,1,h-y)
   const led=hues[Math.floor(rnd()*hues.length)]
   for(let j=y+3;j<horizon-13;j+=6){
     fill('#112238',x+1,j,width-2,4)
     const lit=rnd()<.46
     for(let i=x+2;i<x+width-4;i+=5){
       c.globalAlpha=lit?.2+.6*rnd():rnd()*.22
       fill(led,i,j,4,3)
     }
   }
   c.globalAlpha=1
   fill(led,x+2,horizon-8,width-4,1.4)
   for(let k=0;k<6;k++)fill(led,x+3+k*1.57,horizon-6,.9,1+rnd()*3)
   fill('#192838',x+2,horizon,width-4,2)
   fill('#8496af',x+2,horizon+3,width-4,1)
   if(x%3===0)fill('#e0efff',x+2,horizon-27,Math.min(14,width),2)
   x+=width
 }
}

// Bake the wide underbody penumbra and four tight tyre contacts once.
// Coordinates match the single instanced ground quad used by all traffic.
export function contactPatch(c,w,h){
 const tile=c.createImageData(w,h)
 const edge=(d,r)=>{const u=Math.max(0,Math.min(1,.5-.5*d/r));return u*u*(3-2*u)}
 for(let j=0;j<h;j++)for(let i=0;i<w;i++){
   const x=Math.abs((i+.5)/w-.5)*3.7,z=Math.abs((j+.5)/h-.5)*6.8
   const a=Math.max(0,x-.74),b=Math.max(0,z-1.89)
   const d=Math.hypot(a,b)-.325
   const body=.68*edge(d,.61)+.25*edge(d,.24)
   const t=Math.hypot(x-.968,(z-1.446)*.61)
   const tyre=.99*edge(t-.177,.14)
   const index=4*(j*w+i)
   tile.data[index]=tile.data[index+1]=tile.data[index+2]=255
   tile.data[index+3]=Math.round(255*Math.max(body,tyre))
 }
 c.putImageData(tile,0,0)
}

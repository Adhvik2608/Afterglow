// Shared drop marker, crew progress strip and on-foot replicas. Loaded only
// when a room is opened. Dressed meshes share the city character geometry.
import {heightAt} from './terrain.js'
import * as T from 'three'
import {dressedModel} from './driver-model.js'
import {poseWalker} from './gait.js'
import {fabric} from './traffic-people.js'

export function replicas(scene,tier){
 const rigs=Array.from({length:tier?6:3},()=>dressedModel(scene))
 const proxy=new T.InstancedMesh(new T.CylinderGeometry(.49,.46,1,7),new T.MeshLambertMaterial(),60*7)
 proxy.frustumCulled=false;proxy.visible=false
 const mat=new T.Matrix4(),rot=new T.Quaternion(),angle=new T.Euler()
 const pos=new T.Vector3(),scale=new T.Vector3(),rgb=new T.Color()
 proxy.setColorAt(0,rgb);scene.add(proxy)
 const actor={x:0,z:0,angle:0,phase:0,slim:false,speed:0}
 let count=0
 function reset(){
   for(let i=0;i<count;i++)rigs[i].mesh.visible=false
   count=proxy.count=0
 }
 function part(x,y,z,w,h,d,colour,pitch){
   const c=Math.cos(actor.angle),s=Math.sin(actor.angle)
   pos.set(actor.x+c*x-s*z,y,actor.z+s*x+c*z)
   rot.setFromEuler(angle.set(pitch,-actor.angle,0,'YXZ'))
   proxy.setMatrixAt(proxy.count,mat.compose(pos,rot,scale.set(w,h,d)))
   proxy.setColorAt(proxy.count++,rgb.setHex(colour))
 }
 function draw(w,g){
   const dist=(w.wx-g.x)**2+(w.wz-g.z)**2
   if(dist>10000)return
   actor.x=w.wx;actor.z=w.wz;actor.angle=w.wa;actor.phase=w.phase
   actor.slim=!!w.driver;actor.speed=Math.abs(w.wv)
   const suit=fabric[w.outfit]||fabric[0],skin=w.driver?0xae7255:0xd5906b
   const y=w.wy+(w.floorY??heightAt(w.wx,w.wz))
   if(count<rigs.length&&dist<(tier?2304:529)){
     const rig=rigs[count]
     rig.show(w.wx,y,w.wz,w.wa,actor.slim,!!w.hat,suit,skin,0x272128,g.day)
     poseWalker(rig,actor,48+count++,g.time)
     return
   }
   const t=Math.sin(w.phase)*Math.min(.63,actor.speed*.31)
   part(0,y+1.15,0,.406,.603,.279,suit,0)
   part(0,y+1.591,0,.24,.277,.236,skin,0)
   part(0,y+1.703,0,.25,.115,.26,w.hat?suit:0x24222a,0)
   for(let j=-1;j<=1;j+=2){
     part(j*.109,y+.474,-j*t*.34,.162,.896,.19,0x242a3f,j*t)
     part(j*.237,y+1.096,j*t*.217,.117,.561,.148,suit,-j*t)
   }
 }
 function finish(){
   proxy.visible=proxy.count>0
   if(proxy.visible)proxy.instanceColor.needsUpdate=proxy.instanceMatrix.needsUpdate=true
   return proxy.count+count
 }
 function dispose(){
   for(const r of rigs){scene.remove(r.mesh);r.mesh.material.dispose()}
   scene.remove(proxy);proxy.dispose();proxy.geometry.dispose();proxy.material.dispose()
 }
 return {draw,reset,finish,dispose}
}

export const callsigns=['Ace','Nova','Echo','Rook']
export const crewColours=[0x62f8e1,0xffaf65,0xe3adff,0x87bbff]
const tint=['#62f8e1','#ffaf65','#e3adff','#87bbff']
// A single sign atlas is prepared on room entry. Moving between gates
// changes the two UV parameters, keeping GPU object counts constant.
function signs(coast){
 const labels=['01    /    EXCHANGE','02    /    LINK VAULT','03    /    CARGO','04    /    BREAKOUT','05    /    EVASION','06    /    SAFEHOUSE']
 if(coast){
   labels[3]='04    /    OCEAN DRIVE'
   labels[4]='05    /    MISTRAL HILLS'
   labels[5]='06    /    STAR TIDE PIER'
 }
 const canvas=document.createElement('canvas')
 canvas.width=512;canvas.height=384
 const c=canvas.getContext('2d')
 c.font='italic 900 34px Arial,sans-serif'
 c.textAlign='center'
 for(let i=0;i<6;i++){
   const top=i*64
   c.fillStyle='#051523';c.fillRect(0,top,512,64)
   c.fillStyle=i===5?'#7cffe3':i===3||i===4?'#ff665e':'#ffbe6b'
   c.fillRect(0,top+2,512,3);c.fillRect(0,top+59,512,3)
   c.fillText(labels[i],256,top+44)
   for(let j=0;j<4;j++){
    c.fillRect(9+j*6,top+15,3,34);c.fillRect(482+j*6,top+15,3,34)
   }
 }
 const atlas=new T.CanvasTexture(canvas)
 atlas.colorSpace=T.SRGBColorSpace;atlas.repeat.set(1,1/6)
 return atlas
}
export function dropZone(scene,route){
 const coast=route==='coast'
 const arch=new T.Group(),signsAtlas=signs(coast)
 scene.add(arch)
 const sign=new T.Mesh(new T.PlaneGeometry(8,1),new T.MeshBasicMaterial({map:signsAtlas,side:T.DoubleSide}))
 sign.position.set(0,5.98,.433)
 arch.add(sign)
 const amber=0xffa44d,blue=0x499bff,red=0xff354b,cyan=0x56ffe1,steel=0x253142,trim=0x5a6b82,ink=0x111625
 const pieces=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshBasicMaterial(),176)
 const m=new T.Matrix4(),rot=new T.Quaternion(),a=new T.Euler(),p=new T.Vector3(),s=new T.Vector3(),rgb=new T.Color()
 pieces.frustumCulled=false;pieces.setColorAt(0,rgb);arch.add(pieces)
 const floor=new T.Mesh(new T.PlaneGeometry(2,2).rotateX(-Math.PI/2),new T.ShaderMaterial({
   transparent:true,depthWrite:false,blending:T.AdditiveBlending,
   uniforms:{t:{value:0},tint:{value:new T.Color()},hold:{value:0}},
   vertexShader:'varying vec2 v;void main(){v=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
   fragmentShader:`
    varying vec2 v;uniform float t,hold;uniform vec3 tint;
    void main(){
      float r=length(v);
      if(r>1.)discard;
      float k=fract(atan(v.x,v.y)*.159155);
      float dash=smoothstep(.07,.1,fract(k*32.+t*.32));
      float rim=smoothstep(.965,.984,r)*dash;
      float scan=smoothstep(.84,1.,fract(k+t*.33));
      float meter=step(k,hold)*smoothstep(.885,.899,r)*(1.-smoothstep(.914,.925,r));
      float pulse=.135+.045*cos(t*3.5);
      gl_FragColor=vec4(tint*1.23,clamp(rim+.36*scan+.24*pow(r,6.)+meter+pulse,0.,1.));
      #include <colorspace_fragment>
    }`
 }))
 scene.add(floor)
 const rays=new T.InstancedMesh(new T.ConeGeometry(2.5,1,14,1,true).translate(0,-.5,0),
   new T.MeshBasicMaterial({transparent:true,opacity:.088,depthWrite:false,blending:T.AdditiveBlending}),2)
 rays.frustumCulled=false;arch.add(rays)
 const down=new T.Vector3(0,-1,0),aim=new T.Vector3()
 let last=-1,warning=0
 function box(x,y,z,w,h,d,col,tilt=0,yaw=0){
   p.set(x,y,z);rot.setFromEuler(a.set(0,yaw,tilt))
   pieces.setMatrixAt(pieces.count,m.compose(p,rot,s.set(w,h,d)))
   pieces.setColorAt(pieces.count++,rgb.setHex(col))
 }
 function layout(step){
   const escape=step===3||step===4,colour=escape?red:step===5?cyan:amber
   pieces.count=0
   box(0,5.98,0,20.6,.84,.79,steel)
   box(0,5.49,0,20.5,.065,.84,colour)
   box(0,6.47,0,20.5,.065,.84,colour)
   for(let i=-1;i<=1;i+=2){
     box(i*9.95,3.15,0,.38,6.3,.47,steel)
     box(i*9.95,.64,0,1.21,1.28,1.5,ink)
     box(i*9.95,3,.27,.118,5.1,.065,colour)
     for(let j=0;j<5;j++){
       box(i*9.95,.21+.211*j,.758,1.16,.077,.07,colour)
       const x=i*(4.6+j*.97)
       box(x,5.98,.41,.13,.81,.05,trim,i*.81)
       box(x,5.98,.41,.13,.81,.05,trim,-i*.81)
     }
     if(escape){
       box(i*8.31,.51,.6,3.61,1,1.08,ink)
       for(let j=0;j<5;j++)box(i*(7.03+j*.63),.51,1.16,.28,.89,.04,0xf7dbb2,i*.48)
     }
   }
   if(step<3){
     // Vault body on the right curb. The combination dial, tumbler and
     // keypad face the street, clear of the central traffic lanes.
     box(10.06,1.55,3.64,1.18,3.1,3.38,ink)
     box(9.47,1.55,3.64,.105,2.83,3.14,trim)
     box(9.38,1.55,3.64,.154,2.57,2.89,steel)
     for(let j=0;j<16;j++){
       const t=j*Math.PI/8
       box(9.28,1.55+.92*Math.sin(t),3.64+.92*Math.cos(t),.14,.172,.19,j%4?trim:colour)
     }
     for(let i=-1;i<=1;i+=2){
       box(9.21,1.55,3.64,.126,.143,1.23,trim)
       box(9.21,1.55,3.64,.126,1.23,.143,trim)
       box(9.14,1.55,3.64,.17,.32,.32,ink)
       box(9.16,1.55,3.64+i*1.29,.16,2.38,.041,colour)
     }
     box(8.58,.6,1.87,.43,1.2,.49,steel)
     box(8.58,1.38,1.87,.79,.51,.57,ink)
     box(8.58,1.42,2.172,.66,.27,.055,step===2?cyan:amber)
   }
   if(step===2||step===5){
     for(let j=0;j<5;j++){
       const x=-8.47+(j%3)*1.24,y=.4+(j>2?.84:0),z=2.43
       box(x,y,z,1.14,.79,1.44,steel)
       for(let i=-1;i<=1;i+=2)box(x+i*.354,y,z,.083,.822,1.46,ink)
       box(x,y+.16,z+.743,.38,.087,.034,colour)
     }
   }
   warning=pieces.count
   pieces.instanceColor.needsUpdate=pieces.instanceMatrix.needsUpdate=true
   signsAtlas.offset.y=(5-step)/6
   last=step
 }
 function update(job,time){
   const show=job.active&&job.stage<6
   floor.visible=arch.visible=show
   if(!show)return
   const step=job.stage,escape=step===3||step===4
   if(last!==step)layout(step)
   arch.position.set(step<=2?0:job.goalX,0,job.goalZ)
   arch.rotation.y=coast?(step===3?-Math.PI*.5:step===5?Math.PI*.5:0):step===4?-Math.PI*.5:0
   floor.position.set(job.goalX,.072,job.goalZ);floor.scale.setScalar(job.radius)
   const u=floor.material.uniforms
   u.t.value=time;u.hold.value=job.progress
   u.tint.value.setHex(job.progress>0||step===5?cyan:escape?red:amber)
   pieces.count=warning
   const sweep=escape?job.elapsed*.001:time
   for(let i=0;i<2;i++){
     const j=i*2-1,col=escape?i?blue:red:step===5?cyan:amber
     const beam=4.67+Math.sin(sweep*1.65+i)*4.47
     box(j*7.5,5.38,0,.93,.29,.53,col)
     box(j*9.95,1.44,.24,.61,.214,.63,Math.sin(sweep*6+j)>.19?col:ink)
     aim.set(-j*beam,-5.37,4+Math.cos(sweep*1.73)*4.8)
     const length=aim.length()
     rot.setFromUnitVectors(down,aim.normalize())
     rays.setMatrixAt(i,m.compose(p.set(j*7.5,5.37,0),rot,s.set(1,length,1)))
     rays.setColorAt(i,rgb.setHex(col))
   }
   if(step===1)box(7.65,1.53+.88*Math.sin(time*3),2.16,3.48,.023,.034,cyan)
   if(escape)box(0,.09,1.25+Math.sin(sweep*1.92)*3.3,16,.035,.103,red)
   pieces.instanceColor.needsUpdate=pieces.instanceMatrix.needsUpdate=true
   rays.instanceColor.needsUpdate=rays.instanceMatrix.needsUpdate=true
 }
 function dispose(){
   scene.remove(floor,arch);signsAtlas.dispose()
   for(const o of [floor,rays,sign,pieces]){o.geometry.dispose();o.material.dispose();if(o.isInstancedMesh)o.dispose()}
 }
 return {update,dispose}
}

// Follow the same nearest-road bends as the city map. The pier entrance
// sits half a block west of its last northbound approach.
export function coastHeading(x,z,job){
 const X=job.goalX,Z=job.goalZ
 if(Math.hypot(X-x,Z-z)<=job.radius)return job.stage===5?'Park inside the ring with your crew':'Cross the gate with your crew'
 const ex=Math.round(X/132)*132
 const sz=Math.round(z/132)*132
 let dx=0,dz=0
 if(Math.abs(z-Z)<12)dx=X-x
 else if(Math.abs(x-ex)>11&&Math.abs(z-sz)>11)dz=Math.round((z+(Z>z?66:-66))/132)*132-z
 else if(Math.abs(x-ex)>11)dx=ex-x
 else dz=Z-z
 const metres=Math.abs(dx||dz)
 const heading=dx?dx>0?'East':'West':dz>0?'South':'North'
 return heading+'   /   '+(metres>=1000?(metres/1000).toFixed(2)+' km':Math.round(metres)+' m')+(job.stage===5?'   ·   Park at the pier':'   ·   Clear the gate')
}

export function crewStrip(c,W,H,g,offline){
 const j=g.coop,stage=j.stage,waiting=j.count<2&&stage<6
 const distance=Math.round(Math.hypot(g.x-j.goalX,g.z-j.goalZ))
 const short=H<480,compact=W<750,small=W<490
 const width=Math.min(W-14,short?Math.min(324,W-258):compact?342:422)
 const w=Math.max(Math.min(268,W-14),width),x=(W-w)*.5
 // Portrait touch layouts put the speedo and minimap below the car card.
 // Reserve their full height. Landscape layouts fit between the two.
 const portrait=!short&&W<620&&W<H
 const y=portrait?(small?164:183):short?61:W<980?99:W<1510?Math.ceil(H*.039+47):16,h=short?73:84
 const cyan='#74ffe2',amber='#ffc277'
 const myBit=1<<j.seat,selfReady=(j.mask&myBit)!==0
 const coast=j.route==='coast'
 const elapsed=j.elapsed||0,seconds=coast?Math.floor(elapsed/60000)+'m '+Math.floor(elapsed%60000/1000)+'s':(elapsed*.001).toFixed(1)+' s'
 const medal=elapsed<=(coast?360000:45000)?'GOLD':elapsed<=(coast?540000:75000)?'SILVER':'BRONZE'
 let title=j.title.toUpperCase(),hint=coast&&stage>=3&&stage<6?coastHeading(g.x,g.z,j):j.hint
 if(stage===1){
   if(g.walking)hint=distance>7?'Walk to the amber terminal':!j.driver?'Stay here · a teammate must drive':'Stay still while the terminal links'
   else hint=j.hacker?'Stop near the vault to cover the link':'One exits with F · another stays in the car'
 }else if(stage===2&&g.walking)hint='Return to the car and press F'
 else if(stage===6){
   title=j.paid?(coast?'$42,500   /   ':'$8,500   /   ')+medal+' GETAWAY':'JOB COMPLETE'
   hint=seconds+'   ·   '+(myBit&j.link?'Vault link':'Getaway driver')+'   ·   Leave from Convoy'
 }else if((stage===3||stage===4)&&selfReady)hint='Gate cleared · wait for your crew'
 else if(stage===5&&selfReady)hint='Stay parked until everyone arrives'
 if(waiting){title='WAITING FOR A TEAMMATE';hint='Send your invite from the Convoy panel'}
 if(offline){title='RECONNECTING';hint='Your last checkpoint is saved'}
 const right=stage===6?'COMPLETE':waiting?'2–4 PLAYERS':j.ready+'/'+j.count+' READY    /    '+distance+' M'
 const left=stage>=3&&stage<6?medal+'    /    '+seconds:(coast?'COAST TO COAST    /    ':'MIDNIGHT RELAY    /    ')+j.count+' OF 4'
 c.save();c.textAlign='left'
 c.fillStyle='#060e1df0';c.beginPath();c.roundRect(x,y,w,h,6);c.fill()
 c.fillStyle=cyan;c.font='700 10px "Barlow Condensed",sans-serif'
 c.fillText(left,x+10,y+13,w*.47)
 c.textAlign='right';c.fillText(right,x+w-10,y+13,w*.46);c.textAlign='left'
 c.font='italic 800 '+(short?15:17)+'px "Barlow Condensed",sans-serif';c.fillStyle=stage===6?amber:'#fff'
 c.fillText(title,x+10,y+(short?30:33),w-20)
 c.font='600 '+(short?11:12)+'px Barlow,sans-serif';c.fillStyle='#d4deed'
 c.fillText(hint,x+10,y+(short?43:49),w-20)
 const members=j.members||myBit
 const tile=(w-20)/Math.max(1,j.count)
 let col=0
 for(let i=0;i<4;i++){
   const bit=1<<i
   if(!(members&bit))continue
   const u=x+10+tile*col++,v=y+h-21,ready=stage===6||j.mask&bit
   const name=i===j.seat?'YOU':callsigns[i].toUpperCase()
   const role=stage===1?(j.link&bit?'LINK':j.drivers&bit?'CAR':''):ready?'OK':''
   c.fillStyle=tint[i];c.fillRect(u,v,6,6)
   c.font='700 10px "Barlow Condensed",sans-serif'
   c.fillText(name+(role?'  '+role:''),u+10,v+6,tile-13)
   if(!ready){c.fillStyle='#070d1c';c.fillRect(u+1,v+1,4,4)}
 }
 const seg=(w-18)/6
 for(let i=0;i<6;i++){
  c.fillStyle=i<stage?cyan:i===stage?'#b56837':'#324257';c.fillRect(x+10+seg*i,y+h-8,seg-3,3)
  if(i===stage){c.fillStyle=amber;c.fillRect(x+10+seg*i,y+h-8,(seg-3)*j.progress,3)}
 }
 c.restore()
}

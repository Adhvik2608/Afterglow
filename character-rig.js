import {contactMaterial} from './character-contact.js'
import {heightAt,grade} from './terrain.js'
import * as T from 'three'
import {fabric} from './traffic-people.js'
import {dressedModel} from './driver-model.js'
import {Limb,reachHip} from './gait.js'
export {Limb}
const {sin,cos,max,min,abs,PI,hypot}=Math
const clamp=(v,l,h)=>max(l,min(h,v)),mix=(a,b,t)=>a+(b-a)*t
function ease(t){return t<=0?0:t>=1?1:t*t*(3-2*t)}
// One skeleton and four IK chains are reused for both drivers. Only the actor
// visible in the current shot submits matrices; contacts are simulation data.
export function driverRig(scene,g){
 const model=dressedModel(scene,true),bone=model.local
 const shadow=new T.Mesh(new T.PlaneGeometry(1.7,1.86).rotateX(-PI*.5),contactMaterial(true))
 const shade=shadow.material.uniforms
 scene.add(shadow)
 const joint=new T.Vector3(),effector=new T.Vector3(),torso=new T.Vector3(),test=new T.Vector3()
 const toeGrade=new Float32Array(2),groundLift=new Float32Array(2),frame=new T.Euler(0,0,0,'YXZ')
 const legs=[new Limb(.438),new Limb(.438)],arms=[new Limb(.323),new Limb(.323)]
 function draw(camera,seat,preview){
   const display=preview&&g.previewDriver
   const driver=g.drivers[g.driver],p=g.character,bike=g.vehicle.shape==='bike',ride=!display&&!g.walking&&bike
   const stowed=!(g.walking||ride||p.entry)
   model.mesh.visible=shadow.visible=false
   if(!display&&(seat||stowed||preview&&g.walking&&hypot(g.x-g.park.x,g.z-g.park.z)>3))return 0
   test.set(display?g.showX:g.x,.92+(display?heightAt(g.showX,g.showZ):(g.walking?p.floorY:undefined)??heightAt(g.x,g.z)),display?g.showZ:g.z).project(camera)
   if(!display&&(abs(test.x)>1.85||abs(test.y)>2.1||test.z>1.001))return 0
   let x=g.x,z=g.z,a=g.a
   const time=display?g.showTime:g.time,t=time+g.driver*2.23
   if(display){x=g.showX;z=g.showZ;a=g.showAngle}
   const boarding=!display&&!!p.entry
   const k=boarding?ease((g.exit-.065)/.894):1
   const shift=boarding?sin(PI*k):0
   if(boarding){
     const reach=ease((k-.073)/.81)
     x=mix(g.park.x,p.boardX,reach)+cos(g.park.a)*(-.36*(1-reach))
     z=mix(g.park.z,p.boardZ,reach)+sin(g.park.a)*(-.36*(1-reach))
     a=g.park.a-.76*shift
   }
   const gait=p.gait,walking=g.walking&&!display&&!boarding
   const rag=walking&&p.ragdoll?.active?p.ragdoll:null
   const weight=rag?rag.weight:0,rising=rag?.stage==='rise'
   const brace=walking?p.balance||0:0,catchSide=brace*p.balanceSide||0
   const swim=walking&&p.mode==='Swim',climb=walking&&(p.mode==='Climb'||p.mode==='Mantle')
   const dropping=walking&&p.mode==='Fall'?ease(abs(p.fallSpeed||0)/7):0
   const stride=walking&&!swim&&!climb&&!rag?gait.blend*(1-dropping):0
   const run=stride*gait.run,sprint=stride*gait.sprint
   const crouch=walking?p.crouch:0,cover=walking?p.lean:0
   const fall=walking?sin(PI*min(1,p.stumble/.55)):0
   const jump=walking?ease(p.height*1.57):0,vault=walking?sin(PI*p.vault):0
   const launch=walking&&p.anticipate>0?sin(PI*p.anticipate/.078):0
   // Bend quickly on impact and recover more slowly. A roof drop loads
   // the knees and shoulders more deeply than a short curb step.
   const descent=walking&&p.height?ease(-p.up/6):0
   const landPhase=walking&&p.land?1-min(1,p.land/p.landTime):0
   const landing=sin(PI*(landPhase+.21*sin(PI*landPhase)))*(.31+1.27*p.impact)
   const sideLoad=walking?p.sideLoad:0
   const breath=.73*sin(t*1.86)+.27*sin(t*2.31+.47)
   const calm=ride||climb||swim?0:(1-stride)*(1-jump)*(1-dropping)
   const sway=.029*sin(t*.62)+.011*sin(t*1.27+.9)
   const cycle=cos(gait.step-.19)*stride,step=stride?gait.support*(1-dropping):0
   const accel=walking?gait.accel:0,turn=walking?(p.cover?p.leftTurn:gait.turn):0
   const bend=ride?p.bank:0
   const waistX=catchSide*.082+.148*cover+.071*fall+step*(.034-.014*run)+calm*sway*(display?1:.82)+.026*sideLoad
   const duck=.165*brace+crouch*.297+fall*.435+landing*.139+launch*.114+jump*.107+vault*.17
   const kerb=min(abs(x-132*Math.round(x/132)),abs(z-132*Math.round(z/132)))
   const ground=heightAt(x,z)
   const surface=(boarding||ride)&&Number.isFinite(g.vehicleY)?g.vehicleY:walking&&Number.isFinite(p.floorY)?p.floorY:ground||(walking||boarding?.157*ease((kerb-10.22)*1.7):0)
   const lift=surface+(walking?p.height:0)-(swim?1.04+.065*sin(t*4.7):0)
   const onGrade=!ride&&!swim&&!climb&&!dropping&&abs(surface-ground)<.05
   const c=cos(a),s=sin(a),scale=driver.build?.968:1.033,width=driver.build?scale*.933:scale
   const gradeX=rising?rag.gradeX:onGrade?clamp(grade(x,z,c,s),-.51,.51):0,gradeF=rising?rag.gradeF:onGrade?clamp(grade(x,z,s,-c),-.51,.51):0
   // Convert the two ground samples back into local ankle coordinates before
   // solving pelvis height. Rooftops and bridges retain their own floor.
   groundLift[0]=groundLift[1]=0
   toeGrade[0]=toeGrade[1]=gradeF
   if((onGrade||rising)&&walking&&!p.height){
     for(let i=0;i<2;i++){
       const foot=gait.feet[i],u=width*(foot.x+(i?1:-1)*(.071*crouch+.082*fall)),v=scale*(foot.z-.073*crouch)
       if(!rising&&foot.y<.15){
         // Tilt each shoe from its own heel and toe. Limit kerb-induced
         // ankle rotation before the IK solver sets the knee target.
         const xx=x+c*u-s*v,zz=z+s*u+c*v
         toeGrade[i]=clamp((heightAt(xx+.112*s,zz-.112*c)-heightAt(xx-.112*s,zz+.112*c))/.224,-.36,.36)
       }
       groundLift[i]=rising?clamp((u*gradeX-v*gradeF)/scale,-.23,.23):clamp((heightAt(x+c*u-s*v,z+s*u+c*v)-ground)/scale,-.23,.23)
     }
   }
   let twist=ride?.14*p.headTurn:cycle*(.122+.086*run+.034*sprint)-.104*turn+calm*(.043*sin(t*.86)+.026)+.439*shift
   const hipRoll=.042*step+.017*calm*breath+.1*gradeX
   let hip=.923-.031*stride+(stride?gait.bob:0)+.0052*breath-duck-.057*dropping
   if(walking&&!jump&&!fall&&!climb&&!swim&&!dropping)hip=min(hip,reachHip(gait,waistX,twist,hipRoll,groundLift[0],groundLift[1]))
   if(boarding)hip-=.419*(1-k)+.098*shift
   if(ride)hip=1.016/scale+.004*breath+p.vibration
   let lean=ride?.607+.213*p.throttle+.26*p.load-.047*p.braking:
       boarding?.148+.489*shift:.041+.564*brace+.061*stride+.103*run+.079*sprint+.115*accel+.21*gradeF*stride+.372*crouch+.918*fall+.482*vault+.01*breath+.13*landing
   let roll=ride?bend*.27:-.24*catchSide-cover*.169-.056*gait.turn*stride-.113*sideLoad-.128*fall-.034*step-calm*.017*sin(t*.94)
   if(rag){
     // Convert world contacts to the existing yaw-local IK space. A
     // side-roll uses both angular degrees of freedom without a yaw cut.
     const root=rag.points[0],head=rag.points[1]
     const X=head.x-root.x,Y=(head.y-root.y)/scale,Z=head.z-root.z
     const u=(X*c+Z*s)/width,v=(Z*c-X*s)/scale
     const push=rising?4*weight*(1-weight):0
     twist*=1-weight
     lean=mix(lean,Math.atan2(-v,Y),weight)+.22*push
     roll=mix(roll,Math.atan2(-u,hypot(v,Y)),weight)
     hip=mix(hip,(root.y-lift)/scale,weight)-.077*push
   }
   const condition=g.career?.vitals?.[g.driver]
   model.lifestyle(condition,g.rain)
   if(!ride&&!boarding)lean+=(condition?.fatigue||0)*.063
   const ch=cos(lean),sh=sin(lean),suit=fabric[driver.outfit],skin=driver.skin??(g.driver?0x986147:0xc98b66)
   const dark=driver.hair??(g.driver?0x311c1e:0x18121a),shoulders=driver.build?.204:.217
   const idleGlance=.056*sin(t*.85)+.043*sin(t*.53)+.248*sin(t*.45)*ease((sin(t*.97)-.51)*3)
   const look=display?.201+idleGlance*.49:ride?p.headTurn+.02*sin(t*1.63):
     .41*p.look-.271*turn+min(1,p.scan)*.43*sin(g.time*3.3)+idleGlance*calm+.38*shift
   const speak=!!(g.talking||g.comms&&g.alertTime>.42&&!boarding&&g.time%2.3<1.85)
   const wind=clamp((display?.051:g.v*(ride?.016:.079))+.068*g.rain+.24*(g.wind||0),0,1)
   model.style?.(driver.haircut??g.driver,driver.style||0,g.driver)
   model.show(x,lift,z,a,driver.build,driver.hat,suit,skin,dark,g.day)
   if(ride){
     // Share the motorcycle's complete contact frame. Rider scale changes
     // neither the saddle height nor the locations of the grips and pegs.
     const up=g.roadPitch??grade(x,z,s,-c),bank=g.roadBank??grade(x,z,c,s)
     frame.set(Math.atan(up)-(g.pitch||0),-a,Math.atan(bank)+g.character.bank)
     model.mesh.rotation.copy(frame)
     model.mesh.position.add(test.set(0,(g.ride??g.vehicle.ride)-g.vehicle.ride,.223).applyEuler(frame))
   }else model.mesh.rotation.set(0,-a,0)
   model.express?.(time,g.driver,look,speak,wind)
   bone(12,waistX,hip,0,0,-twist*.62,hipRoll)
   bone(0,waistX,hip,0,-lean,twist,roll,driver.build?.925:1)
   const headNod=.011*breath+(speak?.033*sin(t*8.2):0)+.012*stride*sin(gait.step*2)+.16*gradeF
   const headX=waistX-.637*(sin(roll)*cos(twist)+cos(roll)*sh*sin(twist))
   const headZ=-.637*(cos(roll)*sh*cos(twist)-sin(roll)*sin(twist))
   bone(1,headX,hip+.639*ch*cos(roll),headZ-.024,headNod-lean*(ride?.19:.34+.52*weight),look*(1-weight),roll*(.37+.55*weight)+.017*sin(t*.89))
   torso.set(waistX-.402*(sin(roll)*cos(twist)+cos(roll)*sh*sin(twist)),hip+.406*ch*cos(roll),headZ*.636)
   const reach=climb?sin(surface*3.12):0
   const mantle=climb&&p.mantleTime?ease(1-p.mantleTime/.16):0
   for(let i=0;i<2;i++){
     const j=i?1:-1,foot=gait.feet[i],phase=cycle*j
     joint.set(waistX+j*.1,hip+hipRoll*j*.096,.061*j*twist)
     const stillX=j*(display?.157:.135),stillZ=j*(display?.093:.068)
     if(ride){
       const support=i===0?1-ease(g.v/5):0
       effector.set(j*(.237+support*.102)/width,mix(.369,.075,support)/scale,mix(-.144,-.289,support)/scale)
     }else if(boarding){
       const out=ease((k-(i?.36:0))/.64)
       effector.set(mix(j*.143,stillX,out),.074+.228*(1-out)+.057*shift,mix(-.48,stillZ,out))
     }else{
       const pull=jump*(1-.7*descent)*(i?.082:.225)+vault*.156+dropping*(i?.09:.176)
       effector.set((walking?foot.x:stillX)+j*(.071*crouch+.082*fall+.088*vault),
        (walking?foot.y:.074)+pull+groundLift[i],(walking?foot.z:stillZ)-.073*crouch+j*(jump*.19+dropping*.105))
     }
     if(climb){
       effector.set(.14*j,mix(.33-.193*j*reach,.074,mantle),mix(-.31,stillZ,mantle))
     }
     if(rag){
       const foot=rag.points[i+2]
       const u=foot.x-g.x,v=foot.z-g.z
       effector.x=mix(j*.15,(c*u+s*v)/width,weight)
       effector.y=mix(.074+groundLift[i],(foot.y-lift)/scale,weight)
       effector.z=mix(j*.076,(c*v-s*u)/scale,weight)
     }
     const knee=legs[i].solve(joint,effector,j*(ride?.329:.067+.46*weight),weight*.74,-1)
     model.link(6+i,joint,knee,.438)
     model.link(8+i,knee,effector,.438)
     const planted=walking&&!p.height?1-ease((foot.y-.103)*5):0
     bone(10+i,effector.x,effector.y,effector.z,rag?-.43*weight+Math.atan(gradeF)*planted:walking?foot.roll-.327*jump+Math.atan(toeGrade[i])*planted:ride?-.11:0,
        (walking?foot.turn:0)-.089*j,Math.atan(gradeX)*planted)
     const sole=i?shade.right.value:shade.left.value
     sole.set(effector.x*model.mesh.scale.x,(effector.z-.055)*model.mesh.scale.z,1-ease((effector.y-groundLift[i]-.078)*4.7))
     const side=j*shoulders
     joint.set(torso.x+side*cos(twist),torso.y+side*sin(roll)+calm*.004*breath,torso.z-side*sin(twist))
     const handRise=.074*stride+.146*run+.066*sprint+(.109+.078*run)*max(0,phase)+.027*abs(phase)
     const counter=phase*(.281+.092*run+.024*sprint)
     effector.set(waistX+j*(.262+.127*jump+.162*fall+.042*run+.295*dropping+.082*landing)+.009*sin(t*1.41+j),
       hip-.187+handRise+jump*(i?.157:.271)+fall*.066+.54*dropping+.011*sin(t*2.1+j)+.108*landing,
       torso.z-.061-counter-.081*run-.148*crouch-.349*fall-.249*vault+.018*sin(t*.93+j))
     if(ride)effector.set(j*.317/width,.947/scale,-.757/scale)
     else if(boarding){
       effector.x-=i?0:shift*.288
       effector.z-=.169*shift
       effector.y+=.192*shift
     }else if(display){
       const rest=.5+.5*sin(t*.55)
       effector.x=j*(.251+.016*rest)
       effector.z=-.061+j*(.035+.043*rest)
       effector.y+=.015+.012*sin(t*1.72+j)
     }else if(vault>.005){
       effector.x=waistX+j*.193
       effector.z=-.425+.243*cos(PI*p.vault)
       effector.y=hip-.169
     }
     if(climb)effector.set(.25*j,mix(1.52+.294*j*reach,.835,mantle),-.42)
     if(swim)effector.set(.42*j,1.19+.26*j*sin(t*6),-.2-.37*j*cos(t*6))
     if(brace){
       effector.x+=j*.26*brace
       effector.y+=.59*brace+.14*catchSide*j
       effector.z-=.45*brace
     }
     if(rag){
       const hand=rag.points[i+4]
       const u=hand.x-g.x,v=hand.z-g.z
       const reach=ease(weight*1.23)
       effector.x=mix(effector.x,(c*u+s*v)/width,reach)
       effector.y=mix(effector.y,(hand.y-lift)/scale,reach)
       effector.z=mix(effector.z,(c*v-s*u)/scale,reach)
     }
     const elbow=arms[i].solve(joint,effector,j*(.164+.372*run+.58*weight),-.54+1.21*weight,.99)
     model.link(2+i,joint,elbow,.323)
     model.link(4+i,elbow,effector,.323)
   }
   shadow.visible=!ride&&!swim&&!climb&&p.mode!=='Fall'
   if(shadow.visible){
     shadow.rotation.set(Math.atan(gradeF),-a,Math.atan(gradeX),'YXZ')
     shadow.position.set(x,.023+(rag?rag.support:surface),z)
     shadow.scale.set(1+.15*weight,1,1+.32*weight)
     shade.opacity.value=(.9-.62*jump)*(1-.63*weight*ease((hip-.64)*4))
   }
   return 1+Number(shadow.visible)
 }
 draw.matrices=model.matrices;draw.mesh=model.mesh
 return draw
}

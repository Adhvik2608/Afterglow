// Reuse the session's mono buffer. All panners, filters, taps and oscillator
// banks live until the AudioContext closes. No asset fetch or per-tick nodes.
import {blockType} from './exterior-grid.js'
import {nearRiverRoad,inRiver,bankX,channel} from './river-plan.js'
const {abs,sin,cos,hypot,max,min,floor}=Math
const ground={}
const emitterY=a=>a.roadY??(inRiver(a.x,a.z)?(nearRiverRoad(a.x,a.z,ground).id<0?0:ground.y):0)
const earFloor=g=>(g.walking?g.character?.floorY:g.vehicleY)??0
// Trace only nearby motors, in short steps that stay inside collision bins.
// Recheck at a slower rate than the mixer, or immediately for a new source.
export function streetTransmission(g,a){
 if(g.room)return .21
 if(!g.surfaces?.probe)return 1
 const x=a.x-g.x,z=a.z-g.z,base=earFloor(g)+(g.walking?1.57:1.12)
 const end=emitterY(a)
 const rise=end+.65-base
 const steps=min(34,Math.ceil(hypot(x,z)*.68))
 for(let j=0;j<steps;j++){
   const u=j/steps,X=g.x+x*u,Z=g.z+z*u,y=base+rise*u
   const h=g.surfaces.probe(X,Z,y-.14,x/steps,z/steps,.27,.31)
   if(h.wall>y+.02||h.above<y+.08||h.floor>y-.08)return .22
 }
 return 1
}
export function acousticZone(g){
 if(g.room)return g.floorCode==='B1'?'garage':'room'
 if(abs(g.x-1716)<11&&abs(g.z+4092)<49&&earFloor(g)<5)return 'tunnel'
 if(inRiver(g.x,g.z)){
   const deck=nearRiverRoad(g.x,g.z,ground)
   if(deck.edge<3&&deck.y-earFloor(g)>2.6)return 'underpass'
 }
 return 'open'
}
const surfaces={
 concrete:[940,264,.086,.081],asphalt:[1430,328,.068,.093],wet:[3480,610,.13,.133],
 grass:[4600,1370,.092,.097],sand:[1760,432,.132,.113],wood:[718,172,.107,.112],
 metal:[3710,1210,.094,.10],gravel:[3200,650,.135,.122]
}
export function underfoot(g){
 if(g.room)return g.floorCode==='B1'||g.room.kind===3?'concrete':'wood'
 const {x,z}=g,tile=blockType(floor(x/132),floor(z/132))
 if(g.character?.mode==='Climb'||abs(z+4092)<9&&x>1350&&x<2082&&earFloor(g)>1)return 'metal'
 if(x>1443&&x<1452&&z< -4248&&z> -4335||abs(x-1449)<9&&abs(z+4216)<12)return 'gravel'
 if(tile==='pier')return 'wood'
 const edge=inRiver(x,z)?nearRiverRoad(x,z,ground).edge:min(abs(x-132*Math.round(x/132)),abs(z-132*Math.round(z/132)))-9
 if(g.character?.mode==='Swim')return 'wet'
 if(edge<2.3)return (g.wetness??g.rain)>.26?'wet':edge<0?'asphalt':'concrete'
 if(['beach','strand','dune','coast'].includes(tile))return 'sand'
 if(['ridge','canyon','port'].includes(tile))return 'gravel'
 return tile==='park'||tile==='garden'||tile==='hills'||inRiver(x,z)?'grass':'concrete'
}
export function fieldAudio(ctx,bus,source,adjust,noise,note,engineFilter){
 const filter=ctx.createBiquadFilter(),send=ctx.createGain(),echo=ctx.createDelay(.3),loop=ctx.createGain()
 filter.type='lowpass';filter.frequency.value=18000;filter.Q.value=.47
 filter.connect(bus);filter.connect(echo);echo.delayTime.value=.081
 engineFilter?.connect(echo)
 echo.connect(loop);loop.gain.value=.26;loop.connect(echo);echo.connect(send);send.gain.value=0;send.connect(bus)
 const voices=Array.from({length:10},(_,i)=>{
   const pan=ctx.createPanner()
   pan.panningModel='equalpower';pan.distanceModel='inverse';pan.refDistance=3;pan.rolloffFactor=.74
   pan.connect(filter)
   const body=i<4||i===6
   const motor=body?source(pan,i===6?'sine':'triangle',null,120):null
   const air=source(pan,'noise','bandpass',600,i===9?5:.86)
   return {pan,motor,air,source:null,until:0,through:1,x:Infinity,y:Infinity,z:Infinity}
 })
 const nearest=new Int16Array(4),scores=new Float32Array(4)
 const target=(p,v,t)=>p.setTargetAtTime(v,t,.065)
 const listener={nearest:null,through:1,heading:0}
 let lastT=-1,lastG,foot=0,phase=0,room,walking,pov,clip,hit=-1,rustle=-1,wood=-1,metal=-1,cone=-1,mode
 function update(g,t){
   const now=g.roam,dt=min(.08,max(0,t-lastT)),changed=lastG!==g
   if(!now&&lastG===g)return
   lastG=g;lastT=t
   const zone=now?acousticZone(g):'open',closed=zone!=='open'
   const facing=listener.heading=g.room?g.indoorStage?.angle||0:
     g.cameraHeading??(g.walking?g.character?.viewYaw??g.character?.yaw??g.a:(g.a||0)+(g.lookYaw||0))??0
   const s=sin(facing),c=cos(facing)
   const pos=(slot,dx,dz,vol,hz,engine=0,gain=0,dy=0)=>{
     const v=voices[slot],{pan,air,motor}=v
     const x=dx*c+dz*s,z=-dx*s+dz*c
     if(abs(v.x-x)>=.02)target(pan.positionX,v.x=x,t)
     if(abs(v.z-z)>=.02)target(pan.positionZ,v.z=z,t)
     if(v.y!==dy)target(pan.positionY,v.y=dy,t)
     adjust(air,hz,vol,t,.097)
     if(motor)adjust(motor,engine||120,gain,t,.077)
   }
   if(!now){
     voices.forEach((_,i)=>pos(i,1,1,0,500));send.gain.setTargetAtTime(0,t,.12);return
   }
   if(changed||listener.zone!==zone){
     listener.zone=zone
     target(filter.frequency,zone==='room'?980:zone==='garage'?1520:closed?3600:16500,t)
     target(send.gain,closed?(zone==='tunnel'?.39:.23):.023,t)
   }
   listener.nearest=null
   scores.fill(72*72);nearest.fill(-1)
   for(let i=0;i<g.count;i++){
     const a=g.traffic[i],d=(a.x-g.x)**2+(a.z-g.z)**2
     if(!a.alive||d>=scores[3])continue
     let j=3
     while(j&&scores[j-1]>d){nearest[j]=nearest[j-1];scores[j]=scores[j-1];j--}
     scores[j]=d;nearest[j]=i
   }
   for(let k=0;k<4;k++){
     const a=g.traffic?.[nearest[k]]
     if(!a){voices[k].source=null;pos(k,0,4,0,480);continue}
     const x=a.x-g.x,z=a.z-g.z,r=max(1,hypot(x,z)),v=abs(a.v||0)
     const toward=-(x*sin(a.a)-z*cos(a.a))*v/r
     const pitch=(a.bike?98:43)+v*(a.bike?5.6:3.65)
     const voice=voices[k]
     if(changed||room!==g.room||voice.source!==a||t>=voice.until){
       voice.source=a;voice.until=t+.15+k*.016
       voice.yOrigin=emitterY(a);voice.through=streetTransmission(g,a)
     }
     const level=voice.through
     if(!k&&scores[0]<38*38){listener.nearest=a;listener.through=level}
     pos(k,x,z,min(.18,v*.008)*level,410+v*42*level,pitch*(1+toward/343),(.038+min(.069,v*.003))*level,voice.yOrigin+.6-earFloor(g))
   }
   const {x,z}=g,near=inRiver(x,z),dx=near?bankX(z,x>channel(z)?1:-1)-x:0
   const type=blockType(floor(x/132),floor(z/132)),wave=near?max(0,1-abs(dx)/185):['pier','beach','strand','coast','bridge','end'].includes(type)?1:0
   pos(4,near?Math.sign(dx)*6:-5,2,wave*(.133+.072*sin(t*.88)),710+270*sin(.85*t))
   const highway=max(0,1-hypot(x-min(2080,max(1350,x)),z+4092)/220)
   pos(5,1,Math.sign(-4092-z)*7,.043+highway*.21,185+53*sin(.66*t))
   const works=hypot(x-1449,z+4216)<105,hammer=(t*13%1)<.49,beep=t%1.58<.36
   pos(6,1449-x,-4216-z,works&&hammer?.33:0,815,942,works&&beep?.124:0,2)
   pos(7,-2,-4,(.027+.045*(g.wind||0))*(1+.38*sin(t*2.35)),2540+412*sin(t),0,0,4)
   let px=2,pz=-2,d=17
   for(let i=0;i<g.walkers;i++){
     const a=g.crowd[i],r=hypot(a.x-x,a.z-z)
     if(r<d){d=r;px=a.x-x;pz=a.z-z}
   }
   // Paired moving formants give a low, indistinct crowd murmur.
   const crowd=g.room?.12:.07*max(0,1-d/17),syllable=.51+.26*sin(13*t)+.23*sin(21*t)
   pos(8,px,pz,crowd*syllable,412+172*sin(8*t))
   pos(9,-px,pz,crowd*(1-syllable),1350+520*sin(6*t))
   const p=g.character,inside=g.room,gait=p?.gait?.phase||0,newMode=p?.mode
   if(!changed){
     if(walking!==g.walking){
       noise(t,1410,162,.126,.15);note(t,134,58,.072,.093)
       noise(t+.24,510,86,.21,.18);note(t+.24,93,39,.118,.14)
     }
     if(room!==inside){foot=0;noise(t,870,232,.11,.27);note(t,144,79,.065,.14)}
     if(pov!==p?.pov||clip!==g.viewMode)noise(t,3200,1280,.049,.043)
     if(g.walking&&newMode!==mode){
       if(newMode==='Vault'||newMode==='Mantle'||newMode==='Jump')noise(t,1640,422,.085,.164)
       if(['Fall','Jump','Vault'].includes(mode)&&!['Jump','Fall'].includes(newMode)){noise(t,1050,124,.18,.148);note(t,103,43,.084,.122)}
     }
     if(g.walking&&(!p.height||inside)&&!p.gripWall){
       const speed=abs((inside?g.indoorStage?.speed:g.v)||0)
       if(inside)foot+=speed*dt/(speed>3?1.12:.75)
       if(speed>.31&&(inside?foot>=1:floor(phase*2)!==floor(gait*2))){
         foot=inside?foot-1:0
         const mat=underfoot(g),[from,to,dur,level]=surfaces[mat],k=1+.09*sin(t*39),vol=level*min(1.45,.51+speed*.135)
         noise(t,from*k,to*k,vol,dur)
         note(t,mat==='metal'?315:mat==='wood'?174:108,58,vol*.32,.082)
       }
     }
     const rustling=g.peerRustle&&g.time-g.peerRustle.time<.1?g.peerRustle:!g.walking&&g.foliage
     if(rustling&&g.time-rustling.time<.1&&t-rustle>.102){
       const load=rustling.strength
       rustle=t
       noise(t,4500+load*1960,650,.11*load,.18)
       noise(t+.027,1300,272,.079*load,.094)
     }
     if(g.time-g.coneTime<.1&&g.coneTime!==cone){
       cone=g.coneTime;noise(t,2210,460,.127,.092);note(t,235,64,.095,.141)
     }
     if(g.impact?.material==='metal'&&metal!==g.impact.time&&g.time-g.impact.time<.135){
       metal=g.impact.time
       const intensity=min(1,g.impact.deltaV*.056)
       noise(t,3160,580,.162*intensity,.13);note(t,640,151,.056*intensity,.15)
       if(g.impact.glass)for(let i=0;i<5;i++){
         noise(t+.024+.015*i,8400-i*532,1540,.063-.008*i,.078)
         note(t+.018+.014*i,3850+i*713,2200+i*531,.023,.041)
       }
     }
     if(g.impact?.material==='wood'&&g.impact.time!==wood&&g.time-g.impact.time<.135){
       wood=g.impact.time
       const intensity=min(1,g.impact.deltaV*.12)
       note(t,152,58,.2*intensity,.139);noise(t,1850,186,.18*intensity,.213)
     }
     if(!g.walking&&!g.airborne&&g.roadShock>.32&&t-hit>.26&&g.time-g.landedAt>.22){
       hit=t;noise(t,436,90,.15*g.roadShock,.136);note(t,97,44,.12*g.roadShock,.118)
     }
   }
   if(changed){foot=0;hit=-1}
   phase=gait;walking=g.walking;room=inside;mode=newMode;pov=p?.pov;clip=g.viewMode
   return listener
 }
 return update
}

import {suspension} from './suspension.js'
import {tires,resetChassis} from './tire-forces.js'
import {gravel} from './elevation.js'
import {nearRiverRoad} from './river-plan.js'
import roster from './vehicles.json' with {type:'json'}
export {roster}
const {abs,min,max,exp}=Math
const clamp=(v,l,h)=>max(l,min(v,h))
// Temperatures in Celsius, distances in metres, torque in N m. Lookup tables
// sample RPM at eighths of redline and downforce at 0 / 40 / 80 m/s.
function sample(tab,index){
 const i=clamp(index,0,tab.length-1),j=min(tab.length-2,i|0)
 return tab[j]+(tab[j+1]-tab[j])*(i-j)
}
export function powerFactor(g){
 return (1+.073*(g.mods?.engine||0))*(g.tune==='Track'?1.08:1)*(1-.17*g.damage)
}
export function finalDrive(g){return g.vehicle.finalDrive*(g.mods?.ratio||100)*.01}
export function storeBuild(g){
 if(g.mods){
   g.mods.dirt=g.dirt;g.mods.paint=g.paint;g.mods.damage=g.damage;g.mods.wear=g.wear;g.mods.tune=g.tune
 }
}
export function equip(g,id){
 storeBuild(g)
 const car=g.vehicle=roster[id]||roster[0]
 g.mods=g.career?.cars[car.id]||null
 g.paint=g.mods?.paint??car.paint
 g.gear=1;g.shiftTime=g.wing=g.slipAngle=g.spin=g.damage=g.wear=g.ax=g.ay=0
 g.disc=25;g.tire=56;g.lift=g.liftSpeed=g.spool=0
 if(g.mods){g.damage=g.mods.damage;g.wear=g.mods.wear;g.tune=g.mods.tune;g.career.vehicle=car.id}
 g.dirt=g.mods?.dirt||0;g.scuffs=g.mods?.scuffs||[0,0,0,0]
 g.dents=g.mods?.dents||[0,0,0,0]
 resetChassis(g)
 g.ride=car.ride;g.roll=g.pitch=0;g.surface='Asphalt';g.grip=1;g.draft=0;g.clutch=false
 g.speed=g.v=g.slide=g.turn=g.throttle=g.brake=g.scrub=0;g.boosting=false
}
export function shift(g,delta){
 if(g.gearbox==='Auto'||g.walking||g.shiftTime>0)return
 if(g.gearbox==='Clutch'&&!g.clutch){g.alert='HOLD B TO SHIFT';g.alertTime=1.4;return}
 const n=clamp((+g.gear||1)+delta,1,g.vehicle.gears.length)
 if(g.vehicle.gears[n-1]*finalDrive(g)*g.v*28.09>g.vehicle.redline*1.05)return
 g.gear=n;g.shiftTime=.13
}
// Resolve the road edge at the actual contact patches. A car straddling
// gravel or a kerb now pulls towards the grippier tires under braking.
const waterEdge={}
function patchGrip(g,edge,terrain,base,truck,wet){
 const grip=g.patchGrip
 grip.fill(g.grip)
 if(!Number.isFinite(g.x+g.z+g.a))return
 const river=g.x>6600&&abs(g.riverEdge)<3.2
 if(!river&&terrain&&terrain!=='Gravel')return
 const apron=g.x>1440&&g.x<1455&&g.z> -4338&&g.z< -4245
 if(!river&&!apron&&(edge<6.9||edge>12.1))return
 const car=g.vehicle,c=Math.cos(g.a),s=Math.sin(g.a)
 const half=car.shape==='bike'?0:car.track*.5
 const dry=base*(1-.06*wet)*(truck?.8733:.71)
 for(let i=0;i<4;i++){
   const f=((i<2?1:0)-g.frontShare)*car.wheelbase,r=(i&1)?half:-half
   const x=g.x+s*f+c*r,z=g.z-c*f+s*r
   if(river){
     const p=nearRiverRoad(max(6611.5,x),z,waterEdge)
     grip[i]=p.edge<.4?g.asphaltGrip:base*(1-.06*wet)*(truck?.9963:.81)
     continue
   }
   const shoulder=min(abs(x-132*Math.round(x/132)),abs(z-132*Math.round(z/132)))>9.5
   grip[i]=apron&&gravel(x,z)?dry:g.asphaltGrip*(shoulder?truck?.94:.79:1)
 }
}
export function dynamics(g,dt,gas,back,hand,boost,edge){
 if(!(dt>0))return 0
 boost=boost&&g.mods?.boostEnabled!==false&&!g.airborne
 const car=g.vehicle,v=g.speed,s=abs(v),t=car.tire
 const ratio=car.gears,auto=g.gearbox==='Auto'
 let gear=+g.gear||1
 const final=finalDrive(g),base=final*28.09*s/car.redline
 const aero=g.mods?.aero||0,brakes=g.mods?.brakes||0
 g.shiftTime=max(0,g.shiftTime-dt)
 if(auto&&!g.shiftTime){
   if(base*ratio[gear-1]>.935&&gear<ratio.length){gear++;g.shiftTime=.105}
   else if(gear>1&&base*ratio[gear-2]<.78){gear--;g.shiftTime=.085}
 }
 const clutch=g.clutch&&g.gearbox==='Clutch'
 g.gear=v<-.45?'R':gear
 g.rpm=clamp(max(base*ratio[gear-1],.105+gas*(clutch?.89:.14)),.09,1)
 // Launch line lock is only available at walking pace. Once rolling,
 // Space reverts to the progressive rear handbrake.
 g.lineLock=!g.airborne&&hand&&gas>.55&&!back&&!clutch&&s<1.45&&abs(g.slide)<1.1&&gear===1
 if(g.lineLock)g.rpm=max(g.rpm,.28+.51*gas)
 // Turbo boost builds with load. The 4x4's broad torque plateau comes
 // from its map, while the smaller four cylinder needs to spool.
 const tuner=car.shape==='tuner',truck=car.shape==='dune'
 const demand=clamp((g.rpm-.16)*2.55,0,1)*gas
 g.spool+=((tuner||truck?demand:0)-g.spool)*(1-exp(-dt*(demand>g.spool?3.15:5.73)))
 if(car.shape==='hydraulic'){
   // Front lift while parked. A critically damped return prevents the
   // body clipping the road when the handbrake is released.
   const raised=hand&&!g.lineLock&&s<1.1&&!g.walking
   g.liftSpeed+=dt*((raised?.291:0)-g.lift)*211-dt*g.liftSpeed*(raised?15:28)
   g.lift=clamp(g.lift+g.liftSpeed*dt,0,.33)
 }
 const tractive=sample(car.torque,g.rpm*8)*ratio[gear-1]*final*.91/.34*(tuner?.713+.287*g.spool:truck?.86+.14*g.spool:1)
 const engagement=g.shiftTime||clutch||base*ratio[gear-1]>1.004?0:1
 // The reverse pedal brakes first. Hold it at rest to engage reverse.
 if(back&&v>.32)g.reverseWait=.19
 else g.reverseWait=back?max(0,g.reverseWait-dt):0
 const braking=back&&(v>.32||g.reverseWait)?back:gas&&v<-.32?gas:0
 const request=braking?0:back?-min(9200,tractive)*back*engagement:(gas||+boost)*tractive*engagement*powerFactor(g)*(boost?1.6:1)
 g.wing+=(((car.aero.airbrake||aero>0)&&s>car.aero.raise?braking?1:.32:0)-g.wing)*min(1,dt*8)
 const down=sample(car.downforce,s/40)*(1+g.wing*.4)+aero*.128*s*s
 const wet=clamp(g.wetness??g.rain??0,0,1),hydro=clamp((s-37/(.42+wet))*.013*wet,0,.48)
 const terrain=g.groundType||'',shoulder=edge>9.5&&!terrain
 const grass=terrain==='Grass',soil=terrain==='Dirt',sand=terrain==='Sand'
 const loose=grass||soil||sand||terrain==='Gravel'||terrain==='Shore'||terrain==='Red rock'
 g.surface=g.airborne?'Air':terrain||(shoulder?'Kerb':hydro>.2?'Aquaplane':wet>.61?'Wet':wet>.15?'Damp':'Asphalt')
 // Turf mats shear when wet. Dirt softens, while damp sand packs
 // before saturating. More deformable surfaces peak at larger slip angles.
 const dirt=grass?.63:soil?.741:sand?.68:terrain==='Gravel'?.71:terrain==='Red rock'?.79:.81
 const surface=loose?min(1,dirt*(truck?1.23:1)):shoulder?truck?.94:.79:1
 const rubber=t.mu*(1-.3*g.wear)*clamp(1-.0021*abs(t.target-g.tire),.6,1)
 g.asphaltGrip=rubber*(1-.175*wet-hydro)
 const gripScale=grass?1-.42*wet:soil?1-.23*wet:sand?1+.11*wet-.17*wet*wet:1-.06*wet
 g.grip=(loose?rubber*gripScale:g.asphaltGrip)*surface
 g.lateralResponse=sand?.72:grass?.79-.21*wet:soil?.82-.12*wet:loose?.89:1-.081*wet
 g.loose=loose
 g.roughness=g.airborne?0:grass?.49:sand?.64:soil?.81:loose?.92:shoulder?.41:.036
 patchGrip(g,edge,terrain,rubber,truck,wet)
 if(g.landingPulse>0&&!g.airborne)for(let i=0;i<4;i++)g.patchGrip[i]*=g.contactGrip[i]
 const fade=(1-clamp((g.disc-655-brakes*65)*.00092,0,.55))*(1+.045*brakes)
 const drag=.6125*car.cd*car.area*v*s*(1+.6*g.wing+.027*aero)*(1-.28*g.draft)
 const coast=(!gas&&!back&&!boost&&!clutch&&s>.1?.42+g.rpm*.84:0)
 const rolling=coast+.14+(loose?(sand?.64+.064*s:grass?.44+s*(.037+.018*wet):soil?.39+s*(.039+.009*wet):.35+.031*s)*(truck?.72:1):shoulder?.11:0)
 const yaw=tires(g,dt,request,braking,hand,boost,drag,rolling,fade,boost?1:gas)
 if(!g.airborne){
 g.tire=clamp(g.tire+dt*(8.3*g.burnout+s*(.025+.24*g.scrub)-(g.tire-24)*(.009+.00037*s+.008*wet)),24,165)
 g.wear=min(1,g.wear+dt*(.0027*g.burnout+s*(.15+g.scrub)*.000044))
 const spray=loose?(soil?.0042:sand?.0022:.0016)*(1+wet*.7):0
 g.dirt=clamp(g.dirt+dt*(s*spray*(1-g.dirt)-(!loose?g.dirt*(g.rain||0)*.017:0)),0,1)
 g.disc=clamp(g.disc+dt*((braking||hand?g.brakePower:0)*.81/(4*car.rotorMass*(1+brakes*.17)*470)-(g.disc-24)*(.024+.0008*s+.026*wet+.009*brakes)),24,1200)
 }
 if(g.career){
   if(g.mods){g.mods.dirt=g.dirt;g.mods.wear=g.wear;g.mods.damage=g.damage}
   const stats=g.career.stats
   stats.peak=max(stats.peak,s*3.6)
   stats.meters+=dt*s
   if(g.mode==='Drift')stats.drift=max(stats.drift,g.score)
   if(g.mode==='Drag'&&g.score>0)stats.drag=stats.drag?min(stats.drag,g.score):g.score
 }
 suspension(g,dt,down,loose?(truck?.016:.024)*(grass?.55:sand?.79:1):shoulder?.014:.0005)
 return yaw
}

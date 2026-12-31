import {balance,spend} from './save.js'
import {powerFactor,finalDrive} from './sandbox-physics.js'
import {roster} from './sandbox.js'
export const money=n=>'$'+Math.floor(n).toLocaleString('en-US')
export const upgradeCost={engine:[1100,2600,4400],brakes:[800,1900]}
export const garageNames=['Vesper','Afterglow']
export const finishes=['Matte','Metallic','Pearl','Wet gloss'],graphics=['Clean','Twin','Slash','Grid'],wheels=['Silver','Onyx','Gold','Ice'],wings=['Stock','Sport','GT']
export function range(k,title,value,lo,hi,unit){
 return '<label for="kit-'+k+'">'+title+'<span id="num-'+k+'">'+value+unit+'</span></label><input data-kit="'+k+'" data-unit="'+unit+'" type="range" step="1" id="kit-'+k+'" min="'+lo+'" max="'+hi+'" value="'+value+'">'
}
function dyno(g){
 const v=g.vehicle,m=powerFactor(g),r=finalDrive(g)
 let torque=0,horse=0,red=0
 let hp='',nm=''
 for(let i=0;i<=8;i++){
  const t=v.torque[i]*m,p=t*(v.redline*i/8)/7121
  torque=Math.max(torque,t);horse=Math.max(p,horse);red=Math.max(red,p,t)
 }
 for(let i=0;i<=8;i++){
  const x=i*39+5,t=v.torque[i]*m,p=t*(v.redline*i/8)/7121
  nm+=(i?' L':'M')+x+' '+(96-82*t/red).toFixed(1)
  hp+=(i?' L':'M')+x+' '+(96-82*p/red).toFixed(1)
 }
 const speed=Math.round(v.redline/(28.09*r*v.gears.at(-1))*3.6)
 return '<div class="dyno"><svg viewBox="0 0 322 102" role="img" aria-label="Calculated power and torque by engine speed"><path d="M5 16H317M5 56H317M5 96H317M83 6V96M161 6V96M239 6V96" stroke="#39465a" fill="none"/><path d="'+nm+'" stroke="#72f3ed" stroke-width="2.4" fill="none"/><path d="'+hp+'" stroke="#ff733f" stroke-width="2.4" fill="none"/></svg><div class="hubData"><b style="color:#ff8358">'+Math.round(horse)+'<small>Peak hp</small></b><b style="color:#72f3ed">'+Math.round(torque)+'<small>Peak Nm</small></b><b>'+r.toFixed(2)+'<small>Final drive</small></b><b>'+v.redline+'<small>RPM</small></b></div></div><p>Estimated at the crank. Top gear reaches redline at '+speed+' km/h before drag and speed limits.</p>'
}
export function buy(g,key){
 const m=g.mods,t=g.career.stats
 const cost=upgradeCost[key]?.[m[key]]
 if(!Number.isFinite(cost))return 'Already at maximum'
 if(!spend(g,cost))return 'Earn '+money(cost-balance())+' more in races or city events'
 m[key]++;t.upgrades++
 return (key==='engine'?'Engine tune':'Rotors')+' · Stage '+m[key]+' installed'
}
export function hardware(g){
 const m=g.mods
 return ['engine','brakes'].map((key,j)=>{
  const cost=upgradeCost[key][m[key]]
  return '<button class="kitBuy" data-key="buy" data-item="'+key+'" '+(!cost?'disabled':'')+'><span>'+(j?'Vented rotors':'Engine tune')+' &nbsp; '+m[key]+' / '+upgradeCost[key].length+'</span><strong>'+(cost?'Upgrade · '+money(cost):'Maxed')+'</strong></button>'
 }).join('')
}
export function shopPanel(g,boxes){
 const m=g.mods
 const amount=m.insured?0:Math.ceil((g.damage+g.wear*.28)*1250)
 const controls='<label>Workshop <span>'+Math.round(100*(1-g.damage))+'% body</span></label><div class="hubChips"><button data-key="tab" data-val="0">Cars &amp; paint</button><button data-key="wash">Wash · '+Math.round((g.dirt||0)*100)+'%</button><button data-key="service">Repair'+(amount?' · '+money(amount):'')+'</button></div>'
 const setup='<label>Boost <span>Shift / X</span></label>'+boxes('boostEnabled',['Off','Armed'],+(m.boostEnabled!==false))+range('steerRate','Steering lock',m.steerRate??100,75,125,'%')+range('suspension','Spring stiffness',m.suspension,65,145,'%')+'<p>Hold W + Space from rest for a burnout. Release Space to launch. In flight use W / S for pitch and A / D for roll.</p>'
 return controls+setup+'<label>Live dyno <span>'+g.vehicle.name+'</span></label><div id="dyno">'+dyno(g)+'</div>'+hardware(g)+'<p>Race or finish city events to earn cash. Each engine stage adds 7.3% torque. Rotor upgrades improve stopping power, heat capacity and cooling.</p><div class="hubData"><b>'+Math.round(g.tire)+'°C<small>Tires</small></b><b>'+Math.round(g.wear*100)+'%<small>Wear</small></b><b>'+Math.round(g.disc)+'°C<small>Rotors</small></b><b>'+(655+m.brakes*65)+'°C<small>Fade starts</small></b></div><label>Wheels</label>'+boxes('wheels',wheels,m.wheels)+'<label>Aero kit</label>'+boxes('aero',wings,m.aero)+range('stance','Ride height',m.stance,-30,30,' mm')+range('ratio','Final drive',m.ratio,80,120,'%')+'<button class="hubLink" data-key="factory">Reset chassis setup</button>'
}
export function garagePanel(g,bay,boxes){
 const p=g.career,m=g.mods,v=g.vehicle,full=p.unlocks.annex
 const favorites=roster.filter(v=>p.cars[v.id].favourite)
 const quick=favorites.length?'<label>Favorites · Recall</label>'+favorites.map(v=>'<button class="hubLink" data-key="favorite" data-val="'+v.id+'">★ &nbsp; '+v.name+'</button>').join(''):''
 const msg=m.insured?'Claim · recover & repair':'Insure · $500'
 const cost=Math.ceil((g.damage+g.wear*.28)*1250)
 return '<label>Showcase garage <span>'+garageNames[bay]+'</span></label>'+boxes('bay',garageNames,bay)+'<div class="showcase">'+p.garages[bay].map((id,k)=>{
  const car=roster[id]
  return k>3&&!full?'':'<div class="bayItem"><button class="pickBay" data-key="recall" data-val="'+k+'" '+(!car?'disabled':'')+'><small>0'+(k+1)+'</small> '+(car?car.name:'Empty')+'</button><button class="dock" data-key="park" data-val="'+k+'">'+(id===v.id?'Remove':car?'Replace':'Store')+'</button></div>'
 }).join('')+'</div><p>'+(full?'All six bays unlocked.':'100 RP unlocks bays 05 and 06 at both garages.')+' Store a car to pin its current build here. Select a name to recall it.</p><label>Service <span>'+Math.round(g.damage*100)+'% damage</span></label><div class="hubChips"><button data-key="insurance">'+msg+'</button>'+(!m.insured&&cost?'<button data-key="service">Repair · '+money(cost)+'</button>':'')+'</div><p>'+(m.insured?'Recover this vehicle at Neon Row with new tires and repaired panels.':'One policy covers unlimited repairs and towing for this car.')+'</p>'+quick
}
export function service(g,claim){
 const m=g.mods
 if(claim&&!m.insured){
  if(!spend(g,500))return 'Insurance costs $500'
  m.insured=true
  return 'Insurance active · '+g.vehicle.name
 }
 const amount=m.insured?0:Math.ceil((g.damage+g.wear*.28)*1250)
 if(!spend(g,amount))return 'Earn '+money(amount-balance())+' more for repairs'
 if(claim)g.career.stats.claims++
 g.damage=g.wear=m.damage=m.wear=0
 g.dirt=m.dirt=0;g.scuffs?.fill(0);m.scuffs?.fill(0)
 g.dents?.fill(0);m.dents?.fill(0);g.impact=null
 g.disc=25;g.tire=56
 return claim?'Claim settled · recovered at Neon Row':'Service complete'
}
export function statsPanel(g,slot,boxes){
 const p=g.career,s=p.stats
 const row=(title,val)=>'<div class="statItem"><span>'+title+'</span><b>'+val+'</b></div>'
 return '<label>Save slot <span>Local · v5</span></label>'+boxes('slot',['01','02','03'],slot)+'<p>Each slot keeps its own builds, drivers, unlocks, settings and stats. Race cash is shared.</p><label>Reputation <span>'+s.rp+' RP</span></label><progress max="250" value="'+s.rp+'"></progress><p>Earn 1 RP per $25. Unlock two more bays per garage at 100 RP and the Club livery at 250 RP.</p>'+row('Career earnings',money(s.earned))+row('Garage spend',money(s.spent))+row('Hardware upgrades',s.upgrades)+row('Claims paid',s.claims)+row('Distance',(s.meters/1000).toFixed(2)+' km')+row('Top speed',Math.round(s.peak)+' km/h')+row('Best drag',s.drag?s.drag.toFixed(3)+' s':'—')+row('Best drift',Math.floor(s.drift)+' pts')+row('Saved favorites',p.cars.filter(x=>x.favourite).length)
}
export function updateGraph(g,el){el.innerHTML=dyno(g)}

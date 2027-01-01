import {condition} from './lifestyle.js'
import {driverCard} from './driver-card.js'
// Save slots concern the local garage and its drivers. Race earnings continue
// to use the existing shared wallet. No external identifiers are stored here.
import roster from './vehicles.json' with {type:'json'}
export const SAVE_KEY='vesper-garage-v5'
const backup=SAVE_KEY+'-backup',legacy='vesper-garage-v4'
let bank=()=>0,earn=()=>{},current
export let storageStatus=''
export function attachWallet(balance,change){bank=balance;earn=change}
export function balance(){return Math.max(0,Math.floor(bank())||0)}
export function payShift(n){if(n===45||n===95){earn(n);commit()}}
export function spend(g,price){
 if(!Number.isSafeInteger(price)||price<0||balance()<price)return false
 if(price)earn(-price)
 g.career.stats.spent+=price
 return true
}
const n=(v,lo,hi,def)=>Number.isFinite(v)?Math.max(lo,Math.min(hi,v)):def
const i=(v,lo,hi,def)=>Math.round(n(v,lo,hi,def))
const choice=(v,values)=>values.includes(v)?v:values[0]
const bool=(v,def=false)=>typeof v==='boolean'?v:def
const id=(v,def=0)=>Number.isSafeInteger(v)&&!!roster[v]?v:def
const valid=o=>o!==null&&typeof o==='object'&&!Array.isArray(o)
function build(data,v){
 const x=valid(data)?data:{}
 return {
  paint:i(x.paint,0,0xffffff,v.paint),finish:i(x.finish,0,3,1),decal:i(x.decal,0,4,0),
  wheels:i(x.wheels,0,3,0),stance:i(x.stance,-30,30,0),aero:i(x.aero,0,2,0),
  boostEnabled:bool(x.boostEnabled,true),steerRate:i(x.steerRate,75,125,100),
  dirt:n(x.dirt,0,1,0),scuffs:Array.from({length:4},(_,j)=>n(x.scuffs?.[j],0,1,0)),
  suspension:i(x.suspension,65,145,100),ratio:i(x.ratio,80,120,100),
  engine:i(x.engine,0,3,0),brakes:i(x.brakes,0,2,0),insured:bool(x.insured),
  favourite:bool(x.favourite),tune:choice(x.tune,['Street','Track','Drift']),
  dents:Array.from({length:4},(_,j)=>n(x.dents?.[j],0,1,j<2?n(x.damage,0,1,0):0)),
  damage:n(x.damage,0,1,0),wear:n(x.wear,0,1,0)
 }
}
export function newSlot(data={}){
 const s=data.settings||data,t=data.stats||{},vehicle=id(data.vehicle)
 const cars=roster.map(v=>build(data.cars?.[v.id],v))
 if(!data.cars){cars[vehicle].paint=i(data.paint,0,0xffffff,cars[vehicle].paint);cars[vehicle].tune=choice(data.tune,['Street','Track','Drift'])}
 const drivers=['Kai','Sol'].map((name,j)=>{
  const d=data.drivers?.[j]||{}
  if(d.rig)try{return driverCard(d)}catch{}
  return {name,build:i(d.build,0,1,j),hat:bool(d.hat,false),haircut:i(d.haircut,0,3,j),style:i(d.style,0,2,0),outfit:i(d.outfit,0,4,j)}
 })
 const garages=[[0,20,-1,-1,-1,-1],[3,9,-1,-1,-1,-1]].map((bays,j)=>bays.map((def,k)=>id(data.garages?.[j]?.[k],data.garages?.[j]?.[k]===-1?-1:def)))
 const settings={
   driver:i(s.driver,0,1,0),density:i(s.density,0,100,56),clock:choice(s.clock,['Storm','Night','Sunset','Day','Cycle']),
   gearbox:choice(s.gearbox,['Auto','Manual','Clutch']),tcs:bool(s.tcs,true),stm:bool(s.stm,true),
   absOn:bool(s.absOn,true),telemetry:bool(s.telemetry),heat:bool(s.heat)
 }
 const stats={tourStop:i(t.tourStop,0,150,0)}
 for(const k of ['earned','spent','rp','claims','meters','peak','drift','drag','jobs','upgrades'])stats[k]=n(t[k],0,1e11,0)
 const city={districts:i(data.city?.districts,0,33554431,0),shifts:i(data.city?.shifts,0,1e8,0),parcels:i(data.city?.parcels,0,1e8,0)}
 return {vehicle,cars,settings,drivers,vitals:drivers.map((d,i)=>condition(data.vitals?.[i])),garages,stats,city,unlocks:{annex:bool(data.unlocks?.annex)||stats.rp>=100,club:bool(data.unlocks?.club)||stats.rp>=250}}
}
function validate(data){
 if(!valid(data))throw Error('Missing garage data')
 if(data.version===4&&roster[data.vehicle])data={version:5,active:0,slots:[newSlot(data),newSlot(),newSlot()]}
 if(data.version!==5||!Array.isArray(data.slots)||data.slots.length!==3||
    !data.slots.every(s=>valid(s)&&valid(s.settings)&&valid(s.stats)&&Array.isArray(s.cars)&&(s.cars.length===roster.length||s.cars.length===26)&&s.cars.every(valid)&&Array.isArray(s.drivers)&&s.drivers.length===2))throw Error('Invalid garage save')
 return {version:5,active:i(data.active,0,2,0),updatedAt:i(data.updatedAt,0,1e15,0),slots:data.slots.map(newSlot)}
}
function read(key){try{return localStorage.getItem(key)}catch{storageStatus='Session only · storage unavailable';return null}}
export function readProfile(){
 if(current)return current
 for(const key of [SAVE_KEY,backup,legacy]){
   const raw=read(key)
   if(!raw)continue
   try{
    const data=JSON.parse(raw)
    if(key===legacy){
      const old=validate({...data,version:4})
      storageStatus='Previous garage imported'
      return current=old
    }
    current=validate(data)
    if(key===backup)storageStatus='Recovered backup'
    return current
   }catch{storageStatus='Unreadable save · starting a fresh slot'}
 }
 return current={version:5,active:0,updatedAt:0,slots:[newSlot(),newSlot(),newSlot()]}
}
export function career(){const profile=readProfile();return profile.slots[profile.active]}
let writeEnabled=true
export function autoSave(on){writeEnabled=on}
export function commit(force=false){
 if(!writeEnabled&&force!==true)return false
 const p=readProfile()
 p.updatedAt=Date.now()
 try{
   const last=localStorage.getItem(SAVE_KEY)
   if(last){
    let ok=false
    try{validate(JSON.parse(last));ok=true}catch{}
    if(ok)localStorage.setItem(backup,last)
   }
   const text=JSON.stringify(p)
   localStorage.setItem(SAVE_KEY,text)
   if(!localStorage.getItem(backup))localStorage.setItem(backup,text)
   return true
 }catch{storageStatus='Session only · storage unavailable';return false}
}
export function writeProfile(data){
 const clean=validate(data)
 current=clean
 return commit(true)
}
export function rewardRP(amount){
 if(!Number.isFinite(amount)||amount<=0)return 0
 const p=career(),gain=Math.max(1,Math.round(amount/25))
 p.stats.rp+=gain;p.stats.earned+=Math.round(amount)
 p.unlocks.annex||=p.stats.rp>=100
 p.unlocks.club||=p.stats.rp>=250
 commit()
 return gain
}

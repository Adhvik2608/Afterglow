import {routine} from './lifestyle.js'
import {balance,commit,spend,payShift} from './save.js'
import {service} from './shop.js'
import {names} from './neighbours.js'
import {districts} from './districts.js'
// A venue has its own counter stock, staff task, parcel and dialogue even
// when its interior shares a furnished layout with another business.
const catalogue={
 cafe:['Coffee bar','Make a drink','Beans|Ice|Milk|Syrup','a tray of pastries','Cold brew','Saffron roll','The morning crew orders everything over ice.'],
 boutique:['Fitting studio','Pull a look','Denim|Boots|Scarf|Jacket','a garment bag','Change outfit','Try a cap','The fitting room is through the back. You can change on the spot.'],
 workshop:['Repair desk','Prep a car','Lift|Torque|Oil|Lights','a brake kit','Repair car','Inspect car','Feel that pull under braking? We check tires and bodywork together.'],
 home:['Residence','Unpack a crate','Books|Plates|Keys|Vinyl','a housewarming gift','Rest until night','Play next station','I keep my records in the back room. Pick something for the drive.'],
 market:['Grocery','Pack an order','Pears|Spice|Bread|Limes','a grocery bag','Fresh juice','Picnic basket','The produce hall is behind the front counter.'],
 club:['Nightclub','Run the lights','Spots|Haze|Neon|Strobe','a lighting case','Next station','Open for the night','The lights on Neon Row look best after dark.'],
 office:['Business center','Sort the mail','Legal|Design|Sales|Press','a signed contract','Day shift','Coffee break','The couriers here know every cut through the courtyards.'],
 hotel:['Hotel','Prepare a room','Towels|Tea|Key|Linen','a lost suitcase','Stay until morning','Evening check-in','If you want to see the skyline, check in around sunset.'],
 warehouse:['Freight depot','Load the truck','Crate|Pallet|Drum|Case','a sealed crate','Inspect car','Repair car','The second loading bay has a car inspection bench.'],
 station:['Service station','Check a vehicle','Oil|Tires|Lights|Belts','a spare battery','Repair car','Refill boost','I always check the tread before a run out of town.'],
 lighthouse:['Light station','Signal a ship','Red|Green|White|Amber','a ship log','Light the beacon','Morning watch','The last boat follows the lights home after dark.'],
 park:['Garden café','Pot a cutting','Soil|Moss|Fern|Water','a rare cutting','Herbal tea','Garden lunch','Walk past the trees and listen for the waterfall.'],
 pavilion:['Beach pavilion','Prep a rental','Board|Wax|Leash|Towel','a board repair kit','Lime soda','Beach picnic','Head down to the shore before the afternoon crowds arrive.'],
 pier:['Pier arcade','Run the midway','Wheel|Bell|Lights|Tickets','a roll of tickets','Sunset lights','Saltwater taffy','Try the wheel lights at night. You can see them from the boulevard.'],
 marina:['Boat club','Ready the launch','Life ring|Rope|Fender|Flare','a coil of rope','Inspect car','Deck lunch','The best crossings start at first light.'],
 construction:['Site office','Dispatch a crew','Crane|Mixer|Loader|Truck','a site plan','Safety check','Crew lunch','Keep an eye out for the unpaved turn past the scaffolding.'],
 lodge:['Trail lodge','Pack a day bag','Water|Map|Compass|Snack','a trail map','Camp until dawn','Trail mix','You can take the car up the ridge or hike it on foot.'],
 lookout:['Observation deck','Log a sighting','West|East|South|North','a field journal','Sunset watch','Next station','Catch the skyline just before the streetlights switch on.']
}
const products={
 'Repair car':'repair','Inspect car':'inspect','Safety check':'inspect','Change outfit':'outfit','Try a cap':'hat',
 'Next station':'radio','Play next station':'radio','Light the beacon':'Night','Rest until night':'Night','Open for the night':'Night',
 'Morning watch':'Day','Day shift':'Day','Stay until morning':'Day','Camp until dawn':'Day','Evening check-in':'Sunset','Sunset lights':'Sunset','Sunset watch':'Sunset'
}
const byKind=['home','cafe','boutique','workshop','market','park']
export function offering(p){
 const key=p.id<10000&&p.kind===4&&p.id%3===1?'hotel':p.type||byKind[p.kind]
 const [label,task,parts,parcel,first,second,line]=catalogue[key]||catalogue[byKind[p.kind]]
 return {label,task,parts:parts.split('|'),parcel,goods:[first,second],line}
}
export function serviceDetail(name){
 const effect=products[name]
 return effect?({outfit:4,hat:8,radio:7,repair:5,inspect:9})[effect]||1:0
}
export function cost(g,name,index){
 const effect=products[name]
 if(effect==='repair')return g.mods.insured?0:Math.ceil((g.damage+g.wear*.28)*1250)
 return effect?0:index?14:8
}
export function order(g,i){
 if(!g.room||i!==0&&i!==1)return ''
 const item=offering(g.room).goods[i],effect=products[item]
 const d=g.drivers[g.driver]
 if(effect==='inspect')return 'Body damage '+Math.round(100*g.damage)+'%   /   Tire wear '+Math.round(100*g.wear)+'%'
 if(effect==='repair'){
   const msg=service(g,false);commit();return msg
 }
 if(effect==='radio'){g.radioNext=true;return 'Next track selected'}
 if(effect==='hat'){d.hat=!d.hat;commit();return d.hat?'Cap on':'Cap off'}
 if(effect==='outfit'){d.outfit=(d.outfit+1)%5;commit();return 'Outfit '+(d.outfit+1)+' equipped'}
 if(effect){
   if(/Rest|Stay|check-in/i.test(item))routine(g,'rest')
   g.clock=g.career.settings.clock=effect;commit()
   return g.shared?.self>0?'Solo atmosphere saved · '+effect:'Outside now · '+effect
 }
 const price=cost(g,item,i)
 if(!spend(g,price))return 'You need $'+(price-balance())+' more. Try a shift here.'
 if(/roll|basket|pastry|sandwich/i.test(item))routine(g,'meal')
 if(/brew|juice|coffee|drink/i.test(item))routine(g,'drink')
 g.boost=1;commit();return item+' · Boost refilled'
}
export function passport(g){
 const s=g.career.city??={districts:0,shifts:0,parcels:0}
 return s
}
export function stamp(g,p){
 const s=passport(g),bit=1<<p.r
 if(s.districts&bit)return
 s.districts|=bit;commit()
}
export function nameOf(actor){return names[(actor.actorId>>>0)%names.length]}
export function remark(p,actor){
 const a=actor.action,info=offering(p)
 if(actor.role==='clerk'||actor.role==='assistant')return info.line
 if(a==='queue'||a==='order')return 'I’m next. They could use an extra pair of hands behind the counter.'
 if(a==='sit')return 'I like it here when the traffic picks up outside.'
 const place=districts[p.r]
 return ['I took the long way through '+place+'. It’s worth the walk.','I’ve got a delivery coming. You might catch the courier on the way out.',info.line,'I’m trying to visit all 25 districts. This one’s my favorite.'][(actor.actorId>>>0)%4]
}
export function cityWork(g){
 let slot,sequence=null,next=0,due=0,delivery=null
 function sync(){
   if(slot===g.career)return
   slot=g.career;sequence=delivery=null;due=0
 }
 function task(){
   sync()
   if(!g.room||due>g.cityTime)return
   const seed=g.room.id+passport(g).shifts+Math.floor(g.cityTime)
   next=0
   const parts=offering(g.room).parts
   sequence=[seed%4,(seed+1+(seed%3))%4,(seed+2)%4,(seed+3)%4].map(n=>parts[n])
   return sequence
 }
 function pick(item){
   if(!sequence||!g.room||slot!==g.career)return null
   if(sequence[next]!==item){sequence=null;return false}
   if(++next!==sequence.length)return next
   sequence=null;due=g.cityTime+40;passport(g).shifts++;payShift(45)
   return true
 }
 function dispatch(p){
   sync()
   if(delivery||!g.room||!p||p.id===g.room.id)return false
   delivery={to:p,item:offering(g.room).parcel,from:g.room.name}
   return true
 }
 function deliver(){
   sync()
   if(!delivery||g.room?.id!==delivery.to.id)return false
   delivery=null;passport(g).parcels++;payShift(95);return true
 }
 return {task,pick,dispatch,deliver,cancel(){delivery=null},get parcel(){sync();return delivery},get wait(){sync();return Math.max(0,Math.ceil(due-g.cityTime))}}
}

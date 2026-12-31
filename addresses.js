import {specialName} from './destinations.js'
import {districts,district,theme,addressLot,gardenLot,districtX,districtZ} from './districts.js'
export const kinds=['Home','Café','Outfitter','Workshop','Market','Park']
export const brands=['Residences','Ember Café','Riviera','Pitlane','Bay Mart','Falls Garden']
export const hues=['#95ccff','#ff984f','#ff84c8','#ff5628','#6defd2','#9aee79']
export const legend=['H','C','R','W','M','P']
// The street directory stays stable. Every furnished portal has a connected wing.
const wings=['Listening room','Roastery','Fitting room','Inspection bay','Produce hall']
export function wingName(a){
 if(!a||a.kind===5)return ''
 return a.id<10000&&a.id%3===1&&a.kind===3?'Race lab':a.id<10000&&a.id%3===1&&a.kind===4?'Sunset bar':wings[a.kind]
}
export const notes=['A furnished home with a lounge, bedroom, wardrobe and kitchen.','Order an espresso at the counter to replenish boost.','Try a new outfit at the counter. More styles are available in the garage.','Visit the service desk for repairs.','Shop for a snack to restore boost or browse the shelves.','Follow the garden path through the trees to the waterfall.']
export function kindAt(i,j){
 if(gardenLot(i,j))return 5
 if(!addressLot(i,j))return -1
 const ix=i-20*Math.round(i/20),iz=j-20*Math.round(j/20)
 if(!ix&&iz===0)return 1
 if(!ix&&iz===-1)return 0
 if(ix===1&&iz===0)return 2
 if(ix===-1&&iz===0)return 3
 if(ix===1&&iz===-1)return 4
 if(!ix&&iz===1)return 1
 let hash=Math.abs(Math.imul(i+1789,73856093)^Math.imul(j-13,19349663))
 if(hash%10<(theme(i*132+66,j*132+66)==='suburban'?8:4))return 0
 return 1+((hash>>>4)%4)
}
export const addressId=(i,j)=>i+50+(j+50)*100
export const regionEntries=Array.from({length:25},()=>[])
export const addresses=new Array(10000).fill(null)
export const counts=new Uint16Array(6)
export function makeDirectory(){
 if(counts[0])return
 for(let j=-50;j<50;j++)for(let i=-50;i<50;i++){
  const kind=kindAt(i,j)
  if(kind<0)continue
  const id=addressId(i,j),x=i*132+11.8,z=j*132+66,r=district(x,z)
  counts[kind]++
  addresses[id]={x,z,id,kind,r,type:['home','cafe','boutique','workshop','market','park'][kind],name:kind===0?districts[r]+' · '+(id+1):specialName(id,kind)||brands[kind],distance:Math.abs(x-districtX(r))+Math.abs(z-districtZ(r))}
  regionEntries[r].push(addresses[id])
 }
 for(const row of regionEntries)row.sort((a,b)=>a.distance-b.distance)
}
export function nearAddress(x,z){
 const i=Math.round(x/132),j=Math.floor(z/132)
 if(i< -50||i>=50||j< -50||j>=50)return null
 return addresses[addressId(i,j)]
}
export function closest(r,kind,x,z){
 let hit=null,dist=Infinity
 const row=regionEntries[r]
 for(let j=0;j<row.length;j++){
  const p=row[j];if(p.kind!==kind)continue
  const d=(p.x-x)**2+(p.z-z)**2
  if(d<dist){dist=d;hit=p}
 }
 return hit
}

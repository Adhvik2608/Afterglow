// Generate the reference registry from the same data used by both renderers.
import {writeFileSync} from 'node:fs'
import {districts,themes,districtX,districtZ,LIMIT,ROAD,REGION} from './districts.js'
import {blockType} from './exterior-grid.js'
import {overlooks,specialName} from './destinations.js'
import {makeDirectory,addresses,counts,kinds,regionEntries} from './addresses.js'
import {itinerary,mileage} from './grand-tour.js'
makeDirectory()
const route=itinerary()
const blocks={}
for(let j=-50;j<50;j++)for(let i=-50;i<50;i++){
 const key=blockType(i,j)
 blocks[key]=(blocks[key]||0)+1
}
const registry={blocks,
  name:'Vesper Bay · Two Coasts',version:5.1,units:'metres',axes:['east','south'],
  bounds:[-LIMIT,-LIMIT,LIMIT,LIMIT],pitch:ROAD,regionWidth:REGION,
  areaNote:'These coordinates delimit the 25-district street network. Procedural islands and water continue beyond the grid. Roads intersect at multiples of 132 m.',
  portals:kinds.map((name,i)=>({name,count:counts[i],service:['Rest, wardrobe and kitchen','Espresso','Outfit','Repair','Provisions','Outdoor promenade'][i]})),
  variants:['Vesper Collection','Aurelia Resort'].map(name=>({name,count:addresses.filter(p=>p&&specialName(p.id,p.kind)===name).length})),
  regions:districts.map((name,id)=>({id,name,style:themes[id],centre:[districtX(id),districtZ(id)],addresses:regionEntries[id].length})),
  overlooks,
  tour:{roadMetres:mileage(route),gates:route.map(p=>({id:p.id,district:p.r,name:p.name,x:p.x,z:p.z,kind:p.kind}))},
  directory:addresses.filter(Boolean).map(p=>[p.id,p.r,p.kind,p.x,p.z,p.name]),
  columns:['addressId','districtId','kindIndex','x','z','name']
}
writeFileSync('world_mashup.json',JSON.stringify(registry,null,2)+'\n')

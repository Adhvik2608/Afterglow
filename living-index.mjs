// Regenerate a searchable, offline destination list without shipping it to players.
import {writeFileSync} from 'node:fs'
import {districts} from './districts.js'
import {makeDirectory} from './addresses.js'
import {streetBlock} from './city-places.js'
import {buildInfrastructure} from './infrastructure.js'
import {buildCity} from './roam-city.js'
import {Surfaces} from './surfaces.js'
import {offering} from './venue-services.js'
import {roofLanding} from './roof-landing.js'
const surfaces=new Surfaces()
makeDirectory();buildCity(null,surfaces);buildInfrastructure(null,surfaces)
const rows=[['ID','District','Place','Type','East (m)','South (m)','Service 1','Service 2','Shift','Lift height (m)']]
const kinds={},regions={},summary={inCity:0,roofLifts:0,original:0,extra:0,scenic:0,field:0}
for(let j=-50;j<50;j++)for(let i=-50;i<50;i++)for(const p of streetBlock(i,j)){
 const area=districts[p.r],info=offering(p),roof=roofLanding({surfaces},p)
 summary.inCity++
 if(p.original)summary.original++
 else if(p.id>=100000)summary.extra++
 else if(p.id<20000)summary.scenic++
 else summary.field++
 kinds[p.type]=(kinds[p.type]||0)+1
 regions[area]=(regions[area]||0)+1
 if(roof)summary.roofLifts++
 rows.push([p.id,area,p.name,p.type,p.x.toFixed(2),p.z.toFixed(2),...info.goods,info.task,roof?Math.round(roof.floor):''])
}
const out=process.argv[2]
if(out)writeFileSync(out,'\ufeff'+rows.map(r=>r.map(v=>typeof v==='string'?'"'+v.replaceAll('"','""')+'"':v).join(',')).join('\r\n')+'\r\n')
console.log(JSON.stringify({summary,kinds,regions},null,2))

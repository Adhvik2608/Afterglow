import test from 'node:test'
import assert from 'node:assert/strict'
import {BoxGeometry} from 'three'
import {cityRegistry} from './city-places.js'
import {LIMIT,ROAD} from './districts.js'
import {blockType} from './exterior-grid.js'
import {buildInfrastructure} from './infrastructure.js'
import {blockPlaces} from './places.js'
import {roofLanding} from './roof-landing.js'
import {buildCity} from './roam-city.js'
import {Surfaces} from './surfaces.js'
import {traverse} from './traverse.js'

function game(){
 const surfaces=new Surfaces()
 buildCity(null,surfaces);buildInfrastructure(null,surfaces)
 return {x:0,z:0,surfaces,walking:true,park:{x:2*LIMIT,z:2*LIMIT,a:0},vehicle:{shape:'car'},vehicleY:0}
}

test('Every supported roof has a unique flat landing with room to walk in eight directions',()=>{
 const g=game(),n=LIMIT/ROAD,points=new Set(),totals={}
 for(let j=-n;j<n;j++)for(let i=-n;i<n;i++){
   const lot=blockType(i,j)
   for(const p of blockPlaces(i,j)){
     const hit=roofLanding(g,p)
     if(!hit)continue
     const {x,z,floor,a}=hit
     const key=x.toFixed(2)+','+z.toFixed(2)
     assert.ok(!points.has(key),'duplicate '+key)
     points.add(key)
     totals[lot]=(totals[lot]??0)+1
     assert.equal(Math.floor(x/ROAD),i);assert.equal(Math.floor(z/ROAD),j)
     assert.ok(floor>=10&&Math.cos(a-p.a)<-.999)
     assert.equal(g.surfaces.probe(x,z,500).floor,floor)
     for(let k=0;k<8;k++){
       const u=.18*Math.sin(k*Math.PI/4),v=.18*Math.cos(k*Math.PI/4)
       g.x=x;g.z=z
       g.character={floorY:floor,height:0}
       for(let t=0;t<10;t++){
         const state=traverse(g,g.character,1/50,g.x+u,g.z+v,true,true)
         assert.equal(state,'')
       }
       assert.ok(Math.abs(g.character.floorY-floor)<.02,'drop '+p.id)
       assert.ok(Math.hypot(g.x-x,g.z-z)>1.79,'blocked '+p.id)
     }
   }
 }
 assert.deepEqual(totals,{downtown:8190,core:378,deco:72,industrial:721,summit:2})
})

test('Streamed entrances reject missing contacts, low roofs, outdoor sites and unsafe equipment',()=>{
 const g=game(),registry=cityRegistry(g)
 registry.prepare()
 const p=g.cityPlaces.find(v=>v.type==='office'&&roofLanding(g,v))
 assert.ok(p)
 const hit=roofLanding(g,p)
 assert.equal(roofLanding({},p),null)
 assert.equal(roofLanding(g,null),null)
 assert.equal(roofLanding({surfaces:new Surfaces()},p),null)
 for(const type of ['marina','construction','pier','station','home','warehouse','lighthouse']){
   assert.equal(roofLanding(g,{...p,type}),null)
 }
 assert.equal(roofLanding(g,{...p,outdoor:true}),null)
 assert.equal(roofLanding(g,{...p,original:true}),null)
 assert.equal(roofLanding(g,{...p,floor:hit.floor-3}),null)
 // A thin mast between samples has no useful top face. A horizontal sweep
 // must detect its side wall even though the exact landing remains level.
 const mast=new BoxGeometry(.1,3,.6).translate(0,hit.floor+1.5,0)
 g.surfaces.addCore(mast,hit.x+1.18,hit.z)
 assert.equal(g.surfaces.probe(hit.x,hit.z,500).floor,hit.floor)
 assert.equal(roofLanding(g,p),null)
})

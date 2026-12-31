import test from 'node:test'
import assert from 'node:assert/strict'
import {addresses} from './addresses.js'
import {cityRegistry,streetBlock} from './city-places.js'
import {overlooks} from './destinations.js'
import {LIMIT,ROAD} from './districts.js'
import {buildInfrastructure} from './infrastructure.js'
import {blockPlaces} from './places.js'
import {buildCity} from './roam-city.js'
import {Surfaces} from './surfaces.js'
import {heightAt} from './terrain.js'
import {traverse} from './traverse.js'

const n=LIMIT/ROAD
test('Every street destination can be approached on foot and selects its own entrance',()=>{
 const surfaces=new Surfaces()
 buildCity(null,surfaces)
 buildInfrastructure(null,surfaces)
 const g={surfaces,walking:true,park:{x:2*LIMIT,z:2*LIMIT,a:0},vehicle:{shape:'car'},vehicleY:0}
 const registry=cityRegistry(g),ids=new Set()
 let extras=0
 for(let j=-n;j<n;j++)for(let i=-n;i<n;i++){
   const points=streetBlock(i,j)
   assert.ok(points.length,'empty block '+i+','+j)
   extras+=blockPlaces(i,j).length
   for(const p of points){
     const {x,z,a,id}=p
     assert.ok(Number.isInteger(id)&&!ids.has(id),'duplicate '+id)
     ids.add(id)
     assert.equal(Math.floor(x/ROAD),i);assert.equal(Math.floor(z/ROAD),j)
     assert.ok(p.name&&p.type&&Number.isInteger(p.kind)&&p.kind>=0&&p.kind<=4)
     // Start 20 cm outside each threshold. Use the movement controller
     // to establish standing height independently of the streamed marker.
     g.x=x-.2*Math.sin(a);g.z=z+.2*Math.cos(a)
     const h=heightAt(g.x,g.z)+(p.y||0)
     g.character={height:0,floorY:surfaces.probe(g.x,g.z,h).floor}
     assert.equal(traverse(g,g.character,1/60,x,z,false,true),'','walk '+id)
     assert.equal(g.x,x);assert.equal(g.z,z)
     const {water,above}=surfaces.probe(x,z,g.character.floorY)
     assert.ok(!water&&above-g.character.floorY>1.78,'standing space '+id)
     registry.prepare()
     const hit=registry.closest()
     assert.equal(hit?.id,id,'selection '+id)
     assert.ok(Math.abs(hit.floor-g.character.floorY)<.01,'height '+id)
   }
 }
 for(const p of [...addresses,...overlooks])if(p)assert.ok(ids.has(p.id),'missing '+p.id)
 assert.equal([...ids].filter(id=>id>=100000).length,extras)
 assert.equal(ids.size,54745)
})

test('Street selection respects walls, levels and moving cars, then streams a new neighbourhood',()=>{
 const p=blockPlaces(0,0)[0]
 const g={x:p.x,z:p.z,walking:true,character:{floorY:0},vehicleY:0,v:0}
 const registry=cityRegistry(g)
 const row=registry.nearby(),door=row[0]
 assert.equal(door.id,p.id)
 const distance=t=>Math.hypot(t.x-g.x,t.z-g.z)
 for(let k=1;k<row.length;k++)assert.ok(distance(row[k-1])<=distance(row[k]))
 g.character.floorY=door.floor+6
 assert.notEqual(registry.closest()?.id,p.id)
 g.character.floorY=door.floor
 g.x+=2*Math.sin(p.a);g.z-=2*Math.cos(p.a)
 assert.notEqual(registry.closest()?.id,p.id)
 g.x=p.x;g.z=p.z;g.walking=false;g.v=9
 assert.equal(registry.closest(),null)
 g.v=0;g.airborne=true
 assert.equal(registry.closest(),null)
 g.airborne=false
 assert.equal(registry.closest()?.id,p.id)
 g.x=-LIMIT+1;g.z=LIMIT-1
 const corner=registry.nearby()
 assert.ok(corner.length&&!corner.some(t=>t.id===p.id))
 for(const t of corner)assert.ok(Math.abs(t.x-g.x)<=2*ROAD&&Math.abs(t.z-g.z)<=2*ROAD)
 g.x=p.x;g.z=p.z
 assert.deepEqual(registry.nearby(),row)
})

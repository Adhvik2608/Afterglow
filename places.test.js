import test from 'node:test'
import assert from 'node:assert/strict'
import {blockPlaces} from './places.js'
import {blockType,hash} from './exterior-grid.js'
import {addressLot,district} from './districts.js'
import {buildCity} from './roam-city.js'
import {buildInfrastructure} from './infrastructure.js'
import {Surfaces} from './surfaces.js'
import {heightAt} from './terrain.js'

const walkBlocks=visit=>{
 for(let j=-50;j<50;j++)for(let i=-50;i<50;i++)visit(i,j,blockPlaces(i,j),blockType(i,j))
}
test('Extra entrances use their own stable per-block slots and respect reserved lots',()=>{
 const original=structuredClone(blockPlaces(0,0)),ids=new Set(),totals={},kinds=new Set(),regions=new Set()
 for(const [x,z] of [[50,0],[-51,0],[0,-51],[0,50],[NaN,3],[1.5,2]])assert.deepEqual(blockPlaces(x,z),[])
 walkBlocks((i,j,places,lot)=>{
   const n=places.length,h=hash(i,j),portal=addressLot(i,j)
   const expected={
     park:0,dune:0,ridge:0,hills:0,canyon:0,suburban:6,industrial:21,
     port:17+ +(!portal&&!((h>>>7)&1)),bridge:1+((h>>>7)&1),
     service:6,coast:h%5===3?2:3,beach:1+ +(h%5===3)+(i===11&&j===-33?2:0),
     downtown:9+ +(i===1&&j===-4||i===3&&j===1),garden:1,pier:3,strand:5,deco:6,summit:1
   }
   if(lot!=='core')assert.equal(n,expected[lot],lot+' '+i+','+j)
   totals[lot]=(totals[lot]??0)+n
   for(let m=0;m<n;m++){
     const p=places[m],{x,z,id,name,type,kind,a,r}=p
     assert.ok(Number.isInteger(id)&&id>=100000&&!ids.has(id))
     assert.equal(Math.floor((id-100000)/256),i+50+(j+50)*100)
     assert.equal(Math.floor(x/132),i);assert.equal(Math.floor(z/132),j)
     assert.ok(name&&type&&Number.isFinite(a))
     assert.equal(r,district(x,z))
     assert.ok(Number.isInteger(kind)&&kind>=0&&kind<=4)
     if(portal)assert.ok(Math.hypot(x-i*132-11.8,z-j*132-66)>3.5)
     for(let k=0;k<m;k++)assert.ok(Math.hypot(x-places[k].x,z-places[k].z)>3.5)
     ids.add(id);regions.add(r);kinds.add(kind)
   }
 })
 assert.equal(kinds.size,5);assert.equal(regions.size,25)
 assert.equal(totals.core,715);assert.equal(ids.size,48603)
 // The bounded lookup has evicted and regenerated the original block.
 assert.deepEqual(blockPlaces(0,0),original)
})

test('Every approach has dry footing, headroom and body clearance against real collision meshes',()=>{
 const world=new Surfaces()
 buildCity(null,world);buildInfrastructure(null,world)
 const rays=[[.4,0],[-.4,0],[0,.4],[0,-.4]]
 walkBlocks((i,j,places,lot)=>{
   for(const p of places){
     const {x,z,a,type,id}=p,h=heightAt(x,z)+(p.y||0)
     const {floor,above,water}=world.probe(x,z,h,0,0,.6)
     assert.ok(!water&&Math.abs(floor-h)<.5&&above-floor>1.78,'floor '+id)
     for(const [u,v] of rays)assert.ok(world.probe(x,z,floor,u,v).wall<=floor+.38,'clearance '+id)
     // Verify the contact plane just past the visual threshold. Open
     // pavilions, rides and sloping structures have no vertical door face.
     if(type==='pier'||type==='construction'||type==='pavilion'||type==='lighthouse')continue
     const d=type==='home'&&lot==='coast'?2.39:(p.depth??1.35)
     const u=Math.sin(a),v=-Math.cos(a)
     const hit=world.probe(x+u*(d-.17),z+v*(d-.17),floor,u*.35,v*.35)
     assert.ok(hit.wall>floor+.32,'wall '+id+' '+p.name)
   }
 })
})

test('One entrance is on the lobby glass of every marquee on all four sides of the city blocks',()=>{
 // Read the rendered frontage geometry rather than reimplementing the seeded
 // depth calculation. All lobby quads run from .28 to 5.85 m in pairs.
 const shops=[]
 buildCity(null,{addCore(geometry,x,z,angle){
   if(angle===undefined)return
   const p=geometry.attributes.position,c=Math.round(Math.cos(angle)),s=Math.round(Math.sin(angle))
   for(let k=0;k<p.count;k+=4){
     if(Math.abs(p.getY(k)-.28)>.001||Math.abs(p.getY(k+3)-5.85)>.001)continue
     const d=p.getX(k),w=p.getZ(k),width=p.getZ(k+1)-w
     shops.push({x:x+d*c+w*s,z:z+w*c-d*s,c,s,width})
     k+=4
   }
 }})
 const hits=new Set()
 for(let i=-3;i<3;i++)for(let j=-3;j<3;j++){
   if(i===-3&&j<0||i<0&&j===2||i>0&&j>0)continue
   const doors=blockPlaces(i,j).filter(p=>(p.id-100000)%256<32)
   assert.equal(new Set(doors.map(p=>p.a)).size,4)
   for(const p of doors){
     const x=p.x+1.35*Math.sin(p.a),z=p.z-1.35*Math.cos(p.a)
     const shop=shops.find(t=>{
       const d=(x-t.x)*t.c-(z-t.z)*t.s
       const u=((x-t.x)*t.s+(z-t.z)*t.c)/t.width
       return Math.abs(d)<.002&&u>0&&u<2
     })
     assert.ok(shop&&!hits.has(shop),'marquee '+p.id)
     hits.add(shop)
   }
 }
 assert.ok(shops.length>350);assert.equal(hits.size,shops.length)
})

test('Coastal and roadside landmarks use the names on their signs and retain their services',()=>{
 assert.deepEqual(blockPlaces(19,-1).map(p=>p.name),['Biscay','Biscay','Paloma','Paloma','Mirador','Mirador'])
 assert.deepEqual(blockPlaces(-41,-40).map(p=>p.name),['Surf Shop','Drift Bar','Star Tide Wheel'])
 assert.equal(blockPlaces(-40,-41).find(p=>p.name==='Rescue 07').y,3.35)
 assert.equal(blockPlaces(-41,-1).filter(p=>p.type==='hotel').length,5)
 assert.equal(blockPlaces(11,-33).filter(p=>p.type==='construction').length,2)
})

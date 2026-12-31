// Street and indoor agents share the exact threshold and visit clock. Keep
// only the current neighbourhood resident, independent of render detail.
import {inRiver,riverTowers} from './river-plan.js'
import {addresses,addressId,makeDirectory} from './addresses.js'
import {district,districts} from './districts.js'
import {blockPlaces} from './places.js'
import {overlooks} from './destinations.js'
import {heightAt} from './terrain.js'
import {blockType,hash} from './exterior-grid.js'
const {hypot,floor,abs,PI,sin,cos}=Math
const types=['home','cafe','boutique','workshop','market','park']
const attractions=['pier','club','lookout','station','pavilion','marina','lookout','lodge','station','station','workshop','construction','workshop']
const kinds=[1,1,0,3,1,3,0,0,3,3,3,3,3]
const sights=overlooks.map((s,n)=>({...s,type:attractions[n]||'lookout',outdoor:true,kind:kinds[n]??0,depth:0}))
const field={
 bridge:['Boat Club','marina',3],beach:['Beach Club','pavilion',1],coast:['Beach Club','pavilion',1],
 ridge:['Trail House','lodge',0],dune:['Dune Camp','lodge',0],garden:['Tea Garden','park',1],
 canyon:['Ridge House','lodge',0],hills:['Summit Club','lookout',0],end:['Island Outpost','marina',3]
}
export function streetBlock(i,j){
 if(inRiver(i*132+66,j*132+66)){
   const entries=[],signs=['Residences','Roastery','Atelier','Motors','Market']
   for(const b of riverTowers(i*132+66,j*132+66,120)){
     const d=b.d*.5+1.45,x=b.x+sin(b.a)*d,z=b.z+cos(b.a)*d
     if(floor(x/132)!==i||floor(z/132)!==j)continue
     const name=['Halcyon','Opal','Dawn','Marea','Crown','Astral','Terra','Estuary'][b.seed%8]+' '+signs[b.kind]
     entries.push({id:b.id,name:name+' · '+String(b.id).slice(1),waterfront:true,type:types[b.kind],kind:b.kind,x,z,r:14,a:-b.a,depth:1.35,outdoor:false})
   }
   return entries
 }
 const entries=blockPlaces(i,j).slice(),outer=i< -50||j< -50||i>=50||j>=50
 const id=addressId(i,j),a=!outer&&addresses[id]
 if(a){
   const park=a.kind===5
   entries.push({...a,kind:park?1:a.kind,type:types[a.kind],x:a.x-(park?0:1.55),a:PI/2,depth:park?0:1.35,outdoor:park,original:true})
 }
 const lot=blockType(i,j)
 if(!entries.length){
   const [suffix,type,kind]=field[lot]||['Community Hall','pavilion',1]
   // Trailheads stay at the public edge of a lot, clear of moving traffic.
   const x=i*132+(outer?66:9.5),z=j*132+66,r=district(x,z)
   if(outer&&heightAt(x,z)<=-.88)return entries
   entries.push({id:outer?3000000+hash(i,j):20000+id,name:districts[r]+' '+suffix,type,kind,x,z,r,a:PI/2,depth:0,outdoor:true})
 }
 for(const s of sights)if(floor(s.x/132)===i&&floor(s.z/132)===j)entries.push(s)
 return entries
}
export function cityRegistry(g){
 makeDirectory()
 let ix,iz
 g.cityPlaces=[]
 g.cityTime=0
 function prepare(){
   const i=floor(g.x/132),j=floor(g.z/132)
   if(i===ix&&j===iz)return
   ix=i;iz=j
   const row=g.cityPlaces
   row.length=0
   for(let v=j-1;v<=j+1;v++)for(let u=i-1;u<=i+1;u++){
     for(const p of streetBlock(u,v)){
       const y=heightAt(p.x,p.z)+(p.y||0)
       const ground=g.surfaces?.probe(p.x,p.z,y,0,0,.6).floor??y
       row.push({depth:1.35,...p,floor:ground})
     }
   }
 }
 function closest(){
   if(!g.walking&&(g.v>=2||g.airborne))return null
   let best=null,dist=Infinity
   const y=g.walking?g.character.floorY:g.vehicleY
   for(const p of g.cityPlaces){
     const dx=g.x-p.x,dz=g.z-p.z,d=dx*dx+dz*dz
     if(d>=dist||d>(g.walking?p.outdoor?36:p.original?20.25:12.25:169))continue
     if(Number.isFinite(y)&&abs(y-p.floor)>(p.outdoor?3.8:2.1))continue
     if(!p.outdoor&&dx*sin(p.a)-dz*cos(p.a)>p.depth+.45)continue
     dist=d;best=p
   }
   return best
 }
 function nearby(){
   prepare()
   const d=p=>hypot(p.x-g.x,p.z-g.z)
   return g.cityPlaces.slice().sort((p,q)=>d(p)-d(q)||p.id-q.id)
 }
 return {prepare,closest,nearby}
}

import test from 'node:test'
import assert from 'node:assert/strict'
import {blockType} from './exterior.js'
import {landmarkStyles,CABINS} from './landmarks.js'
import {kit} from './exterior-kit.js'
import {gardenLot,addressLot,district,ROAD,LIMIT} from './districts.js'
test('All 10,000 cells respect the inner city, park and address reservations',()=>{
 const tally=new Map(),regions=new Set(),n=LIMIT/ROAD
 for(let i=-n;i<n;i++)for(let j=-n;j<n;j++){
  const type=blockType(i,j)
  regions.add(district(i*ROAD+66,j*ROAD+66))
  assert.equal(type==='park',gardenLot(i,j))
  assert.equal(type==='core',i>=-3&&i<3&&j>=-3&&j<3)
  if(addressLot(i,j))assert.notEqual(type,'bridge')
  assert.notEqual(type,'end')
  tally.set(type,(tally.get(type)||0)+1)
 }
 assert.equal(tally.get('core'),36)
 assert.equal(regions.size,25)
 assert.equal([...tally.values()].reduce((a,b)=>a+b),10000)
 for(const name of ['coast','hills','beach','bridge','suburban','downtown','industrial','port','canyon','garden','park'])assert.ok(tally.get(name)>0,name)
 for(let i=-n;i<n;i++){
   for(const j of [n,-n-1]){
    assert.equal(blockType(i,j),'end')
    assert.equal(blockType(j,i),'end')
   }
 }
})
test('Every exterior template fits a 16-bit index buffer and has finite geometry',()=>{
 const names={ridge:3,dune:3,hills:3,canyon:3,downtown:3,suburban:2,bridge:2,port:2,beach:2,coast:2,industrial:1,garden:1,street:1,rail:1,parkLights:1,end:1,...landmarkStyles}
 for(const [name,count] of Object.entries(names))for(let i=0;i<count;i++){
  const sheets=kit({},name,i)
  assert.ok(sheets[0].idx.length>0)
  for(const s of sheets){
   const n=s.v.length/3
   assert.ok(n<65536)
   assert.equal(s.uv.length,n*2)
   assert.equal(s.clr.length,n*3)
   assert.ok(s.v.every(Number.isFinite))
   assert.ok(s.idx.every(id=>id>=0&&id<n))
  }
  if(name==='hills'||name==='canyon')assert.equal(sheets[2].idx.length>0,i===1)
 }
})

test('Landmark reservations and gondola pool fit the culling window',()=>{
 for(const [i,j,type] of [[-41,-40,'pier'],[-40,-41,'strand'],[19,-1,'deco'],[-41,-1,'service'],[-21,-21,'summit']]){
   assert.equal(blockType(i,j),type)
 }
 const piers=[]
 for(let i=-50;i<50;i++)for(let j=-50;j<50;j++)if(blockType(i,j)==='pier')piers.push([i,j])
 assert.ok(piers.length>1)
 // Prove that every possible 7 x 7 cell window contains at most one pier.
 for(let a=0;a<piers.length;a++)for(let b=a+1;b<piers.length;b++){
   assert.ok(Math.abs(piers[a][0]-piers[b][0])>6||Math.abs(piers[a][1]-piers[b][1])>6)
 }
 assert.ok(CABINS<=49)
})

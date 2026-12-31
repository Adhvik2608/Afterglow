import {test} from 'node:test'
import assert from 'node:assert/strict'
import {attachWallet,newSlot,balance} from './save.js'
import {makeDirectory} from './addresses.js'
import {districtList} from './city-desk.js'
import {order,offering,cityWork,stamp} from './venue-services.js'
import {boardWheel,wheelSpeed} from './pier-ride.js'
import {CABINS} from './landmarks.js'
makeDirectory()
function guest(){
 let money=0
 attachWallet(()=>money,n=>money+=n)
 const career=newSlot()
 return {career,drivers:career.drivers,driver:0,cityTime:14,room:{id:5050,type:'cafe',r:12,kind:1},boost:0,damage:0,wear:0,mods:career.cars[0]}
}
test('A failed repeat or a duplicate handoff never pays, orders debit only affordable goods',()=>{
 const g=guest(),work=cityWork(g),next={id:5051,r:12,type:'boutique',kind:2}
 assert.match(order(g,0),/need/);assert.equal(g.boost,0)
 work.task()
 assert.equal(work.pick('Broken'),false);assert.equal(balance(),0)
 let result
 for(const item of work.task())result=work.pick(item)
 assert.equal(result,true);assert.equal(work.pick('Beans'),null)
 assert.equal(work.task(),undefined);assert.equal(balance(),45)
 assert.match(order(g,1),/refilled/);assert.equal(balance(),31)
 assert.equal(g.career.stats.spent,14);assert.equal(g.boost,1)
 assert.equal(work.dispatch(g.room),false)
 assert.equal(work.dispatch(next),true);assert.equal(work.deliver(),false)
 g.room=next
 assert.equal(work.deliver(),true);assert.equal(work.deliver(),false)
 assert.equal(balance(),126)
 stamp(g,next);stamp(g,next);assert.deepEqual(newSlot(g.career).city,{districts:4096,shifts:1,parcels:1})
 assert.ok(work.dispatch({id:3}));g.career=newSlot();assert.equal(work.parcel,null)
})
test('All 25 lists are complete and each venue offers two products and an activity',()=>{
 const ids=new Set(),kinds=new Map()
 for(let r=0;r<25;r++)for(const p of districtList(r)){
   assert.equal(p.r,r);assert.ok(!ids.has(p.id));ids.add(p.id)
   kinds.set(p.type,p)
   const o=offering(p)
   assert.ok(o.label&&o.task&&o.line&&o.parcel)
   assert.equal(new Set(o.parts).size,4);assert.equal(o.goods.length,2)
 }
 assert.equal(ids.size,54745)
 const g=guest()
 for(const p of kinds.values()){
   g.room=p
   assert.ok(order(g,0));assert.ok(order(g,1))
 }
})
test('Ride boards near the base and follows a rotating cabin over a full revolution',()=>{
 for(const time of [0,11,57,123,1740]){
   const r=boardWheel({x:-5346,z:-5148},time)
   assert.equal(r.x,-5346);assert.equal(r.z,-5231.5)
   assert.ok(Math.abs(Math.sin(time*wheelSpeed+r.phase)+1)<.013)
   assert.ok(Math.abs(Math.sin(time*wheelSpeed+r.phase+Math.PI)-1)<.013)
   assert.ok(Math.abs((r.phase*CABINS/(2*Math.PI))%1)<1e-10||Math.abs((r.phase*CABINS/(2*Math.PI))%1)>.9999999)
 }
})

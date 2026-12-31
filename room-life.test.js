import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {roomLife} from './room-life.js'
import {roomCast} from './room-cast.js'
import {visitAt,doorActivity} from './visits.js'

const cafe={id:5050,x:10.25,z:66,kind:1,type:'cafe'}
const clear=(x,z)=>Math.abs(x)<5.61&&z>=-4.55&&z<=11.09&&
 !(z>4.55&&z<5.42&&(x<1.81||x>3.63))&&
 !(z> -3.47&&z< -1.65&&x> -1.035&&x<3.135)

test('A blocked aisle prompts an early sidestep without delaying checkout or the street crossing',()=>{
 const life=roomLife(),pool=life.crew.slice()
 life.enter(cafe)
 const p=life.crew[3],clerk=life.crew[0]
 let moved=false,exchange=false,left=false,bought=false,previous
 for(let i=0;i<60*70;i++){
   const t=i/60
   const opening=life.update(t,t,.77,2,0,clear)
   assert.equal(opening,doorActivity(cafe,t))
   for(let j=0;j<pool.length;j++){
     const person=life.crew[j]
     assert.equal(person,pool[j])
     if(person.role==='visitor'){
       const trip=visitAt(cafe,t,person.slot)
       assert.equal(person.inside,trip.inside)
       assert.equal(person.actorId,trip.actorId)
     }
     if(person.inside&&!person.seat)assert.ok(clear(person.x,person.z))
   }
   if(!p.inside){previous=null;continue}
   if(previous){
     assert.ok(Math.hypot(previous.x-p.x,previous.z-p.z)<.045)
     assert.ok(Math.abs(previous.a-p.angle)<.098)
   }
   assert.ok(Math.hypot(p.x-.77,p.z-2)>.68)
   moved||=p.yielding&&p.z>2.2&&Math.abs(p.x-.77)>.4
   exchange||=p.action==='order'&&p.talk>0&&clerk.handoff>.8
   bought||=p.purchase&&p.carry===1
   left||=p.indoors>.998&&Math.abs(p.x)<.5&&p.z>4.4
   previous={x:p.x,z:p.z,a:p.angle}
 }
 assert.ok(moved&&exchange&&bought&&left)
})

test('The operator faces an approaching customer, acknowledges once, serves, then returns to work',()=>{
 const life=roomLife(),[clerk]=life.crew
 life.enter(cafe)
 for(let i=0;i<180;i++){
   const t=i/60
   life.update(t,t,1.67,-1.17,i>90?Math.max(0,1.35-(i-90)/60):0,clear)
   if(i===35)assert.ok(clerk.wave>.5&&clerk.talk>0)
   if(i===128){
     assert.ok(clerk.handoff>.9&&clerk.talk===1&&!clerk.wave)
     assert.ok(Math.abs(clerk.x-1.67)<.08&&Math.cos(clerk.angle)<-.95)
   }
 }
 assert.equal(clerk.wave,0);assert.equal(clerk.handoff,0)
 clerk.until=4.8
 life.update(3.01,3.01,1.67,-1.17,0,clear)
 assert.ok(clerk.wave&&clerk.talk)
})

test('Only recent nearby impacts prompt a short response, without changing seats or allocating new rigs',()=>{
 const life=roomLife(),scene=new T.Scene()
 const cast=roomCast(scene,life.crew),camera=new T.PerspectiveCamera()
 const count=scene.children.length
 const incident={x:9,z:66,time:10,kind:'wall',deltaV:17}
 camera.position.set(0,1.6,4.1)
 life.enter(cafe,incident,12)
 for(let i=0;i<=90;i++){
   const time=i*.05
   life.update(time,time,0,3.46,0,clear)
   const [clerk,local]=life.crew
   if(i===13)assert.ok(local.alarm>.9&&clerk.panic)
   assert.equal(local.x,-2.91);assert.equal(local.z,.09)
   cast.draw(camera,{level:i%3},time,0,3.46)
   assert.equal(scene.children.length,count)
   assert.ok(life.crew.filter(p=>p.rendered).length<=(i%3?5:2))
   for(const mesh of scene.children)if(mesh.isInstancedMesh){
     assert.ok(mesh.instanceMatrix.array.every(Number.isFinite))
   }
 }
 assert.ok(life.crew.every(p=>!p.alarm))
 for(const event of [null,{...incident,x:44},{...incident,time:1},{...incident,deltaV:1}]){
   life.enter(cafe,event,12)
   life.update(.68,.68,0,3.46,0,clear)
   assert.ok(life.crew.every(p=>!p.alarm&&!p.panic))
 }
})

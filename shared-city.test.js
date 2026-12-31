import test from 'node:test'
import assert from 'node:assert/strict'
import {shareCity} from './shared-city.js'
import {PeerPool} from './net-state.js'
import {createDrive} from './roam-drive.js'
import {missionMode} from './sandbox.js'
import {watchStreet,resetAttention} from './pedestrian-awareness.js'
import {packStreet} from './street-snapshot.js'
import {actionText} from './indoor-sync.js'

function setup(t,self=0){
 const {g,step}=createDrive('pro',{assist:'partial'})
 const peers=new PeerPool()
 t.after(()=>g.activity.dispose())
 missionMode(g,'Cruise')
 step(1/60,new Set(),()=>{})
 g.shared=shareCity(g,self,peers)
 return {g,peers,world:{v:1,self,owner:0,age:30,stamp:0,time:34105,clock:3,density:47,events:[],shops:[]}}
}
test('A visitor can change the course of traffic once and cannot damage a remote player or overwrite a recycled car',t=>{
 const {g,world}=setup(t),c=g.traffic[0]
 const damage=g.damage,stamp=1234
 const event=[1,stamp,1,0,Math.round(100*c.x),Math.round(100*c.z),0,1000,950,721,-360,820,0]
 world.events.push(event)
 g.shared.receive(world,100,50)
 assert.equal(g.incident.kind,'traffic');assert.equal(g.shared.lastCrash.seat,1)
 assert.ok(c.hazards>3&&c.stunned>2&&Math.abs(c.v-7.21)<.001)
 assert.equal(g.damage,damage);assert.equal(g.shared.pack().events.length,0)
 c.v=2
 g.shared.receive(world,250,30)
 assert.equal(c.v,2)
 event[2]++;event[4]+=5000
 g.shared.receive(world,400,30);assert.equal(c.v,2)
})
test('A closing guest draws a walker’s attention even when the source player is on foot',t=>{
 const {g,peers}=setup(t)
 const now=performance.now()
 peers.accept([[1,8,0,1200,0,1400,0,1,0,0]],[],now)
 g.walking=true;g.shared.step(.016)
 const p={axis:0,x:0,z:0,side:1,dir:1,speed:1.2,panic:0,recover:0}
 resetAttention(p)
 watchStreet(g,p,0,.016,4,4,32,0,0,0,false,true)
 assert.ok(p.panic>0&&p.notice>0);assert.equal(p.watchZ,12)
 peers.list[1].vehicleY=200;g.shared.step(.016)
 assert.equal(g.shared.obstacles.length,0)
})
test('Server clock and density affect the convoy without changing the driver’s settings or personal timers',t=>{
 const {g,world}=setup(t,1),s=g.shared,now=performance.now()
 const personal=[g.clock,g.density,g.cityTime,g.time]
 world.street=packStreet(g);world.stamp=5000
 s.receive(world,now,60);s.step(.016)
 assert.ok(s.following&&s.time>=34);assert.equal(s.density,47);assert.equal(s.clock,'Day')
 assert.equal(s.pack().street,null)
 assert.deepEqual([g.clock,g.density,g.cityTime,g.time],personal)
 world.owner=1;world.street=null
 s.receive(world,now+200,45)
 assert.ok(!s.following&&s.pack().street.cars.length>0)
 s.dispose();assert.equal(g.shared,null);assert.equal(g.indoorSync,null)
 assert.deepEqual([g.clock,g.density,g.cityTime,g.time],personal)
})
test('Shop activity distinguishes products and services without sending sale amounts',()=>{
 assert.equal(actionText(1,0),'checked out')
 assert.equal(actionText(1,5),'serviced a car')
 assert.equal(actionText(1,4),'changed outfits')
 assert.equal(actionText(6,0),'delivered a parcel')
})

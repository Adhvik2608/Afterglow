import test from 'node:test'
import assert from 'node:assert/strict'
import {L,initRace,selectRoute,advance,tourControls,tourInput} from './track.js'
import {setupWeekend,requestStop,steward} from './race-weekend.js'
import {Clip} from './director.js'
test('Rolling replay preserves the live car and wraps heading smoothly',()=>{
 const clip=new Clip(),g={gear:'R',driver:1,a:3.12}
 for(let i=0;i<=480;i++){g.x=i;clip.put(g,{mask:1,pad:4})}
 assert.equal(clip.n,480)
 assert.equal(clip.mask[clip.index(0)],5)
 clip.sample(g,0);assert.equal(g.x,1);clip.restore(g)
 assert.equal(g.x,480);assert.equal(g.gear,'R')
 g.x++;g.a=-3.12;clip.put(g,{})
 clip.sample(g,478.5);assert.ok(Math.abs(g.a-Math.PI)<.001);clip.restore(g)
 assert.equal(g.x,481);assert.equal(g.a,-3.12)
})
test('One-lap qualifying feeds all eight grid positions',()=>{
 selectRoute(false,'vesper')
 const g=initRace(false,1),keys=tourControls(),settings={assist:'full'}
 setupWeekend(g,true)
 requestStop(g);assert.equal(g.pitRequest,0)
 for(let i=0;i<8000&&!g.finished;i++){tourInput(g,keys);advance(g,1/60,keys,settings,()=>{})}
 assert.ok(g.finished&&g.s>=L&&g.s<L+5)
 for(let i=1;i<=8;i++){
   const r=initRace(false,1)
   setupWeekend(r,false,i)
   assert.equal(new Set(r.grid.map(c=>c.s)).size,8)
   assert.equal(r.grid.filter(c=>c.s>r.s).length,i-1)
 }
})
test('Pit stop arrests the car, resets wear and installs the requested compound',()=>{
 selectRoute(false,'vesper')
 const g=initRace(false,1)
 setupWeekend(g,false)
 g.time=14;g.s=.921*L;g.v=57;g.wear=.6
 requestStop(g);requestStop(g)
 let stationary=0
 for(let i=0;i<300&&!g.stops;i++){
   steward(g,1/60)
   g.s+=g.v/60
   if(g.pitTime){assert.equal(g.v,0);stationary++}
 }
 assert.ok(stationary>=168)
 assert.equal(g.compound,'Slick')
 assert.equal(g.wear,0)
 assert.equal(g.stops,1)
 g.live=true;requestStop(g);assert.equal(g.pitRequest,0)
})
import {template,driverCard} from './driver-card.js'
import {newSlot} from './save.js'
test('Driver presets use just the supported rig and survive a save cycle',()=>{
 const sample=template(newSlot().drivers[1],1)
 assert.equal(sample.alias,'Sol')
 sample.alias='Ari';sample.hair=0xff0022
 assert.equal(newSlot({drivers:[sample]}).drivers[0].name,'Ari')
 assert.throws(()=>driverCard({...sample,alias:'<b>'}))
 assert.throws(()=>driverCard({...sample,outfit:99}))
})

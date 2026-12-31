import {test} from 'node:test'
import assert from 'node:assert/strict'
import {advanceClimate,clockHour,weatherName,packClimate,setClimate,climates,selectPeriod} from './climate.js'
import {atmosphereProbe} from './climate-view.js'
function start(){
 const g={clock:'Storm',time:0}
 advanceClimate(g,0)
 return g
}
function run(g,dt){
 for(let i=0;i<Math.round(dt*20);i++)advanceClimate(g,.05)
}
test('The solar clock wraps continuously, supports variable rates and leaves race timers intact',()=>{
 const g=start()
 assert.ok(setClimate(g,'Clear',23.5,true))
 run(g,60);assert.ok(Math.abs(clockHour(g)-.5)<.0001)
 run(g,1380);assert.ok(Math.abs(clockHour(g)-23.5)<.0001)
 assert.equal(g.time,0)
 assert.ok(g.moon.y>.8&&g.solar.y<-.8&&g.lampGain>.97)
 setClimate(g,'Clear',10,true,120)
 run(g,60)
 assert.ok(Math.abs(clockHour(g)-12)<.001&&g.solar.y>.86)
 assert.ok(g.lampGain<.06&&g.day>.98)
 assert.equal(setClimate(g,'Fake',10),false)
 assert.equal(setClimate(g,'Clear',NaN),false)
 assert.equal(g.clock,'Storm')
})
test('All six fronts transition without jumps and pavement drains after precipitation stops',()=>{
 const g=start()
 for(const name of climates){
   const prev=g.rain
   assert.equal(setClimate(g,name,18),true)
   assert.equal(g.rain,prev)
   run(g,13)
   assert.equal(weatherName(g),name)
   assert.ok(g.sunset>.98)
   assert.equal(g.rain>.1,climates.indexOf(name)>=3)
   assert.equal(g.mist>.75,name==='Foggy')
   assert.ok(Math.abs(Math.hypot(g.solar.x,g.solar.y,g.solar.z)-1)<.0001)
 }
 setClimate(g,'Clear',12);run(g,6)
 assert.ok(g.rain<.05&&g.wetness>.33)
 run(g,54);assert.ok(g.wetness<.005)
 selectPeriod(g,'Storm');run(g,5)
 assert.equal(weatherName(g),'Tropical Storm')
 assert.ok(g.rain>.9)
 assert.equal(selectPeriod(g,'bogus'),false)
})
test('Guests follow the host time, weather and film without losing local choices',()=>{
 const host=start(),guest=start()
 setClimate(host,'Light Drizzle',11.75,true,60)
 setClimate(guest,'Foggy',17)
 run(host,20)
 guest.shared={self:1,time:400.5,climate:packClimate(host,400)}
 assert.deepEqual(guest.shared.climate,[3,725,60,400000,Math.round(host.wetness*1000)])
 run(guest,4)
 assert.ok(Math.abs(clockHour(guest)-725.5/60)<.001)
 assert.ok(Math.abs(guest.wetness-host.wetness)<.001)
 assert.equal(weatherName(guest),'Light Drizzle')
 guest.shared=null
 assert.equal(weatherName(guest),'Foggy');assert.equal(clockHour(guest),17)
})
test('Probe refresh skips repeated frames and uses the original texture through time and weather changes',()=>{
 const g=start(),p=atmosphereProbe(),sky={r:.31,g:.36,b:.46}
 const image=p.probe.value
 p.refresh(g,0,sky,false)
 const v=image.version,night=image.image.data.slice()
 p.refresh(g,2,sky,false)
 assert.equal(image.version,v)
 setClimate(g,'Clear',12)
 run(g,10)
 p.refresh(g,.1,sky,false)
 assert.equal(image.version,v)
 p.refresh(g,.4,sky,false)
 assert.equal(image.version,v+1)
 assert.equal(p.probe.value,image)
 assert.notDeepEqual(image.image.data,night)
 image.dispose()
})

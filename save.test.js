import test from 'node:test'
import assert from 'node:assert/strict'
import {SAVE_KEY,career,readProfile,commit,attachWallet,rewardRP,writeProfile,newSlot} from './save.js'
import {buy,service} from './shop.js'
import {roster,equip,powerFactor,finalDrive,dynamics} from './sandbox-physics.js'
function storage(t){
 const original=Object.getOwnPropertyDescriptor(globalThis,'localStorage'),items=new Map()
 Object.defineProperty(globalThis,'localStorage',{value:{getItem:key=>items.get(key)||null,setItem:(key,value)=>items.set(key,value)},configurable:true})
 t.after(()=>{if(original)Object.defineProperty(globalThis,'localStorage',original);else delete globalThis.localStorage})
 return items
}
test('v4 garage migration, damaged current copy, invalid import and bounded cloud fields',async t=>{
 const items=storage(t)
 items.set('vesper-garage-v4',JSON.stringify({vehicle:5,paint:42,gearbox:'Manual',drivers:[{name:'<i>unsafe</i>',build:1}],density:15}))
 const save=await import('./save.js?legacy')
 const p=save.readProfile()
 assert.equal(p.version,5);assert.equal(p.slots.length,3);assert.equal(p.slots[0].cars[5].paint,42)
 assert.equal(p.slots[0].settings.gearbox,'Manual');assert.equal(p.slots[0].drivers[0].name,'Kai')
 save.commit();p.slots[0].vehicle=9;save.commit()
 items.set(SAVE_KEY,'{corrupt')
 const repaired=await import('./save.js?recovery')
 assert.equal(repaired.career().vehicle,5)
 assert.match(repaired.storageStatus,/backup/)
 const replacement=structuredClone(repaired.readProfile())
 replacement.slots[0].cars[1].ratio=7000
 replacement.slots[0].settings.clock='<img onerror=bogus>'
 replacement.slots[0].drivers[0].name='invalid'
 replacement.slots[0].garages[0][0]=999
 assert.equal(repaired.writeProfile(replacement),true)
 assert.equal(repaired.career().cars[1].ratio,120)
 assert.equal(repaired.career().settings.clock,'Storm')
 assert.equal(repaired.career().drivers[0].name,'Kai')
 assert.equal(repaired.career().garages[0][0],0)
 assert.throws(()=>repaired.writeProfile({version:1000}),/Invalid/)
 assert.equal(repaired.career().vehicle,5)
})
test('Cash spending, unlocks, insurance claims, favorites, mods and slot switching',t=>{
 storage(t)
 let cash=0
 attachWallet(()=>cash,n=>{cash+=n})
 const g={career:career()}
 equip(g,3)
 assert.match(buy(g,'engine'),/Earn/)
 assert.equal(g.mods.engine,0)
 cash=6900
 assert.equal(rewardRP(cash),276)
 assert.equal(rewardRP(-90),0)
 assert.equal(g.career.unlocks.club,true)
 assert.equal(g.career.unlocks.annex,true)
 assert.match(buy(g,'engine'),/installed/)
 assert.equal(powerFactor(g),1.073)
 assert.equal(cash,5800)
 assert.match(service(g,true),/Insurance/)
 g.mods.favourite=true;g.mods.decal=4;g.damage=.9
 equip(g,1);equip(g,3)
 assert.equal(g.damage,.9)
 assert.match(service(g,true),/Claim/)
 assert.equal(cash,5300);assert.equal(g.damage,0)
 assert.equal(g.career.stats.claims,1)
 readProfile().active=2;commit()
 assert.equal(career().cars[3].engine,0)
 const next=structuredClone(readProfile())
 next.active=0
 writeProfile(next)
 assert.equal(career().cars[3].engine,1)
 assert.equal(career().cars[3].favourite,true)
 assert.equal(career().cars[3].decal,4)
 assert.equal(career().stats.spent,1600)
})
test('Upgraded drivelines retain finite thermal and spring state on every platform',()=>{
 const g={career:newSlot(),gearbox:'Auto',tcs:true,absOn:true,stm:true,rain:1,s:0}
 for(const v of roster){
  equip(g,v.id)
  Object.assign(g.mods,{ratio:120,suspension:145,stance:-30,aero:2,engine:3,brakes:2})
  assert.ok(finalDrive(g)>v.finalDrive)
  for(let j=0;j<900;j++){
    g.turn=Math.sin(j*.12)
    dynamics(g,1/60,+(j%240<185),+(j%240>=185),false,j%240<55,10)
    g.s+=Math.abs(g.speed)/60
    assert.ok(Number.isFinite(g.speed+g.roll+g.pitch+g.disc+g.spin+g.tire))
    assert.ok(g.speed<=94&&g.speed>=-12&&g.ride>=.023&&g.disc<=1200)
  }
 }
})

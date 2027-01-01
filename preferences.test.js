import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {defaults,settingsList,sections,validKey,memoryEstimate,remap,physical,validateOptions} from './settings-schema.js'
import {RaceInput} from './controls.js'
import {proximityGain,voiceRoom} from './convoy-voice.js'
test('Every visible setting has an allowed default and a matching JSON schema',()=>{
 const schema=JSON.parse(readFileSync(new URL('./settings.schema.json',import.meta.url)))
 const names=new Set(sections.flatMap(s=>s[1]))
 for(const [k,,vals,labels] of settingsList){
   assert.ok(names.has(k),k)
   assert.ok(vals.includes(defaults[k]),k)
   assert.equal(labels.length,vals.length)
   assert.deepEqual(schema.properties[k].enum,vals)
   assert.deepEqual(schema.properties[k].default,defaults[k])
 }
 const s=validateOptions({crosshair:'bad',brightness:-12,speech:25,bindings:{KeyF:'KeyW',Escape:'KeyF'},unknown:35})
 assert.equal(s.crosshair,'simple');assert.equal(s.brightness,100);assert.equal(s.speech,25)
 assert.equal(s.unknown,35);assert.deepEqual(s.bindings,{KeyF:'KeyW'})
})
test('Remapping swaps keys and supports middle and side mouse buttons',()=>{
 const b={}
 assert.ok(!validKey('Escape'))
 assert.ok(remap(b,'KeyF','KeyV'));assert.equal(physical(b,'KeyV'),'F')
 assert.ok(remap(b,'KeyF','Mouse1'));assert.equal(physical(b,'KeyF'),'M3')
 assert.ok(remap(b,'KeyF','KeyV'));assert.ok(remap(b,'KeyF','KeyF'))
 assert.deepEqual(b,{})
})
test('Resolution, multisampling, streaming and precision affect the memory forecast',()=>{
 const est=(s,t=14)=>memoryEstimate({...defaults,...s},1920,1080,2,false,t,200)
 assert.equal(est({resolution:.55,outputSize:720}).level,'safe')
 assert.ok(est({aa:'msaa'}).used>est({aa:'off'}).used)
 assert.ok(est({extension:100}).used>est({extension:0}).used)
 const levels=new Set(Array.from({length:550},(_,i)=>est({aa:'off',outputSize:720},i).level))
 assert.deepEqual([...levels],['safe','near','over'])
})
test('Gamepad face, d-pad and shoulder inputs generate exactly one menu edge',()=>{
 const buttons=Array.from({length:16},()=>({pressed:false,value:0})),p={connected:true,buttons,axes:[0,0,0,0]}
 Object.defineProperty(navigator,'getGamepads',{configurable:true,value:()=>[p]})
 try{
   const q=new RaceInput(),actions=[]
   q.connected=true
   const poll=()=>q.poll(true,v=>actions.push(v))
   for(const i of [0,1,12,13,14,15,4,5]){buttons[i].pressed=true;poll();poll();buttons[i].pressed=false;poll()}
   assert.deepEqual(actions,['Enter','Escape','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','KeyA','KeyD'])
 }finally{delete navigator.getGamepads}
})
test('Voice has an opt-in and proximity gate and releases active tracks on stop',async()=>{
 const g={x:0,z:0,preferences:{voice:false,proximity:100}},p={show:true,x:1,z:0}
 assert.equal(proximityGain(g,p),0);g.preferences.voice=true;assert.equal(proximityGain(g,p),1)
 p.z=67;assert.equal(proximityGain(g,p),0);p.z=1
 let requests=0,stopped=0
 const t={enabled:true,stop(){stopped++}}
 const link={n:1,mic:{replaceTrack:async()=>{}},channel:{readyState:'open'}}
 const links=new Map([[1,link]])
 const v=voiceRoom(g,links,{list:[null,p]})
 globalThis.document={hidden:false,createElement:()=>({style:{},remove(){}}),body:{append(){}}}
 Object.defineProperty(navigator,'mediaDevices',{configurable:true,value:{getUserMedia:async()=>{requests++;return {getAudioTracks:()=>[t]}}}})
 try{
   v.tick();assert.equal(requests,0)
   await v.press();assert.equal(link.attached,t)
   p.z=100;v.tick();assert.equal(link.attached,null)
   v.stop();assert.equal(stopped,1);assert.equal(t.enabled,false)
 }finally{v.dispose();delete navigator.mediaDevices;delete globalThis.document}
})

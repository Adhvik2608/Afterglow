// Render the actual effects mixer into memory. The music library is excluded
// before bundling, and Playwright has no network access during this check.
import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {build} from 'esbuild'
import {chromium} from 'playwright'

const {outputFiles}=await build({
 stdin:{resolveDir:fileURLToPath(new URL('.',import.meta.url)),contents:`
   import {createAudio} from './sound.js'
   import {createDrive} from './roam-drive.js'
   import {BoxGeometry} from 'three'
   import {streetTransmission} from './field-audio.js'
   window.systemUnderTest={createAudio,createDrive,BoxGeometry,streetTransmission}
 `},
 plugins:[{name:'no-radio',setup(b){
   b.onResolve({filter:/^\.\/radio\.js$/},()=>({path:'off',namespace:'silent'}))
   b.onLoad({filter:/.*/,namespace:'silent'},()=>({contents:'export const tracks=[]'}))
 }}],
 bundle:true,write:false,minify:true
})

async function render(){
 const {createAudio,createDrive,BoxGeometry,streetTransmission}=window.systemUnderTest
 const {g}=createDrive('pro',{assist:'off'})
 g.activity.dispose()
 const rate=24000,duration=5
 const ctx=new OfflineAudioContext(2,duration*rate,rate)
 // OfflineAudioContext completes with the rendered buffer. Its lifecycle
 // needs no close call, unlike the interactive context used by dispose().
 window.AudioContext=function(){return ctx}
 ctx.close=async()=>{}
 const audio=createAudio({mute:false,radio:false},()=>{})
 const random=Math.random
 let seed=173
 Math.random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
 try{audio.setup()}finally{Math.random=random}
 Object.assign(g,{walking:true,gear:1,v:2,time:1,walkers:0,rain:0,wetness:0,x:0,z:57,count:1})
 const car=g.traffic[0]
 Object.assign(car,{x:5,z:57,v:15,a:0,alive:true,roadY:0})
 Object.assign(g.character,{mode:'Walk',height:0,floorY:0,yaw:0,vx:0,vz:-2})
 const open=streetTransmission(g,car)
 const wall=new BoxGeometry(.2,4,7).translate(0,2,0)
 const steps=Array.from({length:duration*20-1},(_,i)=>ctx.suspend((i+1)/20))
 const rendering=ctx.startRendering()
 let through
 for(let i=1;i<=steps.length;i++){
   await steps[i-1]
   g.time+=.05
   if(i===10)g.character.gait.phase=.51
   if(i===14){
     g.surfaces.addCore(wall,2,57)
     through=streetTransmission(g,car)
   }
   if(i===20){g.room={kind:1};g.indoorStage={angle:.2,speed:-4}}
   if(i===33)g.floorCode='B1'
   if(i===40)Object.assign(g,{walking:false,room:null,speed:25,v:25,surface:'Grass',loose:true,roughness:.49,rpm:.6})
   if(i===50)Object.assign(g,{x:1716,z:-4092,surface:'Wet',loose:false,roughness:.036,wetness:.9})
   if(i===60)audio.sfx('horn')
   if(i===66)audio.sfx('crash')
   audio.update(i>=75?null:g,i>=75)
   await ctx.resume()
 }
 const buffer=await rendering
 audio.dispose();wall.dispose()
 const channels=[]
 for(let c=0;c<2;c++){
   const samples=buffer.getChannelData(c)
   let peak=0
   const rms=(a,b)=>{
     let sum=0
     for(let i=a*rate;i<b*rate;i++){
       const v=samples[i]
       if(!Number.isFinite(v))throw Error('Non-finite sample at '+i)
       peak=Math.max(peak,Math.abs(v))
       sum+=v*v
     }
     return Math.sqrt(sum/((b-a)*rate))
   }
   channels.push({walk:rms(0,1),indoors:rms(1,2),drive:rms(2,3),impact:rms(3,4),tail:rms(4,4.5),idle:rms(4.5,5),peak})
 }
 return {open,through,channels}
}
const browser=await chromium.launch({channel:'chrome'}).catch(()=>chromium.launch())
try{
 const page=await browser.newPage({offline:true})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
 await page.addScriptTag({content:outputFiles[0].text})
 const report=await page.evaluate(render)
 console.log(JSON.stringify(report,null,2))
 assert.deepEqual(errors,[])
 assert.equal(report.open,1)
 assert.ok(report.through>0&&report.through<.3,'Traffic behind a wall should be attenuated')
 for(const ch of report.channels){
   for(const key of ['walk','indoors','drive','impact'])assert.ok(ch[key]>.001,key+' mix unexpectedly quiet')
   assert.ok(ch.peak<1,'Effects peaked at or above full scale')
   assert.ok(ch.idle<.00001,'Effects did not decay to silence')
 }
 console.log('Offline stereo effects check passed.')
}finally{await browser.close()}

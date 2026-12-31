// Compare the same camera poses and climate settings across builds without
// touching local saves or contacting a live server.
import assert from 'node:assert/strict'
import {mkdirSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {build} from 'esbuild'
import {chromium} from 'playwright'
const out=process.argv[2]||'reports/look',profile=process.argv[3]||'showcase'
mkdirSync(out,{recursive:true})
const {outputFiles}=await build({stdin:{contents:`
 import {selectRoute,initRace} from './track.js'
 import {makeDirectory,addresses,wingName} from './addresses.js'
 import {createRoam} from './roam.js'
 import {renderer3D} from './render.js'
 import {instrument} from './telemetry.js'
 import {Quality} from './quality.js'
 import {clearPose} from './character-state.js'
 const profile='${profile}',canvas=document.querySelector('canvas'),gl=canvas.getContext('webgl2')
 const gpu=instrument(gl),engine=renderer3D(canvas,gl),q=new Quality(gl,profile,false)
 const handles=()=>({bytes:gpu.bytes,buffers:gpu.buffers,textures:gpu.textures,depths:gpu.depths})
 window.baseline=handles()
 q.configure({quality:profile,pacing:'quality',grade:true,bloom:true,volumetric:true})
 q.stage(1);q.headroom=true;q.details()
 engine.resize(1280,720,q)
 const r=createRoam(engine.renderer,q,'pro',{stable:true},'Cruise')
 const g=r.g,p=g.character,dt=1/60
 function draw(t){
   r.draw(t,0,q)
   if(gl.getError()||gl.isContextLost()||!q.calls||!q.tris)throw Error('Bad frame')
 }
 window.visit=async ([name,x,z,a,weather,walk,yaw,pitch,view,offX,offZ])=>{
   clearPose(g)
   const day=+(weather==='Day'),rain=+(weather==='Storm'),sunset=+(weather==='Sunset')
   g.park.x=x;g.park.z=z;g.park.a=a
   const y=g.surfaces.probe(x,z,.2).floor
   Object.assign(g,{x:x+(offX||0),z:z+(offZ||0),a,vehicleY:y,day,rain,sunset,clock:weather,density:0,walking:!!walk,exit:+!!walk,v:0,speed:0,stable:true,time:4})
   Object.assign(p,{floorY:g.surfaces.probe(g.x,g.z,y).floor,yaw,pitch,pov:view||0,mode:walk?'Idle':'Drive'})
   g.resetStreet()
   if(name==='rider'){
      Object.assign(g.traffic[5],{x:7.15,z:76,v:14,alive:true,a:Math.PI})
   }
   if(name.startsWith('studio')){
     g.garage=true;g.previewDriver=true;g.portraitShot=true;g.previewWidth=0;g.portrait=false
     g.driver=+(name==='studio2');g.drivers[g.driver].hat=false;g.previewAngle=.12
   }
   if(name.startsWith('shop-')){
     makeDirectory()
     g.nearPlace=addresses.find(a=>a&&a.kind<5&&wingName(a)===name.slice(5))
     if(!g.nearPlace)throw Error('No shop')
     g.atlas.use()
     if(!g.room)throw Error('Door did not open')
     const idle=new Set()
     for(let i=0;i<90;i++)g.atlas.step(dt,idle)
   }
   for(let i=0;i<5;i++){draw(4+i/60);await new Promise(requestAnimationFrame)}
   draw(4.1)
   if(g.room)g.atlas.leave()
   g.garage=g.previewDriver=g.portraitShot=false
   return {name,draws:q.calls,tris:q.tris,bytes:gpu.bytes,level:q.level,scale:q.scale,jpeg:canvas.toDataURL('image/jpeg',.94).split(',')[1]}
 }
 window.raceView=(route,menu)=>{
   const city=route==='city'
   selectRoute(city,route)
   const car=initRace(false,1,'pro',city)
   car.time=3;car.v=menu?0:31;car.s=0
   for(let i=0;i<4;i++)engine.render(car,5+i/60,0,menu,q)
   if(gl.getError()||gl.isContextLost()||!q.calls)throw Error('Bad race frame')
   return canvas.toDataURL('image/jpeg',.94).split(',')[1]
 }
 window.bench=async ()=>{
   const data=[]
   const stamp=()=>new Promise(resolve=>requestAnimationFrame(resolve))
   let last=await stamp()
   for(let i=0;i<150;i++){
     g.z=87-i*.22;g.time+=dt
     r.draw(5+i*dt,0,q)
     const end=await stamp()
     if(i>=30)data.push(end-last)
     last=end
   }
   if(gl.getError()||gl.isContextLost())throw Error('Render error during drive')
   data.sort((a,b)=>a-b)
   return {mean:data.reduce((a,b)=>a+b,0)/data.length,p50:data[60],p95:data[113],p99:data[118],gpu:handles()}
 }
 window.stopTest=()=>{ r.dispose();engine.unload();return handles() }
`,resolveDir:process.cwd()},bundle:true,write:false})
const details=process.argv.includes('--street')
const shots=details?[
 ['storm',3.6,87,0,'Storm'],['street',3.6,87,0,'Storm',1,.81,.14,1,-2,2.1],
 ['cafe',3.6,87,0,'Storm',1,.95,.01,3,2.75,-7.2],
 ['rider',3.6,87,0,'Sunset',1,1.17,.255,3,0,-9.5],
 ['boutique',137,66,0,'Day',1,1.57,.03,3],
 ['studio',3.6,87,0,'Night'],['studio2',3.6,87,0,'Night'],
 ...['Roastery','Race lab','Produce hall','Fitting room','Sunset bar'].map(n=>['shop-'+n,3.6,87,0,'Day',1,0,0,3])
]:[
 ['storm',3.6,87,0,'Storm'],['noon',3.6,87,0,'Day'],['dusk',3.6,87,0,'Sunset'],
 ['street',3.6,87,0,'Storm',1,.81,.14,1,-2,2.1],
 ['front',3.6,87,0,'Day',1,3.55,.18,0,1.95,0],
 ['car',3.6,87,0,'Storm',1,2.4,.17,3,-3.6,-4.7],
 ['hotel',3.6,87,0,'Day',1,1.25,-.16,3,-2,0],
 ['bridge',1318,-4089,Math.PI/2,'Storm'],['ridge',-1386,-1324,0,'Sunset'],
 ['deco',2640,0,-.46,'Day'], ['dry',3.6,87,0,'Night'],
 ['rain',3.6,87,0,'Storm']
]
const b=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
try{
 const page=await b.newPage({viewport:{width:1280,height:720}})
 const failures=[]
 page.on('pageerror',e=>{console.log(e.message);failures.push(e.message)})
 page.on('console',m=>{if(m.type()==='error'){console.log(m.text());failures.push(m.text())}})
 await page.setContent('<canvas></canvas><div id="veil" hidden></div>')
 await page.addScriptTag({content:outputFiles[0].text})
 const baseline=await page.evaluate(()=>window.baseline)
 for(const loc of shots){
   const {jpeg,...data}=await page.evaluate(loc=>window.visit(loc),loc)
   assert.deepEqual(failures,[])
   writeFileSync(join(out,loc[0]+'.jpg'),Buffer.from(jpeg,'base64'))
   console.log(JSON.stringify(data))
   assert.ok(data.draws<=({eco:155,balanced:248,mp:196,showcase:620})[profile])
 }
 if(!details&&process.argv[4]!=='--skip-bench')console.log('timings',JSON.stringify(await page.evaluate(()=>window.bench())))
 if(!details)for(const [name,route,menu] of [['start','vesper',true],['circuit','vesper',false],['race','city',false]]){
    const jpeg=await page.evaluate(([route,menu])=>window.raceView(route,menu),[route,menu])
    writeFileSync(join(out,name+'.jpg'),Buffer.from(jpeg,'base64'))
 }
 assert.deepEqual(await page.evaluate(()=>window.stopTest()),baseline)
 assert.deepEqual(failures,[])
}finally{await b.close()}

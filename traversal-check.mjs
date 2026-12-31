// Standalone renderer and movement regression test. Uses actual Three.js scenes,
// deterministic spawn coordinates and the normal walking simulation. Chrome
// headless timings are not representative of physical device framerates.
import assert from 'node:assert/strict'
import {mkdirSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {build} from 'esbuild'
import {chromium} from 'playwright'

const output=process.argv[2]||'reports/explore'
mkdirSync(output,{recursive:true})
const {outputFiles}=await build({
 stdin:{contents:`
   import {createRoam} from './roam.js'
   import {renderer3D} from './render.js'
   import {instrument} from './telemetry.js'
   import {Quality} from './quality.js'
   import {clearPose} from './character-state.js'
   const canvas=document.querySelector('canvas'),gl=canvas.getContext('webgl2')
   if(!gl)throw Error('WebGL2 required')
   const gpu=instrument(gl),engine=renderer3D(canvas,gl),q=new Quality(gl,'showcase',false)
   const handles=()=>({bytes:gpu.bytes,buffers:gpu.buffers,textures:gpu.textures,depths:gpu.depths})
   window.baseline=handles()
   q.configure({quality:'showcase',pacing:'quality',grade:true,bloom:true})
   q.stage(1);q.headroom=true;q.details()
   engine.resize(960,540,q)
   const r=createRoam(engine.renderer,q,'pro',{stable:true},'Cruise')
   const g=r.g,p=g.character,walk=new Set(['KeyW']),dt=1/60
   let time=2
   function render(){
     r.draw(time+=dt,0,q)
     const code=gl.getError()
     if(code||gl.isContextLost())throw Error('WebGL error '+code)
     if(!q.calls||!q.tris)throw Error('Empty pass')
   }
   window.visit=({name,x,z,yaw,pitch,frames},capture)=>{
     clearPose(g)
     Object.assign(g,{x,z,a:yaw,day:1,rain:0,sunset:0,clock:'Day',density:0,walking:true,exit:1,v:0,speed:0,stable:true})
     g.park.x=3.6;g.park.z=87;g.park.a=0
     const floor=g.surfaces.probe(x,z,500).floor
     Object.assign(p,{floorY:floor,yaw,pitch,mode:'Idle'})
     g.resetStreet()
     let strokes=0
     for(let i=0;i<frames;i++){
       const previous=p.floorY
       r.step(dt,walk,()=>{})
       if(p.mode==='Swim')strokes++
       if(name==='crossing'){
         if(Math.abs(previous-p.floorY)>.18)throw Error('Unexpected height discontinuity')
         if(g.x>=6790)break
       }
     }
     if(name==='crossing'&&(strokes<60||g.x<6790||p.mode==='Swim'||p.floorY<6))
       throw Error('Incomplete road to island crossing at '+g.x+', strokes '+strokes)
     render()
     const moved=Math.hypot(g.x-x,g.z-z)
     if(!Number.isFinite(p.floorY+moved+p.arm))throw Error(name+' invalid pose or camera')
     if(!g.walking)throw Error(name+' not on foot')
     const result={name,mode:p.mode,strokes,x:g.x,z:g.z,moved,floor:p.floorY,arm:p.arm,draws:q.calls,tris:q.tris,bytes:gpu.bytes}
     if(capture)result.jpeg=canvas.toDataURL('image/jpeg',.94).split(',')[1]
     return result
   }
   window.handles=handles
   window.stopTest=()=>{
     r.dispose();engine.unload()
     return {gpu:handles(),memory:engine.renderer.info.memory,peak:gpu.peak}
   }
 `,resolveDir:process.cwd()},bundle:true,write:false
})
const locations=[
 ['core',3.6,58,.09,.16,16],
 ['park',447,64,1.5,.23,16],
 ['bridge',1326,1800,.09,.18,16],
 ['hills',-1386,-1518,2.7,.42,8],
 ['ridge',-1386,-1386,.42,.29,16],
 ['downtown',59,454,-1.57,.51,12],
 ['east-shore',6598,-132,Math.PI/2,.21,280],
 ['ocean',6709,0,.24,.18,18],
 ['crossing',6598,180,Math.PI/2,.3,9000],
 ['island',8806,-90,1.4,.34,18],
 ['west-shore',-6598,32,-Math.PI/2,.19,280],
 ['west-island',-7096,-20,-1.4,.28,18]
].map(([name,x,z,yaw,pitch,frames])=>({name,x,z,yaw,pitch,frames}))
const b=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
try{
 const page=await b.newPage({viewport:{width:960,height:540}})
 const failures=[]
 page.on('pageerror',e=>failures.push(e.message))
 page.on('console',m=>{if(m.type()==='error')failures.push(m.text())})
 await page.setContent('<canvas></canvas><div id="veil" hidden></div>')
 await page.addScriptTag({content:outputFiles[0].text})
 assert.deepEqual(failures,[])
 const baseline=await page.evaluate(()=>window.baseline)
 let warm
 const visited=[]
 for(let pass=0;pass<2;pass++){
   for(const loc of locations){
     const {jpeg,...data}=await page.evaluate(({loc,capture})=>window.visit(loc,capture),{loc,capture:!pass})
     if(jpeg){
       writeFileSync(join(output,loc.name+'.jpg'),Buffer.from(jpeg,'base64'))
       console.log(JSON.stringify(data))
       visited.push(data)
     }
     assert.deepEqual(failures,[])

   }
   const after=await page.evaluate(()=>window.handles())
   if(pass)assert.deepEqual(after,warm,'GPU allocations changed on repeat')
   warm=after
 }
 const end=await page.evaluate(()=>window.stopTest())
 console.log('Warm',warm,'peak',end.peak,'after unload',end.gpu)
 assert.deepEqual(end.gpu,baseline,'WebGL allocation leak')
 assert.equal(end.memory.geometries,0);assert.equal(end.memory.textures,0)
 assert.deepEqual(failures,[])
 for(const data of visited){
     assert.ok(data.moved>.01,data.name+' stationary')
     if(data.name==='downtown')assert.ok(data.floor>75,'Unexpected tower floor')
     if(data.name.includes('island'))assert.ok(data.floor>5,'Missing island relief')
     if(data.name.includes('shore'))assert.ok(Math.abs(data.x)>6611.5,'Stopped at the old boundary')
     if(data.name==='ocean')assert.ok(data.floor<0&&data.mode==='Swim','Expected a swim')
 }
}finally{await b.close()}

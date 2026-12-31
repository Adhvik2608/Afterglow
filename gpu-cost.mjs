// Compare fixed workloads with the browser held constant. Synchronous readback
// is intentional in this isolated microbenchmark and never runs in the game.
import {build} from 'esbuild'
import {chromium} from 'playwright'
const {outputFiles}=await build({stdin:{resolveDir:process.cwd(),contents:`
 import {renderer3D} from './render.js'
 import {selectRoute,initRace} from './track.js'
 import {instrument} from './telemetry.js'
 import {Quality} from './quality.js'
 const canvas=document.querySelector('canvas'),gl=canvas.getContext('webgl2')
 const gpu=instrument(gl),engine=renderer3D(canvas,gl),q=new Quality(gl,'eco',false)
 const out=new Uint8Array(4)
 window.bench=profile=>{
  selectRoute(false,'vesper')
  const g=initRace(false,1,'pro',false),ms=[]
  g.time=1;g.v=68;g.spark=.16
  q.configure({quality:profile,pacing:'quality',grade:true,bloom:true,volumetric:true});q.stage(1);q.headroom=true;q.details()
  engine.resize(640,360,q)
  let calls=0,tris=0
  for(let i=-8;i<36;i++){
   g.s=100+i*.7
   for(let j=0;j<8;j++){const c=g.grid[j];c.s=g.s+j*7;c.v=68;c.brake=1;c.boosting=true}
   const t=performance.now()
   engine.render(g,3+i/60,0,false,q)
   gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,out)
   if(i>=0){ms.push(performance.now()-t);calls+=q.calls;tris+=q.tris}
  }
  ms.sort((a,b)=>a-b)
  const result={profile,p50:ms[17],p95:ms[34],calls:Math.round(calls/36),triangles:Math.round(tris/36),bytes:gpu.bytes}
  engine.unload();return result
 }
`},bundle:true,write:false})
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
try{
 const p=await browser.newPage()
 p.on('console',m=>{if(m.type()==='error')console.error(m.text())})
 await p.setContent('<canvas></canvas>')
 await p.addScriptTag({content:outputFiles[0].text})
 for(const profile of ['eco','showcase'])console.log(await p.evaluate(profile=>window.bench(profile),profile))
}finally{await browser.close()}

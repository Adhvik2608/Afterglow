// Bundle a private, instrumented test page in a temporary directory. The
// published builds never contain these test callbacks.
import {chromium} from 'playwright'
import {build} from 'esbuild'
import {join,resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {tmpdir} from 'node:os'
import {mkdtempSync,mkdirSync,readFileSync,writeFileSync,rmSync} from 'node:fs'
import assert from 'node:assert/strict'
const dir=mkdtempSync(join(tmpdir(),'vesper-traffic-')),target=resolve(process.argv[2]||'reports/traffic/frames')
mkdirSync(target,{recursive:true})
const read=f=>readFileSync(f,'utf8')
const page=read('Afterglow.html')
const code=(await build({stdin:{resolveDir:process.cwd(),contents:read('main.js')+'\nwindow.player=()=>g'},bundle:true,write:false,target:['es2020'],minify:true})).outputFiles[0].text
const end=page.lastIndexOf('</script>')
const start=page.lastIndexOf('<script',end)
assert.ok(start>0&&end>start)
writeFileSync(join(dir,'test.html'),page.slice(0,page.indexOf('>',start)+1)+code.replace(/<\/script/ig,'<\\/script')+page.slice(end))
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
const errors=[]
async function prepare(mobile,flat=false){
 const p=await browser.newPage({viewport:mobile?{width:844,height:390}:{width:1400,height:800},hasTouch:mobile,isMobile:mobile})
 p.on('pageerror',e=>{console.error(e.message);errors.push(e.message)})
 p.on('console',m=>{if(m.type()==='error'){console.log(m.text().slice(0,400));errors.push(m.text().slice(0,180))}})
 await p.addInitScript(()=>localStorage.setItem('vesper.afterglow.racing.v2',JSON.stringify({settings:{quality:'showcase',mute:true,stable:true,adaptive:false}})))
 if(flat)await p.addInitScript(()=>{const get=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(k,...args){return k.startsWith("webgl")?null:get.call(this,k,...args)}})
 await p.goto(pathToFileURL(join(dir,'test.html')).href)
 await p.waitForFunction(()=>document.getElementById('profile').textContent.length)
 await p.click('#heist')
 if(!flat)await p.waitForSelector('#web:visible')
 await p.waitForSelector('#hubOpen:visible')
 return p
}
try{
 for(const flat of [false,true]){
   const p=await prepare(false,flat)
   const kind=flat?'canvas':'webgl'
   p.setDefaultTimeout(30000)
   await p.evaluate(()=>{
     const g=player()
     Object.assign(g,{density:100,clock:'Day',day:1,rain:0,mode:'Cruise',heat:false})
     g.resetStreet()
   })
   await p.waitForFunction(()=>player().trafficAI.jobs>2&&player().time>1.35)
   await p.screenshot({path:join(target,kind+'-flow.jpg'),quality:92})
   await p.evaluate(()=>{
     const g=player(),c=g.traffic[0]
     Object.assign(c,{x:g.x,z:g.z-6.1,a:0,v:4,dir:0,nx:0,nz:0,turnIntent:0,pass:0,steering:0,slide:0,yawRate:0,corner:false})
     g.speed=g.v=24
     window.observed={startle:0,caution:0,witness:false}
     function scan(){
        observed.startle=Math.max(observed.startle,...g.crowd.map(p=>p.startle))
        observed.caution=Math.max(observed.caution,...g.traffic.slice(1).map(c=>c.caution))
        if(c.hazards>0&&g.incident?.kind==='traffic')observed.witness=true
        requestAnimationFrame(scan)
     }
     scan()
   })
   await p.waitForFunction(()=>observed.witness&&observed.startle>.035)
   await p.screenshot({path:join(target,kind+'-collision.jpg'),quality:92})
   await p.waitForFunction(()=>player().time-player().incident.time>2.6)
   const result=await p.evaluate(()=>{
     const g=player()
     return {...observed,mode:g.trafficAI.mode,jobs:g.trafficAI.jobs,walkers:g.walkers,drivers:g.count,
       shock:g.traffic[0].stunned,hazards:g.traffic[0].hazards,
       delta:g.incident.deltaV,peakNow:Math.max(...g.crowd.map(p=>p.startle))}
   })
   assert.equal(result.mode,'Worker')
   assert.ok(result.delta>2.35&&result.peakNow<.02)
   console.log(kind,JSON.stringify(result))
   await p.close()
 }
 assert.deepEqual(errors,[])
 console.log('Both renderers passed street worker, player impact, emergency lights, witness response and recovery.')
}finally{
 await browser.close()
 rmSync(dir,{recursive:true,force:true})
}

// Bundle a private, instrumented test page in a temporary directory. The
// published builds never contain these test callbacks.
import {chromium} from 'playwright'
import {build} from 'esbuild'
import {join,resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {tmpdir} from 'node:os'
import {mkdtempSync,mkdirSync,readFileSync,writeFileSync,rmSync} from 'node:fs'
import assert from 'node:assert/strict'
const dir=mkdtempSync(join(tmpdir(),'aurora-preview-')),target=resolve(process.argv[2]||'reports/districts')
mkdirSync(target,{recursive:true})
const read=f=>readFileSync(f,'utf8')
const page=read('Afterglow.html')
const code=(await build({stdin:{resolveDir:process.cwd(),contents:read('main.js')+'\nwindow.climate=(w,h)=>setClimate(g,w,h);window.details=()=>({calls:q.calls,tri:q.tris,cells:q.cells,instances:q.instances,p95:q.p95});window.player=()=>g;window.toStop=i=>{const p=riverStops[i];return relocate(g,p.x,p.z,p.a,false,true)};window.moveHere=(x,z,a)=>relocate(g,x,z,a,false,true);'},bundle:true,write:false,target:['es2020'],minify:true})).outputFiles[0].text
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
 await p.addInitScript(()=>localStorage.setItem('vesper.afterglow.racing.v2',JSON.stringify({settings:{quality:'showcase',mute:true,stable:false,adaptive:false}})))
 if(flat)await p.addInitScript(()=>{const get=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(k,...args){return k.startsWith("webgl")?null:get.call(this,k,...args)}})
 await p.goto(pathToFileURL(join(dir,'test.html')).href)
 await p.waitForFunction(()=>document.getElementById('profile').textContent.length)
 await p.click('#aurora')
 if(!flat)await p.waitForSelector('#web:visible')
 await p.waitForSelector('#hubOpen:visible')
 return p
}
async function shot(p,name){
 await p.waitForTimeout(430)
 await p.screenshot({path:join(target,name+'.jpg'),quality:93})
}
import {districts,districtX,districtZ} from './districts.js'
import {cutways} from './cutways.js'
try{
 const p=await prepare(false)
 const visit=async(name,x,z,a,h,sky='Clear')=>{
   const start=await p.evaluate(([x,z,a,sky,h])=>{
     if(!moveHere(x,z,a))throw Error('Relocation failed')
     climate(sky,h)
     return player().time
   },[x,z,a,sky,h])
   await p.waitForFunction(t=>player().time>t+.24,start)
   await shot(p,name)
   const status=await p.evaluate(()=>{
     const g=player(),hit=g.surfaces.probe(g.x,g.z,g.vehicleY)
     return {x:g.x,z:g.z,y:g.vehicleY,ground:hit.floor,flat:g.flat,...details()}
   })
   console.log(name,JSON.stringify(status))
   assert.ok(!status.flat&&status.calls>0&&Number.isFinite(status.ground))
   assert.ok(Math.abs(status.y-status.ground)<.7,'contact at '+name)
 }
 for(let i=0;i<25;i++){
   const name=districts[i]
   const x=districtX(i)+3.6,z=districtZ(i)+76
   await visit(name,x,z,0,[7,17.6,14,19.2,16.4,22][i%6],i%7===6?'Light Drizzle':'Clear')
 }
 const cut=cutways().find(r=>r.i===3&&r.j===0)??cutways()[0]
 const first=cut.points[2]
 await visit('Promenade',first.x,first.z,first.a,17.6)
 await visit('Ramp',1379,-4352.4,Math.PI/2,8.1)
 await visit('Eastwind',1720,-4092,Math.PI/2,18.2)
 await visit('Broadway',3.6,87,0,21,'Heavy Rain')
 await p.keyboard.press('8')
 await p.waitForSelector('#handset[open]')
 await shot(p,'Navigation')
 await p.keyboard.press('0')
 await p.keyboard.press('t')
 await p.waitForSelector('#journey[open]')
 await shot(p,'Atlas')
 assert.deepEqual(errors,[])
 console.log('All district visits complete')
}finally{await browser.close();rmSync(dir,{recursive:true,force:true})}

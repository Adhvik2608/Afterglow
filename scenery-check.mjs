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
import {riverPlanting} from './river-planting.js'
import {riverStops} from './river-plan.js'
const stop=riverStops[0],b=riverPlanting(stop.x,stop.z,264)[0]
try{
 for(const flat of [false,true]){
  const page=await prepare(false,flat)
  for(const name of ['hedge','trunk','cone']){
   await page.evaluate(({name,b})=>{
    const g=player(),n=name==='hedge'?3:0,cone=g.surfaces.cones.items[0]
    const a=b.a+Math.PI/2,x=b.x+Math.sin(b.a)*n,z=b.z-Math.cos(b.a)*n
    climate('Clear',16);g.place=g.density=g.damage=g.mods.damage=0
    if(!(name==='cone'?moveHere(cone.x,cone.z+7,0):moveHere(x-Math.sin(a)*7,z+Math.cos(a)*7,a)))throw Error('relocation failed')
    g.speed=g.v=15;window.since=g.time
   },{b,name})
   await page.waitForFunction(()=>player().time-since>.47)
   const result=await page.evaluate(()=>{
    const g=player(),cone=g.surfaces.cones.items[0]
    return {speed:g.speed,damage:g.damage,leaves:g.foliage?.strength,hit:g.hit,material:g.impact?.material,cone:cone.moving,turn:cone.turn}
   })
   console.log(flat?'Canvas':'WebGL',name,JSON.stringify(result))
   await page.screenshot({path:join(target,(flat?'flat-':'')+name+'.jpg'),quality:91})
   if(name==='hedge')assert.ok(result.leaves>0&&result.damage===0&&result.speed<14.9&&result.speed>6)
   if(name==='trunk')assert.ok(result.material==='wood'&&result.damage>0&&result.speed<2)
   if(name==='cone')assert.ok(result.cone&&result.turn>0&&result.speed>9&&result.damage===0)
  }
  await page.close()
 }
 assert.deepEqual(errors,[])
}finally{await browser.close();rmSync(dir,{recursive:true,force:true})}

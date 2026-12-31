// Measure instanced draws in the city across the seven river stops.
// The private page lives only during this test. No budget override.
import {chromium} from 'playwright'
import {build} from 'esbuild'
import {readFileSync,writeFileSync,mkdtempSync,rmSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import assert from 'node:assert/strict'
const page=readFileSync('Afterglow.html','utf8')
const main=readFileSync('main.js','utf8')+`
window.inspectBridge=async (tier,i)=>{
 q.set(tier)
 setClimate(g,'Tropical Storm',23.5)
 g.wetness=g.rain=1;g.day=0
 const p=riverStops[i]
 if(!relocate(g,p.x,p.z,p.a,false,true))throw Error('Unreachable scenic stop')
 const cap=q.limits.instances
 await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))
 let peak=0,draws=0
 for(let j=0;j<9;j++){
   g.lookYaw=j*2*Math.PI/9
   q.shed=0;q.stress=0;q.details();paint(performance.now(),false)
   peak=Math.max(cap-gpu.remaining,peak)
   draws=Math.max(q.limits.draws-gpu.left,draws)
 }
 return {tier,stop:p.name,peak,cap,draws,active:!!three&&!web.hidden}
}
`
const code=(await build({stdin:{resolveDir:process.cwd(),contents:main},bundle:true,write:false,minify:true})).outputFiles[0].text
const end=page.lastIndexOf('</script>'),start=page.lastIndexOf('<script',end)
const root=mkdtempSync(join(tmpdir(),'bridge-views-')),url=join(root,'views.html')
writeFileSync(url,page.slice(0,page.indexOf('>',start)+1)+code.replace(/<\/script/ig,'<\\/script')+page.slice(end))
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
 const p=await browser.newPage({viewport:{width:1280,height:760}})
 const errors=[]
 p.on('console',m=>{if(m.text().includes('Switching to pixel mode'))errors.push(m.text())})
 p.on('pageerror',e=>errors.push(e.message))
 await p.goto(pathToFileURL(url).href+'?drive=aurora')
 await p.waitForSelector('#hubOpen:visible')
 for(const tier of ['balanced','eco','showcase','mp'])for(let i=0;i<7;i++){
   const row=await p.evaluate(a=>window.inspectBridge(...a),[tier,i])
   console.log(JSON.stringify(row))
   assert.ok(row.active&&row.peak>0&&row.peak<=row.cap)
 }
 assert.deepEqual(errors,[])
 console.log('PASS all 252 storm views within rendering limits')
}finally{await browser.close();rmSync(root,{recursive:true,force:true})}

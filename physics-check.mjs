// Bundle a private, instrumented test page in a temporary directory. The
// published builds never contain these test callbacks.
import {chromium} from 'playwright'
import {build} from 'esbuild'
import {join,resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {tmpdir} from 'node:os'
import {mkdtempSync,mkdirSync,readFileSync,writeFileSync,rmSync} from 'node:fs'
import assert from 'node:assert/strict'
const dir=mkdtempSync(join(tmpdir(),'vesper-tires-')),target=resolve(process.argv[2]||'reports/physics/frames')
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
  p.setDefaultTimeout(18000)
  const mode=flat?'canvas':'webgl'
  await p.evaluate(()=>{
    const g=player()
    Object.assign(g,{telemetry:true,density:0,clock:'Day',rain:0,tune:'Drift',mode:'Drift'})
    g.resetStreet()
  })
  const snap=async name=>{
    const state=await p.evaluate(()=>{
      const g=player()
      return {v:g.speed,side:g.slide,yaw:g.yawRate,slip:g.slipAngle,acceleration:g.ax,
         travel:[...g.wheelTravel],loads:[...g.wheelLoads],pressure:g.handPressure,disc:g.disc}
    })
    console.log(mode,name,JSON.stringify(state))
    assert.ok([...state.loads,...state.travel,state.v,state.yaw,state.slip].every(Number.isFinite))
    await p.screenshot({path:join(target,mode+'-'+name+'.jpg'),quality:91})
    return state
  }
  await p.keyboard.down('w')
  await p.waitForFunction(()=>player().speed>17)
  const launch=await snap('launch')
  assert.ok(launch.loads[2]>launch.loads[0])
  await p.keyboard.down('d')
  await p.waitForFunction(()=>player().yawRate>.26)
  await p.keyboard.down('Space')
  await p.waitForFunction(()=>player().handPressure>.76&&Math.abs(player().slipAngle)>.095)
  await p.keyboard.up('Space')
  await p.keyboard.up('d')
  await p.keyboard.down('a')
  const slide=await snap('slide')
  assert.ok(Math.abs(slide.side)>1)
  await p.keyboard.up('w')
  await p.keyboard.up('a')
  await p.keyboard.down('s')
  await p.waitForFunction(()=>player().disc>30)
  await snap('brake')
  await p.waitForFunction(()=>Math.abs(player().speed)<1)
  await p.keyboard.up('s')
  await p.close()
 }
 assert.deepEqual(errors,[])
 console.log('Driving input, loads, handbrake breakaway and braking passed in WebGL and Canvas.')
}finally{
 await browser.close()
 rmSync(dir,{recursive:true,force:true})
}

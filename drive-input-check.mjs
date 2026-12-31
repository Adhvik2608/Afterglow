// Bundle a private, instrumented test page in a temporary directory. The
// published builds never contain these test callbacks.
import {chromium} from 'playwright'
import {build} from 'esbuild'
import {join,resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {tmpdir} from 'node:os'
import {mkdtempSync,mkdirSync,readFileSync,writeFileSync,rmSync} from 'node:fs'
import assert from 'node:assert/strict'
const dir=mkdtempSync(join(tmpdir(),'aurora-preview-')),target=resolve(process.argv[2]||'reports/traffic/frames')
mkdirSync(target,{recursive:true})
const read=f=>readFileSync(f,'utf8')
const page=read('Afterglow.html')
const code=(await build({stdin:{resolveDir:process.cwd(),contents:read('main.js')+'\nwindow.player=()=>g;window.pref=()=>settings;window.toStop=i=>{const p=riverStops[i];return relocate(g,p.x,p.z,p.a,false,true)};window.moveHere=(x,z,a)=>relocate(g,x,z,a,false,true);'},bundle:true,write:false,target:['es2020'],minify:true})).outputFiles[0].text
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
 await p.addInitScript(()=>{
   const pad=window.pad={connected:true,axes:[0,0,0,0],buttons:Array.from({length:16},()=>({value:0,pressed:false}))}
   Object.defineProperty(navigator,'getGamepads',{value:()=>[pad]})
 })
 await p.goto(pathToFileURL(join(dir,'test.html')).href)
 await p.waitForFunction(()=>document.getElementById('profile').textContent.length)
 await p.click('#aurora')
 if(!flat)await p.waitForSelector('#web:visible')
 await p.waitForSelector('#hubOpen:visible')
 return p
}
try{
 const p=await prepare(false)
 const hold=async(fn,t=.27)=>{
   const start=await p.evaluate(fn)
   await p.waitForFunction(x=>player().time>x,start+t)
 }
 const padButton=async index=>{
   for(const pressed of [true,false]){
     const t=await p.evaluate(([i,b])=>{Object.assign(pad.buttons[i],{pressed:b,value:+b});return player().time},[index,pressed])
     await p.waitForFunction(x=>player().time>x,t+.1)
   }
 }
 await p.waitForFunction(()=>player().time>.28)
 assert.deepEqual(await p.evaluate(()=>[pref().arrowStrafe,pref().hoverLook]),[false,true])
 await hold(()=>{pad.axes[2]=.8;return player().time})
 assert.ok(await p.evaluate(()=>player().lookYaw>.15&&player().inputDevice==='pad'))
 await p.evaluate(()=>pad.axes.fill(0))
 const heading=await p.evaluate(()=>player().lookYaw)
 await p.keyboard.down('w')
 await p.waitForFunction(()=>player().speed>3)
 await p.waitForTimeout(1550)
 assert.ok(Math.abs(await p.evaluate(()=>player().lookYaw)-heading)<.001,'View should stay at the chosen angle')
 await p.keyboard.up('w')
 await p.keyboard.press('Home')
 await p.waitForFunction(()=>Math.abs(player().lookYaw)<.001)
 await p.keyboard.down('s')
 await p.waitForFunction(()=>Math.abs(player().speed)<.8)
 await p.keyboard.up('s')
 await p.keyboard.down('ArrowLeft')
 await p.waitForFunction(()=>player().turn<-.5)
 await p.keyboard.up('ArrowLeft');await p.keyboard.down('ArrowRight')
 await p.waitForFunction(()=>player().turn>.5)
 await p.keyboard.up('ArrowRight')
 assert.equal(await p.evaluate(()=>player().inputDevice),'keys')
 await padButton(11)
 await p.waitForFunction(()=>player().walking&&player().exit>.98)
 const start=await p.evaluate(()=>[player().x,player().z])
 await hold(()=>{pad.axes[1]=-.85;return player().time},.75)
 const dist=await p.evaluate(([x,z])=>Math.hypot(player().x-x,player().z-z),start)
 assert.ok(dist>1.2)
 await hold(()=>{pad.axes[1]=.85;return player().time},.8)
 await p.evaluate(()=>pad.axes.fill(0))
 await padButton(1)
 await p.waitForFunction(()=>player().character.height>.08)
 await p.waitForFunction(()=>!player().character.height)
 await p.keyboard.press('0');await p.click('#handset [data-act=settings]')
 await p.click('#handset [data-act=arrows]');await p.click('#handset [data-act=hover]')
 assert.equal(await p.evaluate(()=>pref().hoverLook),false)
 await p.click('#handset [data-act=hover]')
 assert.deepEqual(await p.evaluate(()=>{const o=JSON.parse(localStorage.getItem('vesper.afterglow.racing.v2')).settings;return [o.arrowStrafe,o.hoverLook]}),[true,true])
 await p.keyboard.press('0')
 const yaw=await p.evaluate(()=>player().character.yaw)
 await p.keyboard.down('ArrowRight')
 await p.waitForFunction(()=>player().v>1)
 await p.keyboard.up('ArrowRight')
 assert.equal(await p.evaluate(()=>player().character.yaw),yaw)
 assert.deepEqual(errors,[])
 console.log('PASS driving arrows, keyboard/pad switching, right stick, R3, two-axis walking, jump, saved camera settings, sideways arrows. Walked',dist)
}finally{await browser.close();rmSync(dir,{recursive:true,force:true})}

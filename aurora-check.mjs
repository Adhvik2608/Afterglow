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
const code=(await build({stdin:{resolveDir:process.cwd(),contents:read('main.js')+'\nwindow.player=()=>g;window.toStop=i=>{const p=riverStops[i];return relocate(g,p.x,p.z,p.a,false,true)};window.moveHere=(x,z,a)=>relocate(g,x,z,a,false,true);'},bundle:true,write:false,target:['es2020'],minify:true})).outputFiles[0].text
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
try{
 const p=await prepare(false)
 await p.waitForFunction(()=>player().x>7000&&player().time>.5,null,{timeout:16000})
 console.log(await p.evaluate(()=>{const g=player();return {mode:g.mode,x:g.x,z:g.z,h:g.vehicleY,clock:g.clock,cars:g.count,peds:g.walkers,flat:g.flat}}))
 await shot(p,'prism')
 await p.mouse.move(590,280);await p.mouse.move(820,286,{steps:5})
 assert.equal(await p.evaluate(()=>player().lookYaw||0),0)
 await p.mouse.down();await p.mouse.move(960,309,{steps:4});await p.mouse.up()
 assert.ok(await p.evaluate(()=>player().lookYaw>.35&&!document.pointerLockElement),'driver drag')
 await p.keyboard.press('Home')
 assert.equal(await p.evaluate(()=>player().lookYaw),0)
 await p.keyboard.down('w');await p.waitForFunction(()=>player().v>5);await p.keyboard.up('w')
 await p.waitForFunction(()=>player().x>7960)
 await p.keyboard.press('9')
 await p.keyboard.press('f');await p.waitForFunction(()=>player().walking&&player().exit>.97)
 const first=await p.evaluate(()=>player().character.yaw)
 await p.mouse.move(450,340,{steps:7})
 assert.equal(await p.evaluate(()=>player().character.yaw),first)
 await p.keyboard.press('0');await p.click('#handset [data-act=settings]');await p.click('#handset [data-act=hover]');await p.keyboard.press('0')
 await p.mouse.move(980,340,{steps:10})
 const turn=await p.evaluate(()=>player().character.yaw)
 console.log('hover yaw',first,turn)
 assert.ok(Math.abs(first-turn)>.75)
 await shot(p,'walking')
 await p.keyboard.press('Home')
 await p.keyboard.down('w');await p.waitForTimeout(530);await p.keyboard.up('w')
 await p.keyboard.press('t');await p.waitForSelector('#journey[open]');await shot(p,'map')
 const angle=await p.evaluate(()=>player().character.yaw)
 await p.mouse.move(950,460,{steps:6})
 assert.equal(angle,await p.evaluate(()=>player().character.yaw))
 await p.keyboard.press('Escape')
 for(const i of [0,1,2,3,4,5,6]){
   await p.evaluate(i=>{const g=player();g.clock=i===0?'Night':i===1?'Day':'Sunset';g.sunset=+(i>1);g.day=+(i===1);window.toStop(i)},i)
   await shot(p,'stop'+i)
 }
 await p.close()
 for(const [mobile,flat,name] of [[true,false,'mobile'],[false,true,'flat']]){
   const tab=await prepare(mobile,flat)
   await tab.waitForFunction(()=>player().x>7000&&player().time>.3)
   await shot(tab,name)
   assert.equal(await tab.evaluate(()=>player().flat),flat)
   await tab.close()
 }
 assert.deepEqual(errors,[])
 console.log('Passed hover, Home, driving, walking, overlay, all 7 stops, mobile and Canvas')
}finally{await browser.close();rmSync(dir,{recursive:true,force:true})}

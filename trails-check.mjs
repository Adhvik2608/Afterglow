import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'
import {mkdirSync} from 'node:fs'
const dest=process.argv[2]||'reports/terrain'
mkdirSync(dest,{recursive:true})
const b=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
const errors=[]
try {
 const p=await b.newPage({viewport:{width:1100,height:650}})
 p.on('pageerror',e=>{errors.push(e.message);console.log(e.message)})
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
 await p.addInitScript(()=>localStorage.setItem('vesper.afterglow.racing.v2',JSON.stringify({settings:{quality:'balanced',mute:true,stats:true}})))
 await p.goto(pathToFileURL(resolve('Afterglow.html')).href)
 await p.waitForFunction(()=>document.getElementById('profile').textContent.length)
 await p.click('#heist')
 await p.waitForSelector('#hubOpen:visible')
 await p.waitForSelector('#web:visible')
 const shot=async name=>{
  await p.waitForTimeout(900)
  await p.screenshot({path:dest+'/'+name+'.jpg', quality:89})
  const meter=await p.locator('#meterBox').textContent()
  console.log(name,meter.replaceAll('\n',' | '))
  assert.doesNotMatch(meter,/NaN|undefined|Infinity/)
  assert.deepEqual(errors,[])
 }
 await p.keyboard.press('o')
 await shot('ridge')
 await p.keyboard.press('f')
 await shot('walk')
 await p.mouse.move(425,316);await p.mouse.down();await p.mouse.move(670,345,{steps:8});await p.mouse.up()
 await shot('orbit')
 for(const view of ['shoulder','panorama','eyes','third']){
   await p.keyboard.press('c')
   await shot(view)
 }
 await p.keyboard.press('f')
 await p.waitForTimeout(500)
 await p.keyboard.press('Shift+KeyO')
 await shot('sand')
 await p.keyboard.down('w');await p.waitForTimeout(2450);await p.keyboard.up('w')
 await shot('ascent')
 await p.keyboard.press('t')
 await p.selectOption('[data-scenic]',{label:'Copper Ridge · Mistral Hills'})
 await shot('map')
 await p.click('#journey [data-travel]')
 await p.keyboard.press('t')
 await p.click('#journey [data-place="1"]')
 await p.click('#journey [data-travel]')
 await p.waitForSelector('#walkHint:visible')
 await shot('shop')
 await p.keyboard.press('y')
 await p.waitForSelector('#roomExit:visible')
 await shot('inside')
 await p.keyboard.press('Escape');await p.waitForSelector('#roomExit',{state:'hidden'})
 await shot('outside')
 for(const stop of ['Eastwind Expressway','Beacon Tunnel','North Quay ramp','Gantry Works','Triple launch']){
   await p.keyboard.press('t')
   const option=await p.locator('[data-scenic] option').filter({hasText:stop}).getAttribute('value')
   await p.selectOption('[data-scenic]',option)
   await p.click('#journey [data-travel]')
   await shot(stop)
 }
 assert.deepEqual(errors,[])
}finally{await b.close()}

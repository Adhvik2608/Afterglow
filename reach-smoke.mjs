// Smoke test the unmodified game from a file URL or the public site.
import {chromium} from 'playwright'
import {resolve,join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {mkdirSync} from 'node:fs'
import assert from 'node:assert/strict'
const target=resolve(process.argv[2]||'reports/aurora/smoke')
const url=process.argv[3]||pathToFileURL(resolve('Afterglow.html')).href
mkdirSync(target,{recursive:true})
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
const p=await browser.newPage({viewport:{width:1280,height:760}})
const errors=[]
p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
p.on('console',e=>{if(e.type()==='error'&&!e.text().includes('favicon'))console.log(e.text().slice(0,160))})
async function shot(name){await p.waitForTimeout(600);await p.screenshot({path:join(target,name+'.jpg'),quality:94})}
try{
 await p.goto(url+'?drive=aurora',{waitUntil:'domcontentloaded',timeout:45000})
 await p.waitForSelector('#hubOpen:visible')
 await p.waitForSelector('#web:visible')
 await p.waitForTimeout(2200)
 await shot('start')
 await p.mouse.move(780,450,{steps:4})
 await p.mouse.move(472,397,{steps:5})
 assert.equal(await p.evaluate(()=>!!document.pointerLockElement),false)
 await shot('side')
 await p.keyboard.press('Home')
 await p.keyboard.press('t')
 await p.waitForSelector('#journey[open]')
 await p.click('#journey [data-river]')
 await p.click('#journey [data-stop="2"]')
 await p.click('#journey [data-travel]')
 await p.waitForSelector('#journey',{state:'hidden'})
 await p.keyboard.press('/')
 await p.waitForSelector('#cdFilter')
 await p.selectOption('#cdFilter','25')
 await p.fill('#cdSearch','Roastery')
 const store=await p.locator('#cdRows b').first().innerText()
 assert.match(store,/roastery/i)
 console.log('Street guide',store)
 await p.click('[data-do=visit0]')
 await p.waitForSelector('#walkHint:visible')
 await shot('door')
 await p.keyboard.press('y');await p.waitForSelector('#roomExit:visible')
 console.log('Entered',await p.locator('#roomExit').innerText())
 await shot('indoors')
 await p.keyboard.press('t');await p.waitForSelector('#cityDesk[open]')
 console.log((await p.locator('#cityDesk').innerText()).slice(0,285))
 await shot('services')
 await p.keyboard.press('Escape');await p.waitForSelector('#cityDesk',{state:'hidden'})
 await p.keyboard.press('Escape');await p.waitForSelector('#roomExit',{state:'hidden'})
 await p.keyboard.press('9');await p.keyboard.press('t')
 await p.waitForSelector('#journey[open]')
 assert.ok(await p.locator('#journey [data-return]').isVisible())
 await p.click('#journey [data-return]')
 await p.waitForSelector('#journey',{state:'hidden'})
 await shot('back')
 await p.goto(url);await p.waitForSelector('#aurora:visible')
 for(const [width,height] of [[1280,760],[844,390],[390,844]]){
   await p.setViewportSize({width,height})
   await shot('home'+width)
   const rect=await p.locator('#aurora').boundingBox()
   assert.ok(rect.y>0&&rect.y+rect.height<=height)
 }
 assert.deepEqual(errors,[])
 console.log('Launch, hover, map travel, directory, café, counter, return and three title screen sizes passed')
}finally{await browser.close()}

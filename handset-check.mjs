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
p.on('console',e=>{if(e.text().includes('Switching to pixel mode'))errors.push(e.text().slice(0,140));if(e.type()==='error'&&!e.text().includes('favicon'))console.log(e.text().slice(0,160))})
async function shot(name){
 await p.waitForTimeout(600)
 await p.screenshot({path:join(target,name+'.jpg'),quality:94})
 if(name!=='failure')assert.ok(await p.isVisible('#web'),'Expected active WebGL at '+name)
}
try{
 p.setDefaultTimeout(12500)
 const btn=async id=>{console.log('→',id);await p.click('#handset [data-act="'+id+'"]')}
 const press=k=>p.keyboard.press(k)
 const open=async()=>{await press('0');await p.waitForSelector('#handset[open]')}
 await p.goto(url+'?drive=aurora',{waitUntil:'domcontentloaded',timeout:45000})
 await p.waitForSelector('#hubOpen:visible');await p.waitForSelector('#web:visible')
 await p.waitForTimeout(1900);await shot('river')
 await open();await shot('phone')
 await btn('settings');await btn('north');await btn('radar');await btn('radar');await btn('north');await btn('home')
 await btn('delivery');await p.selectOption('#model','1');await btn('send')
 await shot('car')
 await open();await btn('climate');await p.selectOption('#front','4');await p.selectOption('#rate','0')
 await p.locator('#hour').focus();await press('End')
 await shot('weather');await btn('apply');await p.waitForTimeout(2600);await shot('rain')
 await press('8');await btn('world');await shot('world')
 await btn('center');await press('d');await press('a');await shot('detailed');await btn('minus');await btn('layers');await press('d');await press('d');await btn('point');await btn('gps')
 // Allow arrival handling to run. A pin at the current location would clear itself.
 await p.waitForTimeout(450)
 await press('8');await btn('clear');await btn('close')
 await open();await btn('camera');await p.selectOption('#tone','2');await btn('shoot')
 await p.waitForSelector('#charPhoto:visible');await shot('lens');await press('Escape')
 await p.waitForSelector('#charPhoto',{state:'hidden'})
 await press('/');await p.waitForSelector('#cdFilter')
 await p.selectOption('#cdFilter','25');await p.fill('#cdSearch','Roastery');await p.click('[data-do=visit0]')
 await p.waitForSelector('#walkHint:visible');await press('y');await p.waitForSelector('#roomExit:visible')
 await shot('streetLevel')
 await press('8');await p.waitForSelector('#handset[open]');await shot('plan')
 await btn('floor-L2');await btn('route-wing')
 await open();await btn('floors');await btn('lift-L2')
 await p.waitForFunction(()=>document.getElementById('roomExit').textContent.includes('Sky lounge'))
 await shot('lounge')
 await press('8');await btn('floor-B1');await btn('lift-B1')
 await p.waitForFunction(()=>document.getElementById('roomExit').textContent.includes('Motor court'))
 await shot('garage')
 await open();await btn('floors');await btn('lift-G')
 await press('8');await btn('floor-R');await btn('lift-R')
 await p.waitForSelector('#roomExit',{state:'hidden'})
 await shot('roof')
 await p.setViewportSize({width:390,height:844});await p.click('#handKey');await shot('mobile')
 await btn('map');await shot('mobileMap');await btn('close')
 assert.deepEqual(errors,[])
 console.log('PASS phone, delivery, weather, map, GPS, photo mode, indoor navigation, three levels, rooftop and mobile')
}catch(error){
 console.log('Fail',error.message);await shot('failure');throw error
}finally{await browser.close()}

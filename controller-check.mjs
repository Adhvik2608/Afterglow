// Simulate a standard pad at the browser input boundary, using the released HTML.
import {chromium} from 'playwright'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
const p=await browser.newPage({viewport:{width:1220,height:760}})
const errors=[]
p.on('pageerror',e=>errors.push(e.message))
try{
 p.setDefaultTimeout(7500)
 await p.addInitScript(()=>{
   const pad={connected:true,axes:[0,0,0,0],buttons:Array.from({length:16},()=>({value:0,pressed:false}))}
   let samples=0
   Object.defineProperty(navigator,'getGamepads',{value:()=>{samples++;return [pad]}})
   window.tilt=x=>{pad.axes[2]=x}
   window.pressPad=async index=>{
     for(const down of [true,false]){
       pad.buttons[index]={value:down?1:0,pressed:down}
       const start=samples
       while(samples<start+2)await new Promise(requestAnimationFrame)
     }
   }
 })
 await p.goto((process.argv[2]||pathToFileURL(resolve('Afterglow.html')).href)+'?drive=aurora',{waitUntil:'domcontentloaded',timeout:35000})
 await p.waitForSelector('#hubOpen:visible')
 const press=k=>p.evaluate(k=>pressPad(k),k)
 const active=()=>p.evaluate(()=>document.activeElement.dataset.act||document.activeElement.id)
 await press(8)
 assert.equal(await active(),'map')
 await press(15);assert.equal(await active(),'climate')
 await press(0);assert.equal(await active(),'apply')
 await press(14);assert.equal(await active(),'rate')
 const rate=await p.inputValue('#rate')
 await press(12);assert.notEqual(await p.inputValue('#rate'),rate)
 await press(14);assert.equal(await active(),'hour')
 const before=await p.inputValue('#hour')
 await press(13);assert.notEqual(await p.inputValue('#hour'),before)
 await press(1);await press(0)
 await p.waitForSelector('#handset canvas')
 await press(4);await press(5)
 await p.evaluate(()=>tilt(1));await p.waitForTimeout(390);await p.evaluate(()=>tilt(0))
 await press(0);await p.waitForSelector('[data-act="gps"]')
 await press(1);assert.equal(await p.isVisible('#handset'),false)
 assert.deepEqual(errors,[])
 console.log('PASS simulated controller phone, D-pad, select, slider, back, zoom, pan and pin')
}finally{await browser.close()}

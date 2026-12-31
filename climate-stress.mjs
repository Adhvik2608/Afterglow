// node climate-stress.mjs [URL or HTML path] [rain frames, default 64]
// Exercise the shipped application without recompiling it or disabling budgets.
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'

const target=process.argv[2]||'Afterglow.html'
const url=/^(?:file|https?):/.test(target)?new URL(target):pathToFileURL(resolve(target))
url.searchParams.set('drive','aurora')
const frames=Number(process.argv[3]||64)
assert(Number.isInteger(frames)&&frames>0,'Rain frames must be a positive integer')
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
 const page=await browser.newPage({viewport:{width:1280,height:760}})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',m=>{
   const t=m.text()
   if(/Switching to pixel mode|ceiling reached|context lost|GL_INVALID|Shader Error/i.test(t)||
     m.type()==='error'&&!/favicon|Failed to load resource/.test(t))errors.push(t.slice(0,700))
 })
 // Count submitted instances on the game's canvas. A separate WebGL context
 // or RAF callbacks from the 2D fallback must never count as progress.
 await page.addInitScript(()=>{
   const result=window.bridgeTest={start:false,frames:0,peak:0,peakDraws:0,failed:''}
   const gl=WebGL2RenderingContext.prototype
   let draws=0,instances=0
   for(const method of ['drawArrays','drawElements','drawArraysInstanced','drawElementsInstanced']){
     const original=gl[method],instanced=method.endsWith('Instanced')
     gl[method]=function(...args){
       if(this.canvas.id==='web'){
         draws++
         if(instanced)instances+=args[args.length-1]
       }
       return original.apply(this,args)
     }
   }
   document.addEventListener('webglcontextlost',()=>result.failed='WebGL context lost',true)
   function monitor(){
     const c=document.getElementById('web')
     if(result.start){
       if(!c||c.hidden||!c.getClientRects().length||!c.width||!c.height||
         getComputedStyle(c).visibility!=='visible'||!document.getElementById('surface')?.hidden)
         result.failed='WebGL hidden or Canvas fallback visible'
       if(draws){
         result.frames++
         result.peak=Math.max(result.peak,instances)
         result.peakDraws=Math.max(result.peakDraws,draws)
       }
     }
     draws=instances=0
     requestAnimationFrame(monitor)
   }
   requestAnimationFrame(monitor)
 })
 page.setDefaultTimeout(18000)
 await page.goto(url.href,{waitUntil:'domcontentloaded',timeout:45000})
 await page.waitForSelector('#hubOpen:visible')
 await page.evaluate(()=>{window.bridgeTest.start=true})
 async function verify(label,n){
   const until=await page.evaluate(n=>{
     const r=window.bridgeTest
     r.peak=r.peakDraws=0
     return r.frames+n
   },n)
   await page.waitForFunction(end=>window.bridgeTest.failed||window.bridgeTest.frames>=end,until,
     {timeout:Math.max(18000,n*1100)})
   const r=await page.evaluate(()=>window.bridgeTest)
   console.log(label, {frames:r.frames,peakInstances:r.peak,peakDraws:r.peakDraws})
   assert(!errors.length,label+' '+errors.join('\n'))
   assert(!r.failed,label+' '+r.failed)
   assert(r.peak>0&&r.peakDraws>1,label+' did not submit the instanced city')
 }
 const press=key=>page.keyboard.press(key)
 await verify('Prism Bridge',3)
 // Revisit the climate page to verify each setting persisted. Start with the
 // reported midnight downpour, then test the maximum precipitation preset.
 let previous
 for(const [name,minute] of [['Heavy Rain',1439],['Tropical Storm',355],['Light Drizzle',1080],
                            ['Foggy',429],['Overcast',745],['Clear',1140]]){
   await press('0')
   await page.waitForSelector('#handset[open]')
   await page.evaluate(()=>document.querySelector('#handset [data-act=climate]').click())
   const actual=await page.evaluate(()=>{
     const front=document.querySelector('#front')
     return [front.selectedOptions[0].textContent,+document.querySelector('#hour').value]
   })
   if(previous)assert.deepEqual(actual,previous)
   await verify('Handset',2)
   await page.evaluate(([name,minute])=>{
     const el=id=>document.querySelector('#handset '+id)
     const opt=Array.from(el('#front').options).find(o=>o.textContent===name)
     if(!opt)throw Error('Missing '+name)
     el('#front').value=opt.value
     el('#rate').value='0'
     el('#hour').value=minute
     el('#hour').dispatchEvent(new Event('input',{bubbles:true}))
     el('[data-act=apply]').click()
   },[name,minute])
   await page.waitForSelector('#handset',{state:'hidden'})
   previous=[name,minute]
   await verify(name+' at minute '+minute,name==='Heavy Rain'||name==='Tropical Storm'?frames:5)
   if(name==='Heavy Rain'||name==='Tropical Storm'){
     await press('g')
     await page.waitForSelector('#hubGarage:visible')
     await verify('Garage in '+name,3)
     await press('g')
     await page.waitForSelector('#hubOpen:visible')
     await verify('Back on bridge',4)
   }
 }
 await press('0')
 await page.waitForSelector('#handset[open]')
 await page.evaluate(()=>document.querySelector('#handset [data-act=climate]').click())
 assert.deepEqual(await page.evaluate(()=>[document.querySelector('#front').selectedOptions[0].textContent,
     +document.querySelector('#hour').value]),previous)
 await press('0')
 await page.waitForSelector('#handset',{state:'hidden'})
 await verify('Clear evening',4)
 console.log('PASS · Aurora Reach stayed on WebGL through all six presets and garage visits')
}finally{await browser.close()}

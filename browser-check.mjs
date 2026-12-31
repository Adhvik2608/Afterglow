// Exercise the shipped bundle, without exposing test controls to players.
import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
const url=pathToFileURL('Afterglow.html').href
const b=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
const errors=[]
async function open(quality,fail=''){
 const p=await b.newPage({viewport:{width:960,height:560}})
 p.on('pageerror',e=>errors.push(e.message))
 p.on('console',m=>{if(!fail&&m.type()==='error')errors.push(m.text())})
 await p.addInitScript(({quality,fail})=>{
   localStorage.setItem('vesper.afterglow.racing.v2',JSON.stringify({settings:{quality,mute:true,stats:true}}))
   if(fail==='missing'){
    const original=HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext=function(k,...a){return k==='webgl2'?null:original.call(this,k,...a)}
   }
   if(fail==='stall'){
     const get=WebGL2RenderingContext.prototype.getProgramParameter
     WebGL2RenderingContext.prototype.getProgramParameter=function(prog,key){return key===0x91b1?false:get.call(this,prog,key)}
   }
   if(fail==='shader'){
     const set=WebGL2RenderingContext.prototype.shaderSource
     WebGL2RenderingContext.prototype.shaderSource=function(prog,src){set.call(this,prog,src+'\ninvalid test shader;')}
   }
 },{quality,fail})
 await p.goto(url)
 await p.waitForFunction(()=>document.getElementById('profile').textContent.length)
 return p
}
async function start(p,stage){
 await p.click('#race');assert.equal(await p.locator('[data-route]').count(),9)
 await p.selectOption('#courseStage',String(stage));await p.click('[data-act=begin]')
}
async function read(p,label){
 const s=await p.locator('#meterBox').textContent()
 console.log(label,s.replaceAll('\n',' | '))
 assert.doesNotMatch(s,/NaN|undefined|Infinity/)
 return s
}
try{
 for(const fail of ['missing','shader','stall']){
  const p=await open('eco',fail)
  await start(p,1)
  await p.waitForFunction(()=>document.getElementById('rendererStatus').textContent.includes('PIXEL FALLBACK'))
  await p.waitForSelector('#surface:visible')
  await p.waitForFunction(()=>document.getElementById('meterBox').textContent.includes('Canvas 2D'))
  await read(p,fail)
  if(fail==='missing'){
    await p.keyboard.press('Escape');await p.click('[data-act=home]');await p.click('#heist')
    await p.waitForSelector('#hubOpen');await p.keyboard.press('t')
    await p.click('#journey [data-place="0"]');await p.click('#journey [data-travel]')
    await p.waitForSelector('#walkHint:visible');await p.keyboard.press('y')
    await p.waitForSelector('#roomExit:visible');assert.ok(await p.isVisible('#surface'))
    await p.keyboard.press('Escape');await p.waitForSelector('#roomExit',{state:'hidden'})
    await p.keyboard.press('Escape');await p.click('[data-act=home]')
    assert.equal(await p.locator('#journey,#roomExit,#hubOpen').count(),0)
    console.log('WebGL absent · map, residence and return passed')
  }
  await p.close()
 }
 const p=await open('eco')
 await start(p,20)
 for(let n=20;n>0;n--){
  if(n!==20)await p.keyboard.press(']')
  await p.waitForFunction(n=>document.getElementById('meterBox').textContent.startsWith('P'+n+'  '),n)
  assert.ok(await p.isVisible(n>16?'#surface':'#web'))
 }
 await p.keyboard.down('w');await p.waitForTimeout(6500)
 await read(p,'P1 rain');await p.keyboard.up('w')
 await p.keyboard.press('Escape');await p.click('[data-act=home]')
 await p.click('#collection')
 await p.click('[data-key=tab][data-val="1"]')
 for(let i=0;i<18;i++)await p.selectOption('#garagePlace',String(i%6))
 await p.click('[data-key=online]');await p.click('[data-action=demo]')
 await p.waitForTimeout(5600)
 assert.match(await read(p,'Local 60-car meet'),/CITY/)
 await p.keyboard.press('Escape');await p.click('[data-act=home]')
 assert.equal(await p.locator('#bayHub,#convoyPanel').count(),0)
 await p.close()
 const h=await open('balanced')
 await start(h,1);await h.waitForSelector('#web:visible')
 await h.keyboard.down('w');await h.waitForTimeout(7300)
 assert.match(await read(h,'High-upscale P1'),/HIGH-UPSCALE/)
 await h.evaluate(()=>document.querySelector('#web').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext())
 await h.waitForSelector('#surface:visible')
 await h.close();assert.deepEqual(errors,[])
 console.log('Browser checks passed')
}finally{await b.close()}

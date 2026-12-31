// Bundle a private, instrumented test page in a temporary directory. The
// published builds never contain these test callbacks.
import {chromium} from 'playwright'
import {build} from 'esbuild'
import {join,resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {tmpdir} from 'node:os'
import {mkdtempSync,mkdirSync,readFileSync,writeFileSync,rmSync} from 'node:fs'
import assert from 'node:assert/strict'
const dir=mkdtempSync(join(tmpdir(),'vesper-living-')),target=resolve(process.argv[2]||'reports/living')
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
async function shot(p,name){
 await p.waitForTimeout(500)
 await p.screenshot({path:join(target,name+'.jpg'), quality:93})
}
async function foot(p){
 await p.click('[data-key=KeyF]')
 await p.waitForFunction(()=>player().walking&&player().exit>=.99)
}
try{
 const p=await prepare(false)
 p.setDefaultTimeout(117000)
 const key=k=>p.keyboard.press(k),click=s=>p.click(s)
 const desk='#cityDesk',see=s=>p.waitForSelector(s+':visible')
 const read=s=>p.locator(s).first().textContent()
 const doIt=k=>click(desk+' [data-do="'+k+'"]')
 const open=async(q,district)=>{
   await key('/');await see(desk)
   if(district!=null)await p.selectOption('#cdFilter',String(district))
   await p.fill('#cdSearch',q)
   await p.waitForSelector('.cdRow')
 }
 const enter=async(q,district)=>{
   await open(q,district)
   const name=await read('.cdRow b')
   await doIt('visit0')
   try{await see('#walkHint')}catch(e){
     console.error(await p.evaluate(()=>{const g=player();return {x:g.x,z:g.z,mode:g.mode,walking:g.walking,garage:g.garage,place:g.nearPlace,error:document.getElementById('walkHint').textContent,veil:document.getElementById('veil').hidden}}))
     await shot(p,'failed');throw e
   }
   await p.waitForFunction(n=>player().nearPlace?.name===n,name)
   await key('y');await see('#roomExit')
   assert.equal(await p.evaluate(()=>player().room?.name),name)
   console.log('Entered',name)
 }
 await open('');await shot(p,'guide')
 await doIt('next');await doIt('prev');await doIt('gps0')
 assert.ok(await p.evaluate(()=>player().pin))
 await enter('Ember')
 await shot(p,'ember')
 await key('t');await see(desk);await shot(p,'counter')
 const start=await p.evaluate(()=>player().career.city.shifts)
 await doIt('work')
 const order=await p.locator('.cdSteps b').allTextContents()
 await doIt('ready')
 const items=await p.locator('.cdTile').allTextContents()
 for(const x of order)await doIt('part'+items.indexOf(x))
 assert.equal(await p.evaluate(()=>player().career.city.shifts),start+1)
 assert.match(await read('.cdNote'),/45/)
 await doIt('buy0');assert.match(await read('.cdNote'),/refilled/)
 await doIt('dispatch')
 const to=await p.evaluate(()=>player().pin)
 assert.ok(to)
 await key('Escape');await p.waitForFunction(()=>!player().room)
 await key('/')
 assert.equal(await p.locator('[data-do=visit0]').isDisabled(),true)
 await doIt('track')
 await p.evaluate(a=>{let g=player();g.x=a.x;g.z=a.z;g.character.floorY=a.floor;g.character.yaw=g.a=a.a;g.character.entry=0;g.exit=1},to)
 await p.waitForFunction(id=>player().nearPlace?.id===id,to.id)
 await key('y');await see('#roomExit')
 await key('t');await see(desk)
 await doIt('deliver')
 assert.match(await read('.cdNote'),/95/);assert.equal(await p.evaluate(()=>player().career.city.parcels),1)
 await key('Escape');assert.ok(await p.evaluate(()=>!!player().room))
 await key('Escape');await p.waitForFunction(()=>!player().room)
 console.log('Shift / purchase / route / hand-off / Esc passed')
 for(const [q,r,n] of [['hotel',12,'hotel'],['Vesper Bay Tower',12,'tower'],['Falls Garden',12,'park'],['tunnel',3,'tunnel'],['Mariner',3,'boat'],['Surf Shop',0,'surf'],['Star Tide Wheel',0,'wheel'],['Volt 88',10,'fuel'],['workshop',12,'garage']]){
   await enter(q,r)
   if(['hotel','park','surf'].includes(n))await shot(p,n)
   await key('t');await see(desk)
   if(n==='tower'){
     await doIt('roof')
     await p.waitForFunction(()=>player().character.floorY>10&&!player().room)
     await shot(p,'roof')
     await p.waitForFunction(()=>document.querySelector('#walkHint').textContent.includes('Lift to'))
     await key('y');await see('#roomExit')
     console.log('Lift to roof, stable footing, return to lobby passed')
   }else if(n==='wheel'){
     await doIt('ride');await p.waitForFunction(()=>!!player().wheelTrip)
     await shot(p,'ride')
     await key('c');await p.evaluate(()=>{player().time+=24})
     await shot(p,'summit')
     assert.equal(await p.evaluate(()=>player().wheelTrip.view),1)
     await key('Escape');await p.waitForFunction(()=>!player().wheelTrip&&!!player().room)
     console.log('Pier wheel cabin, summit, POV change and dismount passed')
   }else await doIt('close')
   await click('#roomExit');await p.waitForFunction(()=>!player().room)
   if(['hotel','surf','boat'].includes(n)){
     await p.evaluate(()=>{const g=player();g.character.yaw=g.a+=Math.PI})
     await shot(p,n+'-door')
   }
 }
 await p.close()
 for(const flat of [false,true]){
   const m=await prepare(true,flat)
   m.setDefaultTimeout(17000)
   await m.tap('[data-key=atlas]');await m.tap('#journey [data-local]')
   await m.fill('#cdSearch','Ember');await m.tap('[data-do=visit0]')
   await m.tap('#walkHint');await m.waitForSelector('#roomExit:visible')
   await m.tap('#visitOpen');await m.waitForSelector('#cityDesk:visible')
   await shot(m,'touch-'+(flat?'canvas':'webgl'))
   await m.tap('[data-do=work]');await m.tap('[data-do=ready]');await m.tap('[data-do=back]')
   await m.tap('[data-do=close]');await m.tap('#roomExit')
   await m.waitForFunction(()=>!player().room)
   console.log('Touch guide, shift, room, leave passed. Canvas',await m.evaluate(()=>player().flat))
   await m.close()
 }
 assert.deepEqual(errors,[])
}finally{
 await browser.close()
 rmSync(dir,{recursive:true,force:true})
}

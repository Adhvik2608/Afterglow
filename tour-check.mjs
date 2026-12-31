import {readFileSync} from 'node:fs'
import {tiers} from './budgets.js'
import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
const b=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
try{
const p=await b.newPage({viewport:{width:960,height:560}})
p.on('pageerror',console.error)
p.on('console',m=>{if(m.type()!=='info')console.log(m.text().slice(0,200))})
await p.addInitScript(()=>localStorage.setItem('vesper.afterglow.racing.v2',JSON.stringify({settings:{quality:'eco',mute:true}})))
await p.goto(pathToFileURL('Afterglow.html').href)
await p.waitForFunction(()=>document.getElementById('profile').textContent.length)
await p.keyboard.press('t');await p.click('[data-act=auto]')
await p.waitForSelector('[data-act=download]',{timeout:195000})
console.log(await p.locator('#panel').innerText())
const dl=p.waitForEvent('download');await p.click('[data-act=download]')
await (await dl).saveAs('reports/tour-after.csv')
assert.ok((await p.locator('#panel').innerText()).includes('20 / 20'))
const rows=readFileSync('reports/tour-after.csv','utf8').trim().split('\n').slice(1)
assert.equal(rows.length,20)
for(let i=0;i<20;i++){
 const data=rows[i].split(','),n=20-i
 assert.equal(data[1],'P'+n)
 assert.ok(+data[7]<=tiers[n].draws&&+data[2]>0)
 if(n===1)assert.ok(+data[5]<=55,'P1 exceeded smoke threshold')
}
}finally{await b.close()}

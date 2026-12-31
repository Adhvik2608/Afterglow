// Run with TURN_URLS and TURN_SHARED_SECRET, or Cloudflare TURN variables.
// A loopback preview and two independent Chrome pages force relay-only ICE.
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const server=spawn(process.execPath,['wire-preview.mjs','19172'],{stdio:['ignore','pipe','inherit']})
let browser
try{
 await once(server.stdout,'data')
 browser=await chromium.launch({channel:'chrome',headless:true,args:['--disable-background-timer-throttling']})
 const pages=[]
 async function connect(room){
   const p=await browser.newPage()
   pages.push(p)
   await p.addInitScript(()=>{
     const PC=RTCPeerConnection
     window.RTCPeerConnection=class extends PC{constructor(config){super({...config,iceTransportPolicy:'relay'})}}
   })
   await p.goto('http://127.0.0.1:19172/')
   return p.evaluate(async code=>{
     window.wire=await window.openRoom({code,config:{city:false,route:'vesper',stage:1,difficulty:'legend'}})
     return wire.code
   },room)
 }
 const code=await connect()
 await connect(code)
 for(const p of pages){
   await p.waitForFunction(()=>wire.transport==='turn',null,{timeout:24000})
   assert.equal(await p.evaluate(()=>wire.mode),'direct')
 }
 console.log('Both circuit clients confirmed TURN on an active data channel')
 for(const p of pages.reverse())await p.evaluate(()=>wire.close())
}finally{await browser?.close();server.kill()}

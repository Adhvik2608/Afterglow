import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {mkdirSync} from 'node:fs'
const port=process.argv.includes('--relay')?'9183':'9184'
const url=process.env.RACE_URL||'http://127.0.0.1:'+port+'/'
const published=new URL(url).hostname==='adhvik2608.github.io'
const local=!process.env.RACE_URL,relay=process.argv.includes('--relay')
const redial=process.argv.includes('--redial')
const handoff=process.argv.includes('--handoff')
const dir=process.argv[2]||'reports/duel'
mkdirSync(dir,{recursive:true})
const server=local?spawn(process.execPath,['wire-preview.mjs',port,'Afterglow.html']):null
if(server)await once(server.stdout,'data')
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--disable-backgrounding-occluded-windows','--disable-background-timer-throttling','--disable-renderer-backgrounding']})
const errors=[],reports=[[],[]],pages=[],seats=[],pulses=[0,0],usable=[0,0],seen=[0,0],poses=[0,0]
const snap=(p,name)=>p.screenshot({path:dir+'/'+name+'.jpg',quality:92,scale:'css'})
try{
 for(let i=0;i<2;i++){
   const p=await browser.newPage({viewport:{width:844,height:390},hasTouch:!!i,isMobile:!!i})
   pages.push(p)
   // Observe every race response and inject network jitter on the HTTP fallback.
   if(published)await p.addInitScript(()=>{window.WebSocket=undefined})
   if(handoff||redial)await p.addInitScript(()=>{
     const send=RTCDataChannel.prototype.send
     window.linkCheck={cut:false,roads:0,count:0,sent:0,dropped:0,asks:0}
     RTCDataChannel.prototype.send=function(data){
       if(typeof data==='string'){
         const seq=JSON.parse(data)[0]
         if(seq===-2)linkCheck.asks++
         if(seq>0){
           if(window.activeRoad!==this){window.activeRoad=this;linkCheck.roads++;linkCheck.count=0}
           linkCheck.count++
           if(linkCheck.cut){linkCheck.dropped++;return}
           linkCheck.sent++
         }
       }
       return send.call(this,data)
     }
   })
   if(process.argv.includes('--jitter'))await p.addInitScript(id=>{
     const fetchNow=window.fetch.bind(window)
     const wait=ms=>new Promise(r=>setTimeout(r,ms))
     let counter=0
     window.networkDrops=0
     window.fetch=async(url,args)=>{
       if(!String(url).endsWith('/race')||!args?.body)return fetchNow(url,args)
       const msg=JSON.parse(args.body)
       if(!['sync','race.pulse'].includes(msg.action))return fetchNow(url,args)
       const packet=counter++,lag=(id?154:34)+packet*13%21
       if(msg.action==='race.pulse'&&packet%17===0){
         window.networkDrops++;throw new TypeError('Simulated packet loss')
       }
       await wait(lag)
       const res=await fetchNow(url,args)
       await wait(lag+((packet%7===4)?150:0))
       return res
     }
   },i)
   if(relay)await p.addInitScript(()=>{window.RTCPeerConnection=undefined})
   p.on('console',e=>{if(e.text().includes('Switching to pixel mode')||e.text().includes('Shader Error'))errors.push(e.text().slice(0,160))})
   p.on('pageerror',e=>errors.push(e.message.slice(0,200)))
   p.on('response',async r=>{
     if(!r.url().endsWith('/race'))return
     const a=r.request().postDataJSON().action
     if(!r.ok()){
       const err=await r.json().catch(()=>({}))
       const f=r.request().postDataJSON().frame
       const [seq,,,v]=f?JSON.parse(f):[]
       if(errors.length<4)console.log('Rejected',i,a,r.status(),err.error,seq,f?.length,v?.start,v?.ready,v?.cars?.length,v?.cars?.slice(0,10))
       errors.push([a,r.status()]);return
     }
     const b=await r.json().catch(()=>({}))
     if(a==='create'||a==='join'){seats[i]=b;console.log('Motion advertised',i,b.pulses)}
     if(a==='race.pulse'){pulses[i]++;if(b.frame)usable[i]++}
     if((a==='sync'||a==='race.pulse')&&b.frame){
       const n=JSON.parse(b.frame)[0]
       if(n>seen[i]){seen[i]=n;poses[i]++}
     }
     if(a==='sync'&&b.frame)reports[i].push({peer:b.peerScore,score:b.score,finish:b.finish,other:b.peerFinish,points:JSON.parse(b.frame)[3].score})
   })
 }
 const [h,g]=pages
 await h.goto(url+'?drive=duel')
 await h.click('[data-act=duelLive]')
 const invite=await h.inputValue('#invite')
 await g.goto(invite)
 await g.tap('[data-act=joinRace]')
 await h.fill('#raceName','Nova');await g.fill('#raceName','Sol')
 await snap(g,'lobby')
 await Promise.all([h.click('#readyRace'),g.tap('#readyRace')])
 await Promise.all(pages.map(p=>p.waitForSelector('#pauseBtn')))
 await h.keyboard.down('w')
 await h.keyboard.down('Shift')
 const cd=await g.context().newCDPSession(g)
 const {x,y,width,height}=await g.locator('[data-bind=KeyW]').boundingBox()
 await cd.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:x+width/2,y:y+height/2,id:1}]})
 if(redial){
   await Promise.all(pages.map(p=>p.waitForFunction(()=>linkCheck.sent>15)))
   const before=reports.map(r=>r.length)
   await g.evaluate(()=>activeRoad.close())
   const start=Date.now()
   await Promise.all(pages.map(p=>p.waitForFunction(()=>linkCheck.roads>=2&&linkCheck.count>=22,null,{timeout:24000})))
   const counts=reports.map((r,i)=>r.length-before[i])
   console.log('Replacement path + 22 frames',Date.now()-start,'ms, HTTP',counts,await Promise.all(pages.map(p=>p.evaluate(()=>linkCheck))))
   assert.ok(counts.every(n=>n>=1))
 }else if(handoff){
   await h.waitForFunction(()=>linkCheck.sent>14)
   await h.evaluate(()=>{linkCheck.cut=true})
   const before=reports[0].length
   await g.waitForFunction(()=>linkCheck.asks>=2,null,{timeout:4500})
   await h.waitForTimeout(1900)
   const during=reports[0].length-before
   assert.ok(during>7,'One-way loss did not increase relay cadence')
   const resume=await h.evaluate(()=>{linkCheck.cut=false;return linkCheck.sent})
   await h.waitForFunction(sent=>linkCheck.sent>sent+32,resume)
   const data=await Promise.all(pages.map(p=>p.evaluate(()=>linkCheck)))
   console.log('One-way loss',data,'HTTP frames',during)
   assert.ok(data[0].dropped>20&&data[1].asks>1)
 }else await h.waitForTimeout(9500)
 await snap(g,'duel')
 console.log('Two drivers running, sync counts',reports.map(r=>r.length))
 await Promise.all(pages.map(p=>p.waitForFunction(()=>document.querySelector('#verdict')?.textContent.match(/won|Dead heat/),null,{timeout:120000})))
 await cd.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
 await snap(h,'duel-end')
 const results=await Promise.all(pages.map(p=>p.evaluate(()=>['verdict','yourScore','theirScore','resultNote'].map(id=>document.getElementById(id)?.textContent))))
 console.log(results)
 for(const log of reports){
   const last=log.at(-1)
   assert.ok(last.finish&&last.other&&last.score>=0&&last.peer>=0)
   assert.ok(log.some(r=>r.points>0&&!r.other))
 }
 assert.equal(await h.textContent('#theirName'),'Sol');assert.equal(await g.textContent('#theirName'),'Nova')
 assert.equal(await h.innerText('#theirName'),'SOL');assert.equal(await g.innerText('#theirName'),'NOVA')
 assert.equal(results[0][1],results[1][2]);assert.equal(results[0][2],results[1][1])
 assert.equal(results[0][0]==='You won',results[1][0]==='Rival won')
 assert.deepEqual(errors,[])
 if(process.argv.includes('--jitter')){
   const lost=await Promise.all(pages.map(p=>p.evaluate(()=>window.networkDrops)))
   console.log('Simulated drops',lost)
   assert.ok(lost[1]>0&&usable[1]>20)
 }
 console.log('PASS both scores and finishes, '+(relay?'forced HTTPS':'default transport'))
}finally{
 console.log({pulses,usable,poses})
 console.log('Errors',errors.slice(0,3),'latest',reports.map(r=>r.at(-1)))
 for(const [i,p] of pages.entries())if(seats[i])await p.evaluate(({code,token,host,endpoint})=>fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'leave',code,token,host})}).then(()=>true),{...seats[i],host:i===0,endpoint:published?'https://qcqsszgeowozrvhclggq.supabase.co/functions/v1/afterglow/race':'/api/race'}).catch(()=>{})
 await browser.close();server?.kill()
}

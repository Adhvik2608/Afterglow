import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
const [src='Afterglow.html',name='after',route='afterhours',device='mobile',dir='.']=process.argv.slice(2)
const root=src.startsWith('https:')?src:pathToFileURL(src).href
const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
 const mobile=device!=='desktop'
 const p=await b.newPage(mobile?{viewport:{width:844,height:390},deviceScaleFactor:2,isMobile:true,hasTouch:true}:{viewport:{width:1440,height:850}})
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 p.on('console',m=>{if(/VALIDATE_STATUS|Shader Error|WebGL: INVALID/.test(m.text()))errors.push(m.text().slice(-1200))})
 await p.addInitScript(mobile=>{
   const gl=WebGL2RenderingContext.prototype
   window.submissions={bytes:0,writes:0,draws:0,tris:0}
   const upload=gl.bufferSubData
   gl.bufferSubData=function(...args){
     const src=args[2],len=args[4]||src.length-(args[3]||0)
     submissions.bytes+=len*src.BYTES_PER_ELEMENT||src.byteLength
     submissions.writes++
     return upload.apply(this,args)
   }
   for(const name of ['drawElements','drawElementsInstanced','drawArrays','drawArraysInstanced']){
     const f=gl[name]
     gl[name]=function(...args){submissions.draws++
       if(args[0]===4)submissions.tris+=(name.startsWith('drawElements')?args[1]:args[2])*(name.endsWith('Instanced')?args.at(-1):1)/3
       return f.apply(this,args)}
   }
   localStorage.setItem('vesper.afterglow.racing.v2',JSON.stringify({settings:{quality:mobile?'mp':'balanced',mute:true,stats:true,adaptive:false}}))
 },mobile)
 await p.goto(root+'?drive='+route)
 await p.waitForSelector('#hubOpen:visible',{timeout:25000})
 await p.waitForTimeout(1300)
 console.log(await p.locator('#meterBox').textContent())
 await p.keyboard.press('KeyP')
 await p.waitForTimeout(300)
 if(process.argv.includes('--clean')){
   await p.waitForFunction(()=>!document.querySelector('#notice.visible'))
   await p.waitForTimeout(270)
 }
 await p.screenshot({path:dir+'/'+name+'.jpg',quality:94,scale:'css'})
 const stats=await p.evaluate(async()=>{
   const list=[]
   let prev=performance.now()
   for(let i=0;i<54;i++){
     await new Promise(r=>requestAnimationFrame(r))
     const n=performance.now()
     if(i===3)window.submissions={bytes:0,writes:0,draws:0,tris:0}
     if(i>=4)list.push(n-prev)
     prev=n
   }
   list.sort((a,b)=>a-b)
   return {...submissions,median:list[24],p95:list[47],mean:list.reduce((a,b)=>a+b)/list.length}
 })
 console.log(stats)
 if(process.argv.includes('--drive')){
   await p.keyboard.down('w')
   console.log('driving',await p.evaluate(async()=>{
     window.submissions={bytes:0,writes:0,draws:0,tris:0}
     let frames=0,start=performance.now()
     while(performance.now()-start<3970){await new Promise(r=>requestAnimationFrame(r));frames++}
     return {...submissions,frames,triPerFrame:Math.round(submissions.tris/frames),bytesPerFrame:Math.round(submissions.bytes/frames)}
   }))
   await p.screenshot({path:dir+'/'+name+'-driving.jpg',quality:94,scale:'css'})
   await p.keyboard.up('w')
 }
 assert.deepEqual(errors,[])
}finally{await b.close()}

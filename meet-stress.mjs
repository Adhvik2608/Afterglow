// Run with node meet-stress.mjs [mp|eco|balanced|showcase ...].
// A real WebGL city renderer and convoy client run in an isolated Chrome page.
// No server, disk build, live users, Internet access or saved profile required.
// Frame times are headless rAF intervals, uncapped and at fixed profile scale.
import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {build} from 'esbuild'
import {chromium} from 'playwright'

const profiles=process.argv.length>2?process.argv.slice(2):['mp','eco']
for(const name of profiles)assert.ok(['mp','eco','balanced','showcase'].includes(name))
const {outputFiles}=await build({bundle:true,write:false,stdin:{
  resolveDir:fileURLToPath(new URL('.',import.meta.url)),
  contents:`
  import {renderer3D} from './render.js'
  import {instrument} from './telemetry.js'
  import {Quality} from './quality.js'
  import {createRoam} from './roam.js'
  import {districtX,districtZ} from './districts.js'
  import {relocate,roster} from './sandbox.js'
  import {FIXED_DT,frameDelta,MAX_STEPS,profileNames} from './budgets.js'
  import net from './netcode.json' with {type:'json'}
  const canvas=document.querySelector('canvas'),gl=canvas.getContext('webgl2')
  if(!gl)throw Error('WebGL2 required')
  const hud=document.querySelector('#overlay').getContext('2d')
  const gpu=instrument(gl),engine=renderer3D(canvas,gl)
  const mark=()=>({bytes:gpu.bytes,buffers:gpu.buffers,textures:gpu.textures,depths:gpu.depths,
    geometries:engine.renderer.info.memory.geometries})
  window.baseline=mark()
  const nextFrame=()=>new Promise(requestAnimationFrame)
  const count=net.convoy.capacity-1
  const controls=new Set(),ignore=()=>{}
  window.run=async profile=>{
    const q=new Quality(gl,profile,false)
    q.configure({quality:profile,bloom:true,grade:true,pacing:'quality',volumetric:true})
    q.stage(1);q.headroom=true;q.details()
    engine.resize(640,360,q)
    const game=createRoam(engine.renderer,q,'pro',{assist:'full',stable:true},'Cruise'),g=game.g
    g.clock='Storm';g.rain=1;g.density=0;g.qualityLevel=q.level;g.profile=profile
    let ticks=0,peakBytes=0,peakCalls=0,peakInstances=0,peakHeap=0,peakCells=0
    const rows=Array.from({length:count},(_,i)=>[i+1,0,0,0,0,0,roster[i%roster.length].paint,i%roster.length,0,0])
    const response=data=>new Response(JSON.stringify(data),{headers:{'Content-Type':'application/json'}})
    // Feed the actual relay decoder at its normal polling cadence. The lane
    // wave is deterministic and all moving cars remain inside the 105 m AOI.
    const originalFetch=window.fetch
    window.fetch=async(path,options)=>{
      if(path!=='/api/race')throw Error('Unexpected request')
      const m=JSON.parse(options.body)
      if(m.action==='convoy.create'){
        if(m.kind!=='Meet')throw Error('Expected Meet convoy')
        return response({seat:0,code:'test',token:'local',kind:m.kind,expires:Date.now()+90000})
      }
      if(m.action==='convoy.leave')return response({ok:true})
      if(m.action!=='convoy.sync')throw Error('Unexpected message')
      const t=++ticks/net.convoy.sendHz
      for(let i=0;i<count;i++){
        const p=rows[i],lane=i%4,phase=t+lane*.55
        p[1]=ticks
        p[2]=Math.round(100*(g.x+(lane-1.5)*3.9+.21*Math.sin(phase)))
        p[3]=Math.round(100*(g.z-8-(i>>2)*5.7-4*Math.sin(phase)))
        p[4]=Math.round(48*Math.cos(phase));p[5]=Math.round(400*Math.cos(phase))
        p[8]=+(Math.cos(phase)<-.7)
      }
      return response({seq:ticks,base:ticks,near:rows,far:[],count:count+1,score:0,running:0,best:0,leader:-1})
    }
    function draw(){
      gpu.left=q.tier.draws
      game.draw(g.time,0,q)
      peakCells=Math.max(peakCells,q.cells||0)
      hud.clearRect(0,0,640,360);game.hud(hud,640,360,false)
    }
    try{
      draw()
      g.meet.menu('Meet')
      document.querySelector('#convoyPanel [data-action=create]').click()
      for(let n=0;n<8&&!g.meet.active;n++)await nextFrame()
      if(!g.meet.active)throw Error('Convoy failed to start')
      document.querySelector('#convoyPanel').close()
      await nextFrame()
      const wave=Math.ceil(count/(q.level?net.convoy.spawnLimit:net.convoy.ecoSpawnLimit))
      let steps=0
      async function settle(){
        for(let n=0;n<180;n++){
          await nextFrame()
          game.step(FIXED_DT,controls,ignore);draw()
          if(g.meet.nearby===count&&q.cells===(q.level===2?25:9)&&++steps>=wave+4)return
        }
        throw Error('Incomplete convoy: '+g.meet.nearby)
      }
      // Stream all 25 districts while connected to the synthetic room. Isolate
      // teleport churn from the stable 60-car timing window.
      let jumps=0
      for(let i=0;i<25;i++){
        if(!relocate(g,districtX(i),districtZ(i)+87,0,true)||g.x!==districtX(i))throw Error('District jump failed')
        jumps++
        for(let j=0;j<2;j++){
          await nextFrame()
          game.step(FIXED_DT,controls,ignore);draw()
        }
      }
      if(!relocate(g,0,87,0,true))throw Error('Unable to reset central lane')
      await settle()
      // Replay the full camera rail in both passes. Physics still runs at
      // 60 Hz, but steering or dropped frames must not alter the sampled
      // sightlines. In particular, a downtown batch first appears near
      // z=76.37. A 6 m warm-up never exercised that part of the 12 m run.
      const samples=new Float64Array(120),startZ=87,endZ=75
      function renderPose(index){
        g.x=0;g.z=startZ+(endZ-startZ)*index/samples.length
        g.a=0;g.speed=g.v=6
        draw()
      }
      renderPose(0)
      for(let i=1;i<=samples.length;i++){
        await nextFrame()
        game.step(FIXED_DT,controls,ignore)
        renderPose(i)
      }
      renderPose(0)
      const warm=mark()
      gpu.peak=warm.bytes
      let then=await nextFrame(),acc=0,nearby=60
      const firstPacket=ticks
      for(let n=0;n<samples.length;n++){
        const now=await nextFrame(),ms=now-then
        then=now;samples[n]=ms
        acc=Math.min(acc+frameDelta(ms),MAX_STEPS*FIXED_DT)
        while(acc>=FIXED_DT){
          game.step(FIXED_DT,controls,ignore)
          acc-=FIXED_DT
        }
        renderPose(n+1)
        nearby=Math.min(nearby,g.meet.nearby)
        peakCalls=Math.max(peakCalls,q.calls);peakInstances=Math.max(peakInstances,q.instances)
        peakBytes=Math.max(peakBytes,gpu.peak)
        peakHeap=Math.max(peakHeap,performance.memory?.usedJSHeapSize||0)
      }
      samples.sort()
      const pct=f=>Number(samples[Math.ceil(samples.length*f)-1].toFixed(2))
      return {profile:profileNames[profile],width:game.width,height:game.height,scale:q.scale,
        frames:samples.length,startZ,endZ:g.z,teleports:jumps,movingCars:nearby+1,packets:ticks-firstPacket,
        p50:pct(.5),p95:pct(.95),p99:pct(.99),peakCalls,peakInstances,peakBytes,peakHeap,
        peakCells,cellCap:q.level===2?25:9,drawCap:q.callLimit,rain:q.drops,rainCap:q.tier.rain,error:gl.getError(),warm,final:mark()}
    }finally{
      try{game.dispose();engine.unload();window.after=mark()}finally{window.fetch=originalFetch}
      if(document.querySelector('#bayHub,#charPanel,#convoyPanel,#journey,#walkHint,#roomExit'))throw Error('City UI leak')
    }
  }
  `
}})
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
try{
  const page=await browser.newPage({viewport:{width:640,height:360}})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  await page.route('**/*',r=>r.abort())
  await page.setContent('<canvas></canvas><canvas width="640" height="360" id="overlay" style="position:absolute;inset:0"></canvas><div id="veil" hidden></div>')
  await page.addScriptTag({content:outputFiles[0].text})
  const baseline=await page.evaluate(()=>window.baseline)
  console.log('Headless Chrome',browser.version(),'WebGL baseline',baseline)
  for(const profile of profiles){
    const result=await page.evaluate(profile=>window.run(profile),profile)
    const after=await page.evaluate(()=>window.after)
    console.log(JSON.stringify({...result,after}))
    assert.deepEqual(errors,[])
    assert.equal(result.error,0)
    assert.equal(result.movingCars,60)
    assert.equal(result.startZ-result.endZ,12)
    assert.equal(result.frames,120)
    assert.ok(result.teleports>=20&&result.packets>=2)
    assert.ok(result.p50>0&&result.p50<=result.p95&&result.p95<=result.p99)
    assert.ok(result.p95<=100, "Meet p95 exceeds 100 ms smoke ceiling")
    assert.ok(result.peakCalls>0&&result.peakCalls<=Math.min(128,result.drawCap))
    assert.ok(result.peakInstances>=60&&result.peakInstances<4096)
    assert.ok(result.rain>0&&result.rain<=result.rainCap)
    assert.ok(result.peakBytes>0&&result.peakBytes<128*1048576)
    assert.ok(result.peakCells>0&&result.peakCells<=result.cellCap)
    assert.equal(result.peakBytes,result.warm.bytes,'Transient GPU allocation after warm-up')
    assert.deepEqual(result.final,result.warm,'Unexpected resource growth during warmed convoy')
    assert.deepEqual(after,baseline,'Resources remained after convoy teardown')
  }
}finally{await browser.close()}

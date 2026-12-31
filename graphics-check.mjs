// Standalone GPU lifecycle check. Requires a local installation of Chrome.
// Run node graphics-check.mjs after installing the project's dependencies.
// This exercises the renderer directly. A headless run cannot predict real FPS.
import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {build} from 'esbuild'
const {outputFiles}=await build({
  stdin:{contents:`
    import {renderer3D} from './render.js'
    import {selectRoute,initRace} from './track.js'
    import {instrument} from './telemetry.js'
    import {Quality} from './quality.js'
    import {addresses,makeDirectory} from './addresses.js'
    import {createRoam} from './roam.js'
    import {venues} from './tracks.js'
    const canvas=document.querySelector('canvas'),gl=canvas.getContext('webgl2')
    if(!gl)throw Error('This test requires WebGL2')
    const gpu=instrument(gl),engine=renderer3D(canvas,gl),q=new Quality(gl,'showcase',false)
    const handles=()=>({bytes:gpu.bytes,buffers:gpu.buffers,textures:gpu.textures,depths:gpu.depths})
    window.baseline=handles()
    window.venues=venues.map(v=>v.id).concat('city','vesper')
    let time=1
    window.sample=({profile,p,route='vesper',s=0,cam=0})=>{
      const city=route==='city'
      selectRoute(city,route)
      const g=initRace(false,p,'pro',city)
      g.s=s;g.time=3;g.v=40;g.drs=true;g.hit=.28;g.spark=.18
      for(const car of g.grid){car.s+=s;car.v=60}
      q.configure({quality:profile,bloom:true,grade:true,volumetric:true,pacing:'quality'})
      q.stage(p);q.headroom=true;q.details()
      engine.resize(640,360,q)
      engine.render(g,time+=1/60,cam,false,q)
      const code=gl.getError()
      if(code)throw Error(route+' P'+p+' WebGL error '+code)
      if(!q.calls||q.calls>q.tier.draws)throw Error(route+' P'+p+' draw calls '+q.calls+' / '+q.tier.draws)
      return {textures:q.textures,geometries:q.geos,draws:q.calls,triangles:q.tris,gpu:handles()}
    }
    window.roamPass=async ()=>{
      q.configure({quality:'eco',pacing:'quality'});q.stage(1)
      engine.resize(640,360,q)
      const r=createRoam(engine.renderer,q,'pro',{},'Cruise')
      for(let i=0;i<8;i++){
        q.scale=i<3?.7:.5
        r.g.x=132*(i%6-3)
        r.draw(time+=1/60,i%3,q)
        await new Promise(requestAnimationFrame)
      }
      // Enter all five base rooms plus premium showroom and resort variants.
      makeDirectory()
      const visits=[4950,5050,5051,4849,4951,5049,4851]
      for(const k of [3,4])visits.push(addresses.find(p=>p?.kind===k&&p.id%3!==1).id)
      const g=r.g;g.stable=true
      let previous
      for(let pass=0;pass<3;pass++){
        for(const i of visits){
          const p=addresses[i]
          if(!p||p.kind===5)continue
          g.walking=true;g.x=p.x-2.4;g.z=p.z;g.a=Math.PI*.5
          g.drivers[g.driver].style=pass
          r.draw(time+=1/60,0,q);g.atlas.use()
          if(g.room!==p)throw Error('Missing portal '+p.name)
          r.draw(time+=1/60,0,q)
          if(gl.getError())throw Error('Room GPU error '+p.name)
          g.atlas.leave()
        }
        if(previous&&previous!==JSON.stringify(handles()))throw Error('Room allocation drift '+JSON.stringify(handles())+' / '+previous)
        previous=JSON.stringify(handles())
      }
      r.dispose()
      if(document.querySelector('#bayHub,#charPanel,#convoyPanel,#journey,#walkHint,#roomExit'))throw Error('City UI leak')
      return {...engine.renderer.info.memory,gpu:handles()}
    }
    window.unload=()=>{
      engine.unload()
      return {...engine.renderer.info.memory,gpu:handles()}
    }
  `,resolveDir:process.cwd()},bundle:true,write:false
})
const b=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
try{
  const page=await b.newPage({viewport:{width:640,height:360}})
  const failures=[]
  page.on('pageerror',e=>failures.push(e.message))
  page.on('console',m=>{if(m.type()==='error')failures.push(m.text())})
  await page.setContent('<canvas></canvas><div id="veil" hidden></div>')
  await page.addScriptTag({content:outputFiles[0].text})
  const sample=opts=>page.evaluate(opts=>window.sample(opts),opts)
  const baseline=await page.evaluate(()=>window.baseline)
  console.log('Empty renderer',baseline)
  const stages=[],venues=await page.evaluate(()=>window.venues)
  for(let p=16;p>0;p--)stages.push(p)
  stages.push(16,1)
  let prior
  for(let i=0;i<3;i++){
    const cycle=[]
    for(const p of stages)cycle.push(await sample({profile:'showcase',p}))
    if(i===2)assert.deepEqual(cycle,prior,'Stage resource counts drifted after warm-up')
    prior=cycle
    console.log('P16 to P1, pass',i+1,'P1',cycle.at(-1))
  }
  for(let i=0;i<2;i++){
    const cycle=[]
    for(const route of venues)cycle.push(await sample({profile:'eco',p:1,route}))
    if(i===1)assert.deepEqual(cycle,prior,'Venue resource counts drifted')
    prior=cycle
    console.log(venues.length,'venues, pass',i+1,'Eco P1',cycle.at(-1))
  }
  // The cockpit owns a separate atlas and screen-space scene.
  for(const profile of ['balanced','mp','showcase'])for(const s of [0,19,372,1350]){
    await sample({profile,p:1,s,cam:2})
  }
  const end=await page.evaluate(()=>window.unload())
  console.log('After unload',end)
  assert.equal(end.textures,0)
  assert.equal(end.geometries,0)
  assert.deepEqual(failures,[])
  assert.deepEqual(end.gpu,baseline,'WebGL resources still resident after unload')
  for(let n=0;n<3;n++){
    const check=await page.evaluate(()=>window.roamPass())
    console.log('City unload',n+1,check)
    assert.deepEqual(check,end,'City resources still resident after unload')
  }
  assert.deepEqual(failures,[])
}finally{await b.close()}

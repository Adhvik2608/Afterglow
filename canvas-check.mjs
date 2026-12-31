// Renderer-only smoke test. The generated HTML and any running site are untouched.
import {build} from 'esbuild'
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const {outputFiles}=await build({stdin:{resolveDir:process.cwd(),contents:`
import {streetCanvas,dropStreetCanvas} from './city-canvas.js'
import {createDrive} from './roam-drive.js'
import {missionMode} from './sandbox.js'
import {outskirtsHeight} from './outskirts.js'
import {overlooks} from './destinations.js'
const {g,step}=createDrive('pro',{})
const q={drops:120,level:0}
const c=document.querySelector('canvas').getContext('2d')
missionMode(g,'Cruise')
step(1/60,new Set(),()=>{})
window.exercise=()=>{
 const spots=[[3.6,87],[3.6,3],[9.4,66],[58,-457],[6600,-6600],
   [-1386,-1386],[1386,66],[6741,-132],[6709,0],[6625,264],[-9700,10070],[0,8300]]
 for(const o of overlooks)spots.push([o.x,o.z])
 for(const [x,z] of spots){
  g.x=x;g.z=z;g.resetStreet()
  g.park.x=x-2;g.park.z=z-1;g.pin={x:132,z:66}
  for(let i=0;i<6;i++){
   g.time+=.2;g.photo=i===2;g.walking=i===3;g.exit=+g.walking
   g.garage=i>=4;g.previewDriver=i===5;g.previewWidth=.36
   g.portrait=i===1
   const w=c.canvas.width=i===1?352:608,h=c.canvas.height=i===1?608:352
   q.instances=0;streetCanvas(c,w,h,g.time,g,q,{position:{x:x+3,y:2,z:z+5}})
   const p=c.getImageData(i>=4?w*.68-28:w/2-28,h/2-28,56,56).data
   const shades=new Set(new Uint32Array(p.buffer))
   if(shades.size<5||(i<4&&q.instances<1)||!c.getTransform().isIdentity)throw Error('Empty or unbalanced frame '+[i,x,z])
  }
 }
 // Isolate topography and actors from garage, traffic, weather and GPS.
 Object.assign(g,{walking:true,garage:false,photo:false,exit:1,count:0,walkers:0,pin:null,rain:0,time:2})
 const w=c.canvas.width=480,h=c.canvas.height=320
 let frames=spots.length*6
 function draw(x,z,mode='Walk',y=outskirtsHeight(x,z),jump=0){
   g.x=x;g.z=z
   Object.assign(g.character,{mode,floorY:y,height:jump})
   streetCanvas(c,w,h,g.time,g,q)
   if(!c.getTransform().isIdentity)throw Error('Unbalanced canvas '+mode)
   frames++
   return new Uint32Array(c.getImageData(0,0,w,h).data.buffer)
 }
 function checkGround(x,z,channel){
   draw(x,z)
   const color=c.getImageData(w/2+74,h/2-49,1,1).data
   if(color[channel]!==Math.max(...color.slice(0,3)))throw Error('Ground color mismatch '+[x,z,color])
 }
 checkGround(6709,0,2);checkGround(6625,264,0);checkGround(-7096,-20,1)
 // The old eastern grass sample now lies at the Prism approach.
 checkGround(6741,-132,2)
 const water=draw(6709,0,'Swim')
 const idle=draw(6709,0)
 if(water.every((v,i)=>v===idle[i]))throw Error('Swimming wake missing')
 const climb=draw(10.7,66,'Climb',24),fall=draw(10.7,66,'Fall',24,120)
 if(climb.every((v,i)=>v===fall[i]))throw Error('Vertical cues missing')
 // Expanding the visible world must not allocate an ever-growing terrain atlas.
 const create=document.createElement.bind(document)
 let allocations=0
 document.createElement=(name,...args)=>{if(name==='canvas')allocations++;return create(name,...args)}
 try{
   for(let i=0;i<28;i++)draw(7000+i*140,-12000+i*101)
   if(allocations>16)throw Error('Coast cache exceeded its bound')
   const repeat=draw(6709,0,'Swim')
   if(!water.every((v,i)=>v===repeat[i]))throw Error('Coast changed on revisit')
 }finally{document.createElement=create}
 g.activity.dispose();dropStreetCanvas(g);return frames
}
`},write:false,bundle:true})
const browser=await chromium.launch({headless:true,channel:'chrome',args:['--disable-webgl','--disable-gpu']})
try{
 const page=await browser.newPage()
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 await page.setContent('<canvas></canvas>')
 await page.addScriptTag({content:outputFiles[0].text})
 const frames=await page.evaluate(()=>window.exercise())
 assert.deepEqual(errors,[])
 console.log(frames,'no-WebGL views passed')
}finally{await browser.close()}

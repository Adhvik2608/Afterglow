// Bundle the same indoor logic and scene as the game without editing release files.
import {chromium} from 'playwright'
import {build} from 'esbuild'
import assert from 'node:assert/strict'
const bundle=await build({bundle:true,write:false,stdin:{resolveDir:process.cwd(),contents:`
import * as T from 'three'
import {interiors} from './interiors.js'
import {visitAt} from './visits.js'
import {createAtlas} from './atlas.js'
import {addresses,makeDirectory,wingName} from './addresses.js'
import {newSlot,attachWallet} from './save.js'
makeDirectory()
let funds=500
attachWallet(()=>funds,d=>funds+=d)
const career=newSlot()
const g={x:0,z:0,character:{},career,walking:true,mode:'Cruise',driver:0,drivers:career.drivers,damage:.2,wear:.1}
const gl=new T.WebGLRenderer({canvas:document.querySelector('#web')})
gl.setSize(672,400)
const c=document.querySelector('#plan').getContext('2d'),q={instances:0}
const rooms=new Map()
for(const a of addresses)if(a&&a.kind<5)rooms.set(wingName(a),a)
const room=interiors(g)
function draw(){
 room.draw(gl,672,400,q);room.plan(c,672,400,q)
 if(gl.getContext().getError())throw Error('WebGL error')
 if(!c.getTransform().isIdentity)throw Error('Canvas matrix drift')
}
const rest=new Set(),forward=new Set(['KeyW'])
function walk(n){
 let exit=false
 for(let f=0;f<n;f++)exit=room.step(1/60,forward)||exit
 for(let f=0;f<20;f++)room.step(1/60,rest)
 return exit
}
const turn=a=>room.look(a/.005,0)
window.padCheck=(name)=>{
 const a=rooms.get(name),pad=g.movePad={x:0,y:0,run:false}
 function push(x,y,n,run=false){
   pad.x=x;pad.y=y;pad.run=run
   let exit=false
   for(let i=0;i<n;i++)exit=room.step(1/60,rest)||exit
   pad.x=pad.y=0;pad.run=false
   for(let i=0;i<20;i++)room.step(1/60,rest)
   return exit
 }
 const expected=[7,3,8,9,6][a.kind],main=[2,3,4,5,6][a.kind]
 room.enter(a);push(1,0,64);push(0,-1,125)
 if(!room.inWing||room.serviceNear()!==expected)throw Error('Stick wing '+name+' '+room.serviceNear())
 turn(Math.PI/2);push(-1,0,125);push(0,-1,64)
 turn(Math.PI/2)
 if(!room.byDoor||!push(0,1,30))throw Error('Stick exit '+name)
 room.leave()
 room.enter(a);push(0,1,90,true)
 if(room.serviceNear()!==main)throw Error('Run to counter '+name)
 room.leave()
 delete g.movePad
}
window.check=(name)=>{
 const a=rooms.get(name)
 room.enter(a);draw()
 if(room.inWing||g.room!==a)throw Error('Wrong lobby')
 turn(Math.PI/2);walk(64);turn(Math.PI/2);walk(125);draw()
 const expected=[7,3,8,9,6][a.kind]
 if(!room.inWing||room.serviceNear()!==expected)throw Error('Unreachable '+name+' '+room.serviceNear())
 if(!room.use())throw Error('Missing service')
 turn(Math.PI);walk(125);turn(-Math.PI/2);walk(64)
 turn(-Math.PI/2)
 if(!room.byDoor||!walk(30))throw Error('No return path')
 room.leave()
 if(g.room||g.duck!==1)throw Error('Not released')
 room.enter(a);walk(172);draw()
 if(room.serviceNear()!==[2,3,4,5,6][a.kind])throw Error('Lost existing service at '+name+' '+room.serviceNear())
 room.leave()
 return q.instances
}
window.population=()=>{
 const kinds={home:0,hotel:0,office:0,lighthouse:0,lodge:0,lookout:0,
   club:1,cafe:1,pier:1,pavilion:1,park:1,boutique:2,workshop:3,
   station:3,marina:3,warehouse:3,construction:3,market:4}
 const extras=Object.entries(kinds).map(([type,kind])=>({type,kind,name:type==='boutique'?'Surf Shop':type,id:100000,r:0}))
 let checks=0
 for(const a of [...rooms.values(),...extras]){
   const name=a.name,workers=new Set(),actions=new Set(),matched={}
   const before=room.people.slice()
   g.cityTime=0;room.enter(a)
   if(a.id>=100000&&a.kind>=3&&['Sunset bar','Race lab'].includes(wingName(a)))throw Error('Unexpected premium venue '+name)
   for(let i=0;i<4200;i++){
     g.cityTime+=.05;room.step(.05,rest)
     let active=0
     for(let j=0;j<room.people.length;j++){
       const p=room.people[j]
       if(before[j]!==p)throw Error('Actor pool reallocated')
       if(p.role==='visitor'){
         visitAt(a,g.cityTime,p.slot,matched)
         if(p.inside!==matched.inside||p.actorId!==matched.actorId)throw Error('Street and shop diverged')
       }
       if(!p.inside)continue
       active++;checks++
       if(p.role==='clerk')workers.add(p.actorId)
       actions.add(p.action)
       if(!Number.isFinite(p.x+p.z+p.speed+p.angle))throw Error('Non-finite pose '+name)
       if(!p.seat&&!room.canStand(p.x,p.z))throw Error('Obstructed '+name+' '+p.role+' '+p.action+' '+p.x+' '+p.z)
     }
     if(!active||active>5)throw Error('Cast budget '+name)
   }
   if(!actions.has('browse')||a.kind&&(!actions.has('order')||!actions.has('queue')||workers.size<2))throw Error('No queue or shift '+name)
   q.level=0
   room.draw(gl,672,400,q)
   if(room.people.filter(p=>p.rendered).length>2)throw Error('Low quality cast budget')
   const p=room.nearestPerson(12)
   if(!p)throw Error('Missing nearby resident '+name)
   room.greet(p);room.step(.01,rest)
   if(!p.talk||!p.wave)throw Error('No greeting')
   q.level=2;draw()
   room.leave()
 }
 delete g.cityTime
 return checks
}
window.checkAtlas=()=>{
 room.dispose()
 for(const scene of [new T.Scene(),null]){
   const atlas=createAtlas(scene,g,null),a=rooms.get('Roastery')
   g.x=a.x-2.4;g.z=a.z;g.nearPlace=a
   atlas.use()
   const frames=new Set(),labels=new Set()
   for(let mode=0;mode<4;mode++){
     if((g.character.pov|0)!==mode)throw Error('Bad camera order')
     if(scene)atlas.indoor(gl,672,400,q)
     else atlas.planar(c,672,400,q)
     if(!g.room||document.getElementById('indoorFocus').hidden===!!scene)throw Error('Crosshair mismatch')
     frames.add((scene?gl.domElement:c.canvas).toDataURL('image/jpeg',.52))
     labels.add(atlas.cycleView())
   }
   if(g.character.pov!==0||frames.size!==4||labels.size!==4)throw Error('Camera cycle incomplete')
   atlas.leave();atlas.dispose()
   if(document.querySelector('#indoorFocus,#roomExit,#journey,#walkHint'))throw Error('Portal HUD leak')
 }
 gl.dispose()
}
window.names=[...rooms.keys()]
`}})
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
try{
 const page=await browser.newPage(),errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
 await page.setContent('<canvas id="web"></canvas><canvas id="plan" width="672" height="400"></canvas><div id="veil" hidden></div>')
 await page.addScriptTag({content:bundle.outputFiles[0].text})
 const names=await page.evaluate(()=>window.names)
 assert.equal(names.length,7,errors.join(' '))
 for(const name of names)console.log(name,await page.evaluate(n=>window.check(n),name),'instances')
 for(const name of names)await page.evaluate(n=>window.padCheck(n),name)
 console.log('Indoor pad strafe, rotated axes, sprint and exit passed')
 console.log(await page.evaluate(()=>window.population()),'indoor actor placements across 25 layouts, queues, shifts and greetings passed')
 await page.evaluate(()=>window.checkAtlas())
 assert.deepEqual(errors,[])
 console.log('All interior paths, interactions and four camera modes passed in WebGL and Canvas')
}finally{await browser.close()}

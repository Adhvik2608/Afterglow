import {chromium} from 'playwright'
import esbuild from 'esbuild'
import assert from 'node:assert/strict'
import {writeFileSync,mkdirSync} from 'node:fs'
const target=process.argv[2]||'reports/portraits';mkdirSync(target,{recursive:true})
const {outputFiles}=await esbuild.build({stdin:{resolveDir:process.cwd(),contents:`
import * as T from 'three'
import {driverRig} from './character-rig.js'
import {initSandbox, action,weather} from './sandbox.js'
import {poseTick,locomotion} from './character-state.js'
import {createDrive} from './roam-drive.js'
import {pedestrians} from './traffic-people.js'
const scene=new T.Scene(),camera=new T.PerspectiveCamera(38,1,.025,160),g={x:0,z:50,a:0,time:1}
initSandbox(g)
const renderer=new T.WebGLRenderer({canvas:document.querySelector('canvas'),antialias:true,preserveDrawingBuffer:true})
renderer.setSize(572,572)
const floor=new T.Mesh(new T.PlaneGeometry(100,100).rotateX(-Math.PI/2),new T.MeshBasicMaterial({color:0x76695a}));scene.add(floor);floor.position.z=50;floor.position.y=-.005
scene.background=new T.Color(0x425266)
const rig=driverRig(scene,g)
g.showX=g.showAngle=0;g.showTime=1.52;g.showZ=50;g.previewDriver=true;g.day=.4
window.pose=(d,style,hair,portrait,angle,day)=>{
 g.driver=d;g.drivers[d].style=style;g.drivers[d].hat=hair===4;g.drivers[d].haircut=hair%4;g.day=day
 const h=portrait?(d?1.51:1.59):.92,r=portrait?.64:3.12
 camera.position.set(r*Math.sin(angle),h+.04,50-r*Math.cos(angle));camera.lookAt(0,h,50);camera.updateMatrixWorld()
 rig(camera,false,true);renderer.render(scene,camera);if(!scene.children[1].visible)throw Error('No actor')
 if(renderer.getContext().getError())throw Error('Invalid GL')
 return renderer.domElement.toDataURL('image/jpeg',.93)
}
window.walk=()=>{
 action(g,'KeyF');g.character.yaw=0;g.driver=0
 for(let i=0;i<65;i++){
   g.time+=1/60;g.exit=Math.min(1,g.exit+.09);poseTick(g,1/60);locomotion(g,1/60,1,0,0,true)
   camera.position.set(g.x+2.8,1.4,g.z+.88);camera.lookAt(g.x,1,g.z);camera.updateMatrixWorld()
   rig(camera,false,false);renderer.render(scene,camera)
   if(renderer.getContext().getError())throw Error('Invalid GL')
 }
 return renderer.domElement.toDataURL('image/jpeg',.93)
}
window.crowd=()=>{
 const {g:c,step}=createDrive('racer',{})
 c.density=60;c.clock='Day';c.mode='Cruise'
 const people=pedestrians(scene,c);floor.position.y=.12
 for(let i=0;i<20;i++){
   step(1/60,new Set(),()=>{})
   const actor=c.crowd[0];camera.position.set(actor.x+.8,1.52,actor.z+3.3);camera.lookAt(actor.x,1.2,actor.z);camera.updateMatrixWorld()
   people({level:2},false,camera);renderer.render(scene,camera)
   if(renderer.getContext().getError())throw Error('Invalid GL')
 }
 c.activity.dispose()
 return renderer.domElement.toDataURL('image/jpeg',.93)
}
`},bundle:true,write:false})
const b=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
try{
 const p=await b.newPage(),err=[]
 p.on('pageerror',e=>{err.push(e.message);console.error(e.message)})
 p.on('console',m=>{if(m.type()==='error'){err.push(m.text());console.log(m.text())}})
 await p.setContent('<canvas></canvas>')
 await p.addScriptTag({content:outputFiles[0].text})
 const render=(name,result)=>writeFileSync(target+'/'+name+'.jpg',Buffer.from(result.split(',')[1],'base64'))
 for(const [n,...arg] of [['side',0,1,0,true,1.06,.41],['curl',0,1,2,true,.15,.41],['bob',1,2,3,true,-.4,.65],['linen',1,1,1,false,-.41,.35],['bomber',0,2,3,false,.3,.9],['face',0,0,0,true,-.21,.6],['dark',1,1,1,true,.25,.13],['body',0,0,0,false,.25,.55],['rear',1,2,3,false,2.9,.5],['cap',0,0,4,true,-.48,.85]])render(n,await p.evaluate(a=>window.pose(...a),arg))
 for(let style=0;style<3;style++)for(let build=0;build<2;build++)for(let hair=0;hair<5;hair++){
  await p.evaluate(([d,s,h])=>{window.pose(d,s,h,false,.57,d*.88)},[build,style,hair])
 }
 console.log('Both drivers × 3 outfits × 5 hair/hat options rendered')
 render('walk',await p.evaluate(()=>window.walk()))
 render('crowd',await p.evaluate(()=>window.crowd()))
 assert.deepEqual(err,[])
}finally{await b.close()}

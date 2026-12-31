import {test} from 'node:test'
import assert from 'node:assert/strict'
import {basis,locate,unmap,bearing,coastHeading} from './geography.js'
import {projectScene,resetProjection,projectMarker} from './city-projection.js'
import {Scene} from 'three'
import {axis,tuningMenu,tuning} from './input-tuning.js'
import {createDrive} from './roam-drive.js'
import {missionMode,action} from './sandbox.js'
import {RaceInput} from './controls.js'
const close=(x,y,e=1e-6)=>assert.ok(Math.abs(x-y)<e,x+' vs '+y)
test('City survey is reversible throughout all 25 districts and preserves the river seam',()=>{
 for(let x=-6600;x<=6600;x+=20)for(let z=-6600;z<=6600;z+=20){
   const turn=basis(x,z),b=unmap(turn.x,turn.z)
   assert.ok(turn.det>.49&&turn.det<1.8)
   close(b.x,x);close(b.z,z)
 }
 for(let x=6600;x<9800;x+=10)assert.deepEqual(locate(x,124),{x,z:124})
})
test('Projecting the camera preserves arm length and distant markers follow the same bends',()=>{
 const scene=new Scene(),p={}
 try{
   for(let x=-6000;x<6600;x+=132){
     const y=x*.7,s=basis(x,y)
     projectScene(scene,x,y)
     projectMarker(x+2,y-7,p);close(p.x,x+2);close(p.z,y-7)
     const m=locate(x+123,y-78)
     projectMarker(x+123,y-78,p)
     close(p.x,x+(m.x-s.x)*s.a+(m.z-s.z)*s.b)
     close(p.z,y+(m.x-s.x)*s.c+(m.z-s.z)*s.d)
   }
 }finally{resetProjection()}
})
test('No steering assist preserves the compass heading while coasting through bends',()=>{
 for(let i=1;i<=500;i++){
   const x=i*17-3150,z=3*i+33,a=i*.624
   const heading=bearing(x,z,a),next=coastHeading(x,z,x+1,z-.4,a)
   close(Math.sin(heading),Math.sin(bearing(x+1,z-.4,next)),.00003)
 }
})
test('Each stored tuning value exists on its menu, axis curves center exactly and retain full travel',()=>{
 for(const [id,title,values,labels] of tuningMenu){
   assert.ok(values.includes(tuning[id]),title);assert.equal(values.length,labels.length)
 }
 for(const curve of [.8,1,1.45,1.9]){
   close(axis(-1,.16,curve),-1);close(axis(.16,.16,curve),0)
   close(axis(.62,.16,curve),-axis(-.62,.16,curve));close(axis(1,.16,curve),1)
 }
})
test('Arrows steer in a car, turn on foot and support the legacy sideways option',t=>{
 const options={assist:'partial'},keys=new RaceInput()
 const {g,step}=createDrive('pro',options)
 t.after(()=>g.activity.dispose())
 const frames=n=>{for(let i=0;i<n;i++)step(1/60,keys,()=>{})}
 missionMode(g,'Cruise');g.density=0
 keys.add('ArrowRight');frames(14);assert.ok(g.turn>.7)
 keys.clear();keys.add('ArrowLeft');frames(16);assert.ok(g.turn<-.7)
 keys.clear();frames(30);action(g,'KeyF');frames(28)
 const start=g.character.yaw
 keys.add('ArrowRight');frames(21)
 assert.ok(g.character.yaw>start+.6);close(g.a,g.character.yaw)
 keys.clear();keys.add('ArrowLeft');frames(21);close(g.character.yaw,start)
 options.arrowStrafe=true;keys.clear();keys.add('ArrowLeft')
 const before=g.x;frames(38)
 assert.ok(g.x<before-.55);close(g.character.yaw,start)
})


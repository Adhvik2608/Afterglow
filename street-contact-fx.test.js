import test from 'node:test'
import assert from 'node:assert/strict'
import {Scene} from 'three'
import {contactFX} from './street-contact-fx.js'

test('Wheel marks, tire spray and impact fragments have fixed budgets, independent of frame rate',()=>{
 const scene=new Scene(),q={level:2,instances:0}
 const g={x:0,z:0,a:0,time:0,speed:23,slide:0,vehicleY:2,
   vehicle:{mass:1400,track:1.65,wheelbase:2.77},
   wheelLoads:[3100,3100,0,3200],wheelSlip:[0,0,.47,.47],unsupported:4}
 const update=contactFX(scene,g),mesh=scene.children[0],data=mesh.instanceMatrix.array
 function step(){g.time+=1/60;g.z-=g.speed/60;update(q)}
 for(let i=0;i<24;i++)step()
 assert.ok(mesh.visible)
 assert.ok(data[0]>0&&data[1]>2,'only the supported wheel lays down rubber')
 const v=mesh.instanceMatrix.version
 for(let i=0;i<100;i++)update(q)
 assert.equal(mesh.instanceMatrix.version,v)
 g.impact={time:g.time,x:.85,z:g.z,nx:-1,nz:0,deltaV:30};g.spark=.21
 step()
 let origins=0
 for(let i=0;i<data.length;i+=16)if(data[i+11]>=2&&Math.abs(data[i]-.85)<.001)origins++
 assert.ok(origins>=6)
 g.rain=1
 for(let i=0;i<1200;i++)step()
 assert.equal(scene.children.length,1)
 assert.equal(mesh.instanceMatrix.array,data)
 assert.ok(data.every(Number.isFinite))
 for(const flag of ['garage','room','photo','walking']){
   g[flag]=true;step();assert.ok(!mesh.visible)
   g[flag]=false
 }
 g.airborne=true
 for(let i=0;i<60;i++)step()
 assert.ok(!mesh.visible)
 mesh.dispose();mesh.material.dispose();mesh.geometry.dispose()
})

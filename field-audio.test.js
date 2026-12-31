import test from 'node:test'
import assert from 'node:assert/strict'
import {BoxGeometry} from 'three'
import {Surfaces} from './surfaces.js'
import {riverRoads,riverSample,bridgeMid} from './river-plan.js'
import {streetTransmission,underfoot,acousticZone,fieldAudio} from './field-audio.js'

test('Footstep surfaces distinguish the expressway deck, tunnel, road film and workshop',()=>{
 const g={x:1716,z:-4092,walking:true,vehicleY:0,character:{floorY:8,mode:'Walk'}}
 assert.equal(acousticZone(g),'open');assert.equal(underfoot(g),'metal')
 g.vehicleY=8;g.character.floorY=0
 assert.equal(acousticZone(g),'tunnel');assert.equal(underfoot(g),'asphalt')
 g.wetness=.43;assert.equal(underfoot(g),'wet')
 Object.assign(g,{x:1446,z:-4290});assert.equal(underfoot(g),'gravel')
 Object.assign(g,{x:442,z:49});assert.equal(underfoot(g),'grass')
 const bridge=riverRoads()[11];Object.assign(g,riverSample(bridge,bridgeMid(bridge)));assert.equal(acousticZone(g),'underpass')
 g.room={kind:1};assert.equal(acousticZone(g),'room');assert.equal(underfoot(g),'wood')
 g.floorCode='B1';assert.equal(acousticZone(g),'garage');assert.equal(underfoot(g),'concrete')
})
test('Walls occlude the same nearest motor as the panner, and cached listener state avoids redundant writes',()=>{
 const a={x:5,z:57,v:11,a:0,alive:true}
 const g={roam:true,x:0,z:57,a:0,walking:true,surfaces:new Surfaces(),traffic:[a],count:1,
     character:{floorY:0,viewYaw:0,gait:{phase:.1},mode:'Walk'},v:2}
 const wall=new BoxGeometry(.2,4,7).translate(0,2,0)
 const trace=mixer()
 const state=trace.mix(g,0)
 assert.equal(state.nearest,a);assert.equal(state.through,1)
 const changes=trace.positions()
 g.surfaces.addCore(wall,2,57)
 assert.ok(streetTransmission(g,a)<.3)
 trace.mix(g,.04);assert.equal(changes,trace.positions());assert.equal(state.through,1)
 g.character.viewYaw=Math.PI
 assert.equal(trace.mix(g,.2),state)
 assert.ok(state.through<.3&&trace.positions()>changes)
 g.character.gait.phase=.51;trace.mix(g,.24)
 assert.equal(trace.hits.length,1)
 g.character.height=.45;g.character.gait.phase=.01;trace.mix(g,.28)
 assert.equal(trace.hits.length,1)
 wall.dispose()
})
test('Interior footsteps maintain cadence in both directions and stop at rest',()=>{
 function steps(speed){
   const g={roam:true,x:0,z:0,v:0,walking:true,character:{},room:{kind:1},indoorStage:{speed,angle:0}}
   const m=mixer()
   for(let i=0;i<=60;i++)m.mix(g,i/30)
   return m.hits.length
 }
 assert.equal(steps(0),0)
 assert.ok(steps(1.5)>=3);assert.equal(steps(-1.5),steps(1.5))
 assert.ok(steps(4)>steps(1.5))
})
function mixer(){
 let count=0
 const hits=[]
 const make=()=>({setTargetAtTime(v){assert.ok(Number.isFinite(v))}})
 const position={setTargetAtTime(v){count++;assert.ok(Number.isFinite(v))}}
 const node=()=>({connect(){},gain:make(),frequency:make(),Q:make(),delayTime:make(),positionX:position,positionY:position,positionZ:position})
 const ctx={createBiquadFilter:node,createGain:node,createDelay:node,createPanner:node}
 return {hits,positions:()=>count,mix:fieldAudio(ctx,node(),node,()=>{},(...p)=>hits.push(p),()=>{})}
}

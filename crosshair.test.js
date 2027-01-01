import test from 'node:test'
import assert from 'node:assert/strict'
import {reticleSetting,reticleState} from './crosshair.js'
test('The shared dot stays centred across all walking and interior modes and responds to real prompts',()=>{
 assert.deepEqual(reticleSetting[2],['simple','complex'])
 const g={x:15,z:20,park:{x:15,z:19},walking:true,character:{floorY:0},vehicleY:0}
 for(let pov=0;pov<4;pov++){
  g.character.pov=pov
  assert.equal(reticleState(g),'focus')
  g.x=24;assert.equal(reticleState(g),'explore')
  g.nearPlace={type:'workshop'};assert.equal(reticleState(g),'focus');g.nearPlace=null
  g.room={};assert.equal(reticleState(g),'explore')
  g.indoorPrompt=true;assert.equal(reticleState(g),'focus')
  g.room=null;g.indoorPrompt=false;g.x=15
 }
 g.walking=false;assert.equal(reticleState(g),'drive')
 g.viewMode=2;assert.equal(reticleState(g),'cockpit')
 g.bayNotice={};assert.equal(reticleState(g),'focus')
 for(const key of ['garage','handOpen','radial','photo','netMenu'])assert.equal(reticleState({...g,[key]:true}),'off')
 assert.equal(reticleState(g,true),'off')
})

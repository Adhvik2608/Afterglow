import test from 'node:test'
import assert from 'node:assert/strict'
import {Trace,decode} from './challenge.js'
import {initRace,advance,selectRoute,levels,tier,tourControls,tourInput} from './track.js'

test('Challenge traces and timestamps round-trip for street, stadium and Evolution',()=>{
 for(const [mode,p,d] of [[0,1,'legend'],[1,17,'racer'],[2,20,'pro']]){
    selectRoute(mode===0)
    const g=initRace(mode===2,p,d,mode===0),driver=tourControls()
    g.trace=new Trace(mode,p,d)
    const ignore=()=>{}
    for(let i=0;i<180*60&&!g.finished;i++){
      tourInput(g,driver)
      advance(g,1/60,driver,{assist:'partial'},ignore)
      g.trace.record(g)
    }
    assert.ok(g.finished)
    const data=g.trace.encode(),play=decode(data)
    assert.ok(play&&data.length<1950)
    assert.deepEqual([play.mode,play.stage,play.difficulty],[mode,p,d])
    assert.ok(Math.abs(g.time-play.total)<.00051)
    assert.deepEqual(play.steps,g.trace.steps)
    play.sample(g)
    assert.ok(Math.abs(play.diff)<.00051)
    for(let j=0;j<play.lane.length;j++)assert.ok(Math.abs(play.lane[j]-g.trace.lane[j])<.034)
    for(let t=0;t<play.total+1;t+=.13){
      play.sample({time:t,s:0,trace:g.trace})
      assert.ok(play.s>=0&&play.s<=play.length+.001&&Math.abs(play.x)<9)
      assert.equal(play.visible,t<play.total)
    }
    assert.equal(decode(data.slice(0,-6)),null)
    assert.equal(decode(data+'Aa'),null)
 }
})
test('Bad URLs are ignored and previous skill settings resolve to the five visible options',()=>{
 for(let value of ['','!','###',123,'AA','A'.repeat(4096),'___',null,'<test>'])assert.equal(decode(value),null)
 assert.deepEqual(['easy','medium','high','unknown'].map(tier),['novice','pro','legend','pro'])
 assert.deepEqual(levels.map(tier),levels)
})

const unit=(v,base=0)=>Number.isFinite(v)?Math.max(0,Math.min(1,v)):base
export function condition(input){
 return {weight:unit(input?.weight,.42),target:unit(input?.target,unit(input?.weight,.42)),
         muscle:unit(input?.muscle,.25),fatigue:unit(input?.fatigue),sweat:unit(input?.sweat)}
}
export function routine(g,kind){
 const b=g.career?.vitals?.[g.driver];if(!b)return
 if(kind==='rest'){b.fatigue*=.09;b.sweat=0}
 if(kind==='meal')b.target=unit(b.target+.085)
 if(kind==='drink'){b.target=unit(b.target+.024);b.fatigue=unit(b.fatigue-.08)}
 if(kind==='workout'&&b.fatigue<.84){
   b.muscle=unit(b.muscle+.066);b.target=unit(b.target-.032);b.sweat=1;b.fatigue=unit(b.fatigue+.19)
 }
}
export function living(g,dt){
 const b=g.career?.vitals?.[g.driver];if(!b||g.garage||g.director?.active)return
 const effort=g.walking&&!g.room?unit((g.v-1)/5):0
 const stress=(g.place>0?.0024:0)+(g.hit>0?.032:0)
 b.muscle=unit(b.muscle+dt*effort*.00174)
 b.target=unit(b.target-dt*effort*.0011)
 b.weight+=(b.target-b.weight)*(1-Math.exp(-dt/33))
 b.fatigue=unit(b.fatigue+dt*(.00041+stress+effort*.00095))
 b.sweat+=(unit(effort+stress*21)-b.sweat)*(1-Math.exp(-dt*(effort>.1?.15:.036)))
}
export function trainingPanel(g){
 const b=g.career.vitals[g.driver],pct=n=>Math.round(n*100)+'%'
 return '<label>Condition <span>'+ (b.fatigue>.83?'Rest needed':b.sweat>.4?'Cooling down':'Ready')+'</span></label>'+
 '<p>Build '+pct(b.weight)+' · Muscle '+pct(b.muscle)+' · Fatigue '+pct(b.fatigue)+'</p>'+
 '<div class="hubChips"><button data-key="workout" '+(b.fatigue>=.84?'disabled':'')+'>Work out</button><button data-key="rest">Rest</button></div>'+
 '<p>Sprint to train. Food and drinks change your build over time. A hotel stay clears fatigue.</p>'
}

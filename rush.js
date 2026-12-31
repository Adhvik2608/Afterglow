// Fixed sprint course. Distances in metres relative to the Vesper GP grid.
// Crossings are measured at the gate plane even when the frame straddles it.
export const gates=[[88,-1.85],[242,2.4],[414,-2.3],[586,2.8],[730,-3.3],
 [915,1.2],[1102,3.4],[1285,-1.8],[1457,-3.1],[1644,2.35]]
export const duelGates=[[88,0],...gates.slice(1)]
export const medals=[[4800,'Platinum'],[3650,'Gold'],[2550,'Silver'],[1550,'Bronze'],[0,'Finisher']]
export function startRush(best,target=0){
 if(!Number.isInteger(best?.score)||best.score<0||best.score>8000||!Number.isFinite(best.time))best=null
 return {index:0,hits:0,perfect:0,score:0,chain:0,longest:0,last:-10,crashes:0,top:0,
   marks:[],splits:[],best,target,prevX:-1.85,prevS:0,prevTime:0}
}
export function rushStep(g,event){
 const r=g.rush
 if(g.time<0||r.done)return
 r.top=Math.max(r.top,Math.round(g.v*3.6))
 while(r.index<gates.length&&g.s>=gates[r.index][0]){
   const [s,x]=(r.duel?duelGates:gates)[r.index++]
   const part=Math.min(1,Math.max(0,(s-r.prevS)/Math.max(.001,g.s-r.prevS)))
   const d=Math.abs(r.prevX+(g.x-r.prevX)*part-x)
   const grade=d<=1.1?2:d<=3.1?1:0
   const split=Math.round(1000*(r.prevTime+(g.time-r.prevTime)*part))
   r.marks.push(grade);r.splits.push(split)
   r.delta=r.best?.splits?.[r.index-1]!=null?split-r.best.splits[r.index-1]:null
   r.last=g.time;r.grade=grade;r.gain=0
   if(grade){
     r.hits++;if(grade===2)r.perfect++
     r.chain++;r.longest=Math.max(r.longest,r.chain)
     r.gain=(grade===2?300:180)+Math.min(125,(r.chain-1)*25)+Math.round(g.v)
     g.boost=Math.min(1,g.boost+(grade===2?.38:.19))
     r.score+=r.gain
   }else r.chain=0
   event(grade===2?'bullseye':grade?'charge':'lost')
 }
 r.prevX=g.x;r.prevS=g.s;r.prevTime=g.time
}
export function completeRush(g){
 const r=g.rush
 if(r.done)return
 r.done=true
 r.race=(8-g.place)*80
 r.speed=Math.max(0,Math.round((52-g.time)*35))
 r.clean=Math.max(0,250-50*r.crashes)
 r.gateScore=r.score;r.score+=r.race+r.speed+r.clean
 r.medal=medals.find(([n])=>r.score>=n)[1]
 r.newBest=!r.best||r.score>r.best.score||r.score===r.best.score&&g.time<r.best.time
}
export function resultCard(g,format){
 const r=g.rush
 const next=medals.slice().reverse().find(([n])=>n>r.score)
 const head=r.target?(r.score>r.target?'Challenge won':r.score===r.target?'Tied challenge':(r.target-r.score)+' to tie'):(r.newBest?'Personal best':'Best  '+r.best.score)
 const mark=['Miss','Hit','Perfect']
 const detail=r.marks.map((v,i)=>'<i class="ring level'+v+'" title="Gate '+(i+1)+' · '+mark[v]+'">'+(i+1)+'</i>').join('')
 const metric=(label,n)=>'<div><small>'+label+'</small><b>'+n+'</b></div>'
 return '<div class="rushSummary"><div class="score"><strong>'+r.score.toLocaleString('en-US')+'</strong><span>'+head+'</span></div><div class="ringRow">'+detail+'</div><div class="rushStats">'+metric('Gates',r.hits+'/10')+metric('Perfect',r.perfect)+metric('Best chain',r.longest)+metric('Finish','P'+g.place)+'</div><p>'+format(g.time)+' &nbsp; / &nbsp; '+r.top+' km/h peak &nbsp; / &nbsp; '+r.crashes+' impacts</p><p class="totals">Gates '+r.gateScore+' &nbsp; · &nbsp; Place +'+r.race+' &nbsp; · &nbsp; Pace +'+r.speed+' &nbsp; · &nbsp; Clean +'+r.clean+'</p><p>'+(next?(next[0]-r.score)+' points to '+next[1]+'. ':'Platinum secured. ')+(r.perfect<r.hits?'Aim for the middle to earn 120 extra points per gate.':r.hits<10?'Keep the chain going for up to 125 extra points per gate.':'Use the boost you earn to shave time off your lap.')+'</p></div>'
}


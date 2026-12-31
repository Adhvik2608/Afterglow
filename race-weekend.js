import {active,L,wrap,clamp} from './circuit.js'
export function setupWeekend(g,qualifying,slot=8){
 g.qualifying=qualifying;g.pitTime=0;g.pitRequest=0;g.stops=0
 g.compound=g.p<=6?'Wet':'Slick';g.overtakes=0;g.lastPlace=8
 if(slot<8){
   const lead=8-slot
   const row=g.grid[lead],me=g.grid[0]
   me.x=g.x=row.x;me.s=g.s=row.s
   row.s=0;row.x=-1.85;g.place=g.lastPlace=slot
 }
}
export function requestStop(g){
 if(g.live||g.auto||g.evo||g.qualifying||g.pitTime>0)return
 g.pitRequest=(g.pitRequest+1)%3
}
export function steward(g,dt){
 if(g.time<0)return
 if(g.place<g.lastPlace)g.overtakes+=g.lastPlace-g.place
 g.lastPlace=g.place
 if(g.pitTime>0){
   g.pitTime=Math.max(0,g.pitTime-dt)
   if(g.pitTime===0){
    g.compound=g.pitRequest===1?'Wet':'Slick'
    g.pitRequest=0;g.tyreC=73;g.wear=0;g.stops++
    g.comms=g.compound+' tyres fitted. Clear to go.'
   }
   return
 }
 if(!g.pitRequest)return
 const pit=active.pit,progress=wrap(g.s,L)/L
 if(progress>=(pit?.[0]??.92)&&progress<.992){
   g.x+=(clamp((pit?.[2]||1)*6.53,-7,7)-g.x)*Math.min(1,dt*5)
   g.v=Math.max(0,g.v-dt*95)
   if(g.v<2){g.v=0;g.pitTime=2.8}
   g.grid[0].x=g.x;g.grid[0].v=g.v
 }
}
export function weekendText(g){
 if(g.pitTime>0)return 'BOX  /  '+g.pitTime.toFixed(1)+' s'
 if(g.pitRequest)return 'PIT THIS LAP  /  '+(g.pitRequest===1?'WET':'SLICK')+'  ·  AUTO ENTRY'
 if(g.qualifying)return 'QUALIFYING   /   ONE LAP'
 if(g.stops)return g.compound.toUpperCase()+'   /   '+g.stops+' STOP'+(g.stops>1?'S':'')
 return ''
}

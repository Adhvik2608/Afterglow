import {gates,duelGates} from './rush.js'
const cyan='#65fff5',amber='#ffab56',white='#f8fbff'
export function rushHud(c,W,H,g,touch,camera,stable,layout){
 const r=g.rush,small=W<610,scale=Math.min(1.5,W/505,Math.max(.71,Math.min(W/1050,H/605)))
 const w=W/scale,h=H/scale,m=w/2,pad=small?18:32
 c.save();c.scale(scale,scale)
 const type=(s,x,y,size,color=white,align='center',slant=true)=>{
   c.font=(slant?'italic 800 ':'700 ')+size+'px '+(slant?'"Barlow Condensed"':'Barlow')+',sans-serif'
   c.textAlign=align;c.fillStyle=color;c.fillText(s,x,y)
 }
 function plate(x,y,width,height,color){
   c.save();c.translate(x,y);c.transform(1,0,-.14,1,0,0)
   c.fillStyle='#051121e6';c.fillRect(0,0,width,height)
   c.fillStyle=color;c.fillRect(0,0,4,height);c.restore()
 }
 const y=small?21:26
 const age=g.time-r.last
 if(!stable&&(g.boosting||age<.4&&r.grade)){
   const flash=Math.max(0,1-age/.4)
   c.save()
   for(const k of [-1,1]){
     c.translate(k>0?w:0,h*.49);c.scale(-k,1)
     const fill=c.createLinearGradient(0,0,w*.18,0)
     fill.addColorStop(0,'rgba(31,234,255,'+(.13+flash*.25)+')');fill.addColorStop(1,'rgba(31,234,255,0)')
     c.fillStyle=fill;c.fillRect(0,-h*.5,w*.18,h)
     for(let j=0;j<23;j++){
       const f=(g.time*2.6+j*.317)%1,yy=(j*.047-.5)*h
       c.globalAlpha=.18*(1-f);c.strokeStyle=cyan;c.lineWidth=1+j%3
       c.beginPath();c.moveTo(w*.21*(1-f),yy);c.lineTo(w*.21*(1-f)-w*.086,yy*1.26);c.stroke()
     }
     c.globalAlpha=1;c.setTransform(c.getTransform().scale(-k,1).translate(k>0?-w:0,-h*.49))
   }
   c.restore()
 }
 c.shadowColor='#000b';c.shadowBlur=3
 plate(pad+8,y,small?186:209,68,cyan)
 type(r.duel?'RUSH DUEL':'NEON RUSH',pad+19,y+21,16,cyan,'left')
 type(r.score.toLocaleString('en-US'),pad+16,y+56,38,white,'left')
 type(r.chain+' STREAK',pad+(small?167:190),y+54,19,amber,'right')
 const right=w-(small?84:100)
 plate(right-155,y,155,68,'#ff672a')
 type('P'+g.place+' / 8',right-144,y+25,21,white,'left')
 type(Math.max(0,g.time).toFixed(2)+' s',right-20,y+54,24,white,'right')
 type('1 LAP',right-18,y+23,13,amber,'right',false)
 const gate=(r.duel?duelGates:gates)[r.index],cy=small?y+123:y+17
 const d=gate?gate[0]-g.s:1749.48-g.s,dx=gate?gate[1]-g.x:0
 const dir=dx>1?'RIGHT':dx< -1?'LEFT':'CENTER'
 const label=gate?'GATE '+String(r.index+1).padStart(2,'0')+'   /   '+Math.max(0,Math.ceil(d))+' M':'FINISH   /   '+Math.max(0,Math.ceil(d))+' M'
 type(label,m,cy,21,white)
 for(let i=0;i<10;i++){
   c.fillStyle=i===r.index?white:[r.marks[i]===0?'#e75848':'#667588',cyan,amber][r.marks[i]||0]
   c.fillRect(m-104+21*i,cy+10,17,i===r.index?8:5)
 }
 if(g.time>0&&gate){
   const target=m-35+Math.max(-64,Math.min(64,dx*10))
   c.fillStyle='#09141dcc';c.fillRect(m-108,cy+26,216,19)
   c.fillStyle='#ffffff42';c.fillRect(m-100,cy+34,130,3)
   c.fillStyle='#65fff54d';c.fillRect(m-46,cy+28,22,15)
   c.fillStyle=cyan;c.fillRect(target-3,cy+27,6,17)
   type(dir,m+70,cy+41,13,white,'center',false)
 }
 if(g.live){
   const status=g.live.ended?'RIVAL LEFT':g.live.age>2000?'RECONNECTING':('RIVAL   '+(g.live.wire.peerScore??r.other??0))
   type(status,pad+8,y+89,16,cyan,'left',false)
   const gap=Math.round(g.grid[1].s-g.s)
   if(!g.live.ended)type((gap>0?'+':'')+gap+' M',right-13,y+89,16,cyan,'right',false)
 }
 const goal=r.target||r.best?.score
 if(goal)type((r.target?'TARGET  ':'BEST  ')+goal,pad+9,y+92,16,amber,'left',false)
 if(g.ghost&&g.time>0){
   const diff=g.ghost.diff
   type('GHOST  '+(diff<=0?'−':'+')+Math.abs(diff).toFixed(2)+' s',right-12,y+91,16,diff<=0?cyan:amber,'right',false)
 }
 if(g.time<.6){
   const sy=h*.35
   type('CHAIN THE LIGHT GATES',m,sy,small?26:32,cyan)
   type(g.time<0?Math.min(g.live?5:3,Math.ceil(-g.time)):'GO',m,sy+Math.min(118,h*.2),Math.min(126,h*.22))
   type(touch?(layout==='arrows'?'Hold Gas  ·  Tap left or right':'Push up to drive  ·  Tap Auto for gas'):'W   Gas      A / D   Steer      S   Brake      Shift   Boost',m,sy+Math.min(158,h*.264),small?17:19,white,'center',false)
 }else if(age<1.34){
   c.globalAlpha=Math.min(1,(1.34-age)*3)
   const sy=Math.max(cy+94,h*.28)-age*6
   type(['MISSED','GATE  +'+r.gain,'PERFECT  +'+r.gain][r.grade],m,sy,34,[amber,cyan,amber][r.grade])
   const split=r.delta==null?'':(r.delta<=0?'−':'+')+(Math.abs(r.delta)/1000).toFixed(2)+' s  /  PB'
   type(split||(r.grade?'BOOST CHARGED':'BUILD A NEW CHAIN'),m,sy+22,15,white,'center',false)
   c.globalAlpha=1
 }else if(g.brakeHint||Math.abs(g.x)>6.92){
   type(g.brakeHint?'BRAKE':'BACK TO ASPHALT',m,Math.max(cy+89,h*.27),24,amber)
 }
 const by=touch&&W<610&&H>W?h-(Math.max(32,H*.05)+Math.min(68,Math.max(46,.134*W))*2+44)/scale:touch?h-52:h-46
 if(camera!==2){
   type(Math.round(g.v*3.6),m+8,by,47,white,'right')
   type('KM/H',m+17,by-4,14,white,'left',false)
   type(g.gear?'G'+g.gear:'N',m+17,by-21,16,amber,'left')
 }
 c.fillStyle='#041225bd';c.fillRect(m-80,by+10,160,7)
 c.fillStyle=g.boosting?amber:cyan;c.fillRect(m-80,by+10,g.boost*160,7)
 type(g.boosting?'BOOST ACTIVE':g.drs?'DRS OPEN':g.slip?'SLIPSTREAM':'BOOST',m,by+35,13,cyan,'center',false)
 c.restore()
}

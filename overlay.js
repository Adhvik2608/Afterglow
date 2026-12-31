import {weekendText} from './race-weekend.js'
import {gates,duelGates} from './rush.js'
import {rushHud} from './rush-hud.js'
import {active,pointTo,V,pt,L,yaw,colors,clamp,stages,seeded,wrap,bend,laps} from './track.js'
export function timecode(x){
 const ms=Math.round(x*1000)
 return String(Math.floor(ms/60000)).padStart(2,'0')+':'+((ms%60000)*.001).toFixed(3).padStart(6,'0')
}
const paints=colors.map(i=>'#'+i.toString(16).padStart(6,'0'))
const pScratch=V(),pScratch2=V()
const strips={},stripeOffsets=[-7.67,7.67,-3,-1.6,1.6,3]
let stripMap=null
const sides=[-1,1],tyreLines=[-3,-1.6,1.6,3],edgeDash=[3.2,3.2],centerDash=[2,4],solid=[]
 function strip(ctx,samples,width,color,d=0,dash=solid){
  ctx.lineWidth=width;ctx.lineCap='butt';ctx.lineJoin='round';ctx.strokeStyle=color;ctx.setLineDash(dash)
  ctx.beginPath()
  for(let i=0;i<samples.length;i++){let q=d?strips[d][i]:samples[i];ctx.lineTo(q.x,q.z)}
  ctx.closePath();ctx.stroke();ctx.setLineDash(solid)
 }
export function flat(ctx,w,h,g,menu=false){
 const samples=active.map
 if(samples!==stripMap){
  stripMap=samples
  const kerb=active.trackWidth*.5+.67;stripeOffsets[0]=-kerb;stripeOffsets[1]=kerb
  for(const d of stripeOffsets)strips[d]=Array.from({length:samples.length},(_,i)=>pt(i*L/samples.length,d))
 }
 const p=g.p,gray=p===20,detail=p<=17
 ctx.fillStyle=gray?'#90949c':detail?'#417746':'#4f9659';ctx.fillRect(0,0,w,h)
 let px=menu?w*.66:w/2,py=menu?h*.625:h*.72,scale=Math.min(w/28,h/46)*(menu?1.41:1)
 let s=g.s,x=g.x,a=pointTo(pScratch,s,x),th=yaw(s)
 ctx.save();ctx.translate(px,py);ctx.scale(scale,scale);ctx.rotate(th);ctx.translate(-a.x,-a.z)
 if(detail){
  strip(ctx,samples,23,'#274335');strip(ctx,samples,22.25,'#e9e1bd');strip(ctx,samples,21.65,'#274335');strip(ctx,samples,21.1,'#628b4d')
  for(let i=-48;i<60;i+=4){
   let y=Math.floor((s+i)/4)
   for(let side of sides){
    let t=pointTo(pScratch2,y*4,(13+Math.cos(y*54)*1.27)*side)
    ctx.fillStyle='#274336';ctx.fillRect(t.x-2,t.z-2,4,3.8);ctx.fillStyle='#346230';ctx.fillRect(t.x-1.6,t.z-1.7,3.3,3.2)
    ctx.fillStyle='#619d40';ctx.fillRect(t.x-1.6,t.z-1.7,2.6,1.2)
   }
  }
 }
 const rw=active.trackWidth+2
 if(!gray){strip(ctx,samples,rw+1.8,'#ffffff');strip(ctx,samples,rw+1.82,'#e93328',0,edgeDash)}
 strip(ctx,samples,rw,gray?'#686c72':detail?'#484d54':'#5c626a')
 if(detail){for(let i=0;i<2;i++)strip(ctx,samples,.16,'#fff',stripeOffsets[i]);for(let i of tyreLines)strip(ctx,samples,.32,'#333c43',i);strip(ctx,samples,.1,'#cbd4da',0,centerDash)
 for(let i=-16;i<16;i++)for(let j=0;j<4;j++){let q=pointTo(pScratch2,j*.5,i*.5);ctx.fillStyle=(i+j)%2?'#eee':'#16171d';ctx.fillRect(q.x,q.z,.52,.52)}}
 if(!gray)for(let i=120;i<=240;i+=120){
  let marker=samples[i]
  ctx.save();ctx.translate(marker.x,marker.z);ctx.rotate(-yaw(L*i/360))
  ctx.fillStyle=i===120?'#25faff':'#ffe04c';ctx.fillRect(-rw*.5,-.12,rw,.24)
  ctx.fillRect(-rw*.5-1.3,-1.6,.6,3.2);ctx.fillRect(rw*.5+.7,-1.6,.6,3.2);ctx.restore()
 }
 if(g.rush)for(const [s,x] of (g.rush.duel?duelGates:gates).slice(g.rush.index)){
   if(s-g.s>60)break
   const v=pointTo(pScratch2,s,x)
   ctx.save();ctx.translate(v.x,v.z);ctx.rotate(-yaw(s))
   ctx.fillStyle='#42fff1';ctx.fillRect(-3.1,-.42,6.2,.84)
   ctx.fillStyle='#ffb230';ctx.fillRect(-1.1,-.64,2.2,1.28);ctx.restore()
 }
 for(let c of g.grid){
  let q=pointTo(pScratch2,c.s,c.x)
  if(a.distanceToSquared(q)>120**2)continue
  ctx.save();ctx.translate(q.x,q.z);ctx.rotate(-yaw(c.s)+c.turn*.11)
  let paint=gray?(c.id?'#c4c9d0':'#3185ef'):paints[c.id]
  if(p<=18)for(let i of sides)for(let j of sides){
   ctx.fillStyle='#0b0c12';ctx.fillRect(-1.14,j*1.53-.13,2.28,.26);ctx.save();ctx.translate(i*.98,j*1.53);if(j<0)ctx.rotate(c.turn*.38);ctx.fillRect(-.29,-.47,.58,.94);ctx.restore()
   if(detail){ctx.fillStyle='#414652';ctx.fillRect(i*.98-.23,j*1.53-.47,.12,.94)}
  }
  ctx.fillStyle=paint
  if(detail){
    ctx.fillRect(-.55,-1.19,1.1,3.4);ctx.fillRect(-.27,-2.48,.54,2.8);ctx.fillRect(-1.08,-2.49,2.16,.44);ctx.fillRect(-.88,-.76,1.76,1.87);ctx.fillRect(-1,1.9,2,.48)
    ctx.fillStyle='#fff';ctx.fillRect(-.12,-2.32,.24,1.6);ctx.fillRect(-.86,2.07,1.72,.11)
    for(let side of sides)ctx.fillRect(.7*side-.07,-.75,.14,1.86)
    ctx.fillStyle='#101b25';ctx.fillRect(-.43,-.68,.86,1.05);ctx.fillRect(-.33,.92,.66,.76)
    ctx.fillStyle='#ffee80';ctx.fillRect(-.27,-.38,.54,.56);ctx.fillStyle='#ef4216';ctx.fillRect(-.24,2.34,.48,.16)
  }else ctx.fillRect(p===18?-.75:-1,-2.15,p===18?1.5:2,4.3)
  ctx.restore()
 }
 ctx.restore()
}
function polygon(c,fill,x,y,a,b,d,e,f,h){
 c.fillStyle=fill;c.beginPath();c.moveTo(x,y);c.lineTo(a,b);c.lineTo(d,e)
 if(f!==undefined)c.lineTo(f,h)
 c.closePath();c.fill()
}
const palettes={default:'#ff571b',protanopia:'#ffe276',deuteranopia:'#65f0ff',tritanopia:'#ff7393'}
 function text(c,str,x,y,size,color='#f8fbff',align='left',big=false){
  c.textAlign=align;c.font=(big?'italic 800 ':'700 ')+size+'px '+(big?'"Barlow Condensed"':'"Barlow"')+',sans-serif'
  c.fillStyle=color;c.fillText(str,x,y)
 }
// Project the other car only while it is in view. This also follows the
// rear camera and leaves space for the score strip on compact screens.
export function drawRival(c,W,H,g,cam){
 const peer=g.grid[1],gap=peer.s-g.s
 if(peer.done||Math.abs(gap)>92||g.live.age>1250)return
 const p=pointTo(pScratch,peer.s,peer.x,1.7).project(cam)
 if(Math.abs(p.x)>.96||p.z< -1||p.z>1)return
 const scale=clamp(Math.min(W/1040,H/610),.8,1.28)
 const x=W*(.5+p.x*.5)/scale,y=H*(.5-p.y*.5)/scale
 if(y<120||y>H*.78/scale)return
 const name=peer.driver==='FRIEND'?'RIVAL':peer.driver
 c.save();c.scale(scale,scale)
 c.font='700 13px Barlow,sans-serif'
 const w=Math.min(118,Math.ceil(c.measureText(name).width)+20),left=Math.max(5,Math.min(W/scale-w-5,x-w*.5))
 c.fillStyle='#051722df';c.fillRect(left,y-26,w,20)
 c.fillStyle='#65fff5';c.fillRect(left,y-26,w,2)
 c.beginPath();c.moveTo(x-5,y-6);c.lineTo(x+5,y-6);c.lineTo(x,y);c.fill()
 c.fillStyle='white';c.textAlign='center';c.fillText(name,left+w*.5,y-11,w-9)
 c.restore()
}
export function hud(c,W,H,g,t,settings,camera,touch){
 if(g.rush)return rushHud(c,W,H,g,touch,camera,settings.stable,settings.touchLayout)
 const white='#f8fbff',accent=palettes[settings.palette],pale='#b5c5d8',bg='#040b14d9'
 let sm=W<670,sc=Math.max(.66,Math.min(W/1240,H/740,1.45))*Math.min(settings.scale,sm?1:1.25),w=W/sc,h=H/sc
 let left=Math.min(w*.036,56),bar=35
 c.save();c.scale(sc,sc);c.shadowColor='#030714dd';c.shadowBlur=3
 let top=sm?24:35,seat=camera===2&&g.p<=16
 c.translate(left,top)
 polygon(c,bg,7,0,206,0,191,66,-8,66)
 polygon(c,accent,7,0,12,0,-3,66,-8,66)
 text(c,'POS',24,22,12,pale);text(c,g.place,21,56,38,white,'left',true);text(c,'/ 8',48,55,21,pale,'left',true)
 polygon(c,'#5a6c7888',99,11,100,11,90,55,89,55)
 text(c,'LAP',122,22,12,pale);text(c,g.lap,119,56,38,white,'left',true);text(c,'/ '+(g.qualifying?1:laps),143,55,21,pale,'left',true)
 c.translate(-left,-top)
 // Live track order and distances to immediate competitors. The tower
 // stays outside the racing line and switches to one row on narrow screens.
 if(g.time>0&&h>464&&g.p<17&&w>815){
  let ahead=null,behind=null
  for(let i=1;i<8;i++){
   const car=g.grid[i]
   if(car.done||car.s>g.s){
    if(!ahead||(car.done&&ahead.done?car.finish>ahead.finish:!car.done&&(ahead.done||car.s<ahead.s)))ahead=car
   }else if(!behind||car.s>behind.s)behind=car
  }
  let lineY=top+90
  for(let j=0;j<2;j++){
   let r=j?behind:ahead
   if(!r||sm&&j&&ahead)continue
   const gap=Math.abs(r.s-g.s)
   const str=r.done?'FIN':gap<3?'SIDE':(j?'-':'+')+Math.round(gap)+' m'
   c.fillStyle='#040b14d1';c.fillRect(left+1,lineY-16,181,24)
   c.fillStyle=paints[r.id];c.fillRect(left+1,lineY-16,4,24)
   text(c,g.place+(j?1:-1),left+14,lineY+1,16,pale,'left',true)
   text(c,r.driver,left+38,lineY+1,14,white)
   text(c,str,left+172,lineY+1,14,gap<8?'#ffac69':pale,'right')
   lineY+=26
  }
 }
 let middle=w/2,xx=sm?middle: w-98
 let timerX=sm?w-100:w-123
 text(c,timecode(g.time>0?g.time:0),timerX,top+28,sm?29:35,white,'right',true)
 text(c,g.lastLap?'LAST  '+timecode(g.lastLap):'RACE TIME',timerX,top+50,13,pale,'right')
 if(g.live){
   const friend=g.grid[1],diff=Math.round(friend.s-g.s),wire=g.live.wire
   const status=g.live.ended?'LEFT':g.live.age>2000?'LINK LOST':friend.done?'FINISHED':(diff>0?'+':'')+diff+' m'
   const width=sm?151:184
   c.fillStyle='#031221dd';c.fillRect(timerX-width,top+62,width+6,42)
   text(c,'FRIEND',timerX-width+8,top+80,14,'#48f6ee')
   text(c,status,timerX,top+80,16,white,'right',true)
   text(c,(wire.transport||wire.mode).toUpperCase()+'   /   '+wire.ping+' ms',timerX,top+97,12,pale,'right')
 }
 if(g.ghost&&g.time>0){
   const t=g.ghost.diff
   const gx=timerX,gy=top+81
   const green='#5fffd2'
   c.fillStyle='#041727ed';c.fillRect(gx-171,gy-19,178,28)
   text(c,g.invited?'GHOST':'BEST',gx-162,gy+1,14,'#82f1ff')
   text(c,(t<0?'−':'+')+Math.abs(t).toFixed(3)+' s',gx,gy+1,19,t<0?green:'#ffb371','right',true)
 }
 if(g.pitRequest||g.qualifying||g.stops)text(c,weekendText(g),middle,h*.73,19,'#ffe2a6','center',true)
 let label=g.city?section(g.s):'P'+g.p+(g.p===1?'':(g.p===20?'   ':'   + ')+stages[g.p].toUpperCase())
 let ly=w<815?top+100:top+22,lx=w<815?left+6:middle
 if(!settings.stats&&!g.auto)text(c,label,lx,ly,21,white,w<815?'left':'center',true)
 if(g.city&&!settings.stats&&!sm)text(c,'SHORE DRIVE    /    '+g.difficulty.toUpperCase(),lx,ly+21,12,pale,w<815?'left':'center')
 if(!g.city&&!g.evo&&!settings.stats&&!sm)text(c,active.name.toUpperCase()+'    /    '+g.difficulty.toUpperCase(),lx,ly+21,12,pale,w<815?'left':'center')
 if(g.evo&&!settings.stats&&!g.auto){
  let start=w<815?lx:lx-89
  for(let i=0;i<20;i++){c.fillStyle=i<=20-g.p?accent:'#f6fbff5c';c.fillRect(start+i*9,ly+11,6,4)}
 }
 if(!touch||w>800){
  c.save()
  let size=(sm?102:140)/Math.max(active.width,active.height)
  c.translate(left-active.x0*size+5,h-(touch?158:49)-(active.z0+active.height)*size)
  c.scale(size,size)
  for(let i=0;i<2;i++){
   c.strokeStyle=i?'#dbe3efcc':'#02101af0';c.lineWidth=(i?2.45:6.2)/size;c.lineJoin='round'
   c.beginPath();for(let j=0;j<active.map.length;j++){let q=active.map[j];c.lineTo(q.x,q.z)}
   c.closePath();c.stroke()
  }
  for(let j=0;j<360;j+=120){
   const marker=active.map[j]
   c.fillStyle=!j?'#fff':j===120?'#53faff':'#ffe451'
   c.fillRect(marker.x-2.4/size,marker.z-2.4/size,4.8/size,4.8/size)
  }
  if(g.ghost?.visible){
    const pt=pointTo(pScratch,g.ghost.s)
    c.strokeStyle='#67fcff';c.lineWidth=2.7/size;c.beginPath();c.arc(pt.x,pt.z,7/size,0,6.29);c.stroke()
  }
  for(let i=7;i>=0;i--){
   const q=pointTo(pScratch,g.grid[i].s);c.fillStyle=g.live&&i===1?'#1affef':i?white:accent;c.strokeStyle=i?'#05131a':white;c.lineWidth=1.4/size
   c.beginPath();c.arc(q.x,q.z,(g.live&&i===1?5:i?3:5.5)/size,0,6.29);c.fill();c.stroke()
  }
  c.restore()
 }
 if(!seat){
 let sx=w-left,sy=h-(touch?Math.max(140,(H*.04+129)/sc):46)
 c.save();c.translate(sx,sy)
 let vel=Math.round(g.v*3.6)
 text(c,'KM/H',-6,-39,13,pale,'right');text(c,vel,-64,-17,68,white,'right',true)
 text(c,(g.gear?'G'+g.gear:'N'),-9,-16,24,accent,'right',true)
 c.transform(1,0,-.24,1,0,0)
 for(let i=0;i<20;i++){
  c.fillStyle=i<Math.round(g.boost*20)?(g.boosting?'#90ecff':accent):'#c0d0e455'
  c.fillRect(-192+i*9.6,-3,7,7)
 }
 c.restore()
 text(c,g.drs?'DRS OPEN':g.slip?'SLIPSTREAM':g.boosting?'BOOST ACTIVE':'BOOST',sx-4,sy+24,12,g.slip?'#80faff':white,'right')
 }else if(g.slip||g.boosting)text(c,g.drs?'DRS OPEN':g.boosting?'BOOST ACTIVE':'SLIPSTREAM',w-left,h-(touch?182:62),20,'#81f3ff','right',true)
 if(g.time>=0&&seat){
  let side=0
  for(let i=1;i<8;i++){
   let o=g.grid[i],d=wrap(o.s-g.s+L*.5,L)-L*.5
   if(d>-7&&d<1&&Math.abs(o.x-g.x)<5.3)side|=o.x>g.x?2:1
  }
  if(side&1)polygon(c,accent,18,h*.53,39,h*.53-17,39,h*.53+17)
  if(side&2)polygon(c,accent,w-18,h*.53,w-39,h*.53-17,w-39,h*.53+17)
 }
 const alertY=seat?h*.284:h*.804
 if(g.time<.85){
   if(g.time>=-3.0)text(c,g.time<0?Math.min(3,Math.ceil(-g.time)):'GO',middle,h*.42,Math.min(132,h*.24),g.time<0?white:accent,'center',true)
   if(!g.auto&&!touch)text(c,'W  Accelerate     A D  Steer     S  Brake     Shift  Boost     C  Camera',middle,seat?h*.59:h*.83,w<770?12:16,white,'center')
 }else if(Math.abs(g.x)>6.9){
  text(c,'BACK TO ASPHALT',middle,alertY,22,'#ffbf63','center',true)
 }else if(g.lap>1&&g.lapTime<1.9){
  text(c,'LAP '+g.lap+'   /   '+timecode(g.lastLap),middle,h*.24,30,white,'center',true)
 }else if(g.ghost&&g.ghost.lastSplit>0&&(g.time-g.ghost.steps[g.ghost.lastSplit]*.001-g.ghost.splitDiff)<1.35&&!g.brakeHint){
  const split=g.ghost.splitDiff
  text(c,'SPLIT   '+(split<0?'−':'+')+Math.abs(split).toFixed(3),middle,h*.244,24,split<0?'#70ffd4':'#ffaf75','center',true)
 }else if(g.brakeHint){
  text(c,g.brakeHint>0?'BRAKE   →':'←   BRAKE',middle,h*.25,23,'#ffad73','center',true)
 }
 if(!seat&&!touch&&w>850&&g.time>0&&g.time<10)
  text(c,'C   Camera     ·     Shift   Boost     ·     Esc   Pause',middle,h-30,14,white,'center')
 c.restore()
}

export function finalShot(c,w,h,g){
 const t=g.finishTime,unit=Math.min(w/1250,h/750)
 c.save()
 c.fillStyle='#02050a';c.fillRect(0,0,w,h*.096);c.fillRect(0,h*.904,w,h*.096)
 c.translate(w*.055,h*.952)
 c.textBaseline='middle';c.textAlign='left'
 c.font='italic 800 '+Math.max(18,25*unit)+'px "Barlow Condensed"'
 c.fillStyle='#ff571b';c.fillText(g.place+' / 8',0,0)
 c.fillStyle='#fff';c.fillText('VESPER BAY',Math.max(42,56*unit),0)
 c.textAlign='right';c.font='700 '+Math.max(11,14*unit)+'px Barlow'
 c.fillStyle='#c9d4e1';c.fillText('SKIP   ›',w*.89,0)
 c.restore()
 if(g.evo&&t>3.3){
  let a=clamp((t-3.3)/.5,0,1)
  c.save();c.fillStyle='rgba(3,7,14,'+a*.78+')';c.fillRect(0,0,w,h*.904)
  c.translate(w*.5,h*.46)
  c.font='italic 800 '+Math.max(36,78*unit)+'px "Barlow Condensed"'
  c.fillStyle='#ffffff';c.textAlign='center';c.globalAlpha=a
  c.fillText('20 VERSIONS.',0,-5)
  c.fillStyle='#ff571b';c.globalAlpha=clamp((t-4.12)/.35,0,1)
  c.fillText('ALL CODE.',0,Math.max(36,72*unit))
  c.restore()
 }
}

export function section(s){
 const d=wrap(s,L)
 return d<170||d>2220?'SHORE DRIVE':d<326?'BOARDWALK':d<644?'VESPER CAUSEWAY':d<930?'OCEAN FRONT':d<1240?'LANTERN YARDS':d<1535?'EAST DOCKS':d<1740?'BAY TUNNEL':'MARLIN HEIGHTS'
}

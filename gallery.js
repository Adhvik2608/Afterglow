import {venues} from './tracks.js'
import {cityRoute,stadiumRoute} from './circuit.js'

export const circuits=[stadiumRoute,cityRoute,...venues]
export const venue=id=>circuits.find(x=>x.id===id)||stadiumRoute
export const localStage={rain:1,sunset:9,day:10,night:7}
const conditions={rain:'Rain',sunset:'Dusk',day:'Day',night:'Floodlit'}
export function outline(pts){
 // Small, smoothed wire outlines derived from the actual guide points. No 3D mesh loads.
 const xs=pts.map(p=>p[0]),zs=pts.map(p=>p[1]),x0=Math.min(...xs),z0=Math.min(...zs)
 const w=Math.max(...xs)-x0,h=Math.max(...zs)-z0,k=Math.min(108/w,66/h)
 const xy=(x,z)=>((x-x0-w*.5)*k+60).toFixed(1)+' '+((z-z0-h*.5)*k+38).toFixed(1)
 const mid=i=>{
  const a=pts[i],b=pts[(i+1)%pts.length]
  return xy((a[0]+b[0])/2,(a[1]+b[1])/2)
 }
 let path='M'+mid(pts.length-1)
 pts.forEach((p,i)=>path+=' Q'+xy(...p)+' '+mid(i))
 const p=xy(...pts[0]).split(' ')
 return '<svg aria-hidden="true" viewBox="0 0 120 76"><path d="'+path+'Z"/><circle r="4.7" cx="'+p[0]+'" cy="'+p[1]+'"/></svg>'
}
export function cards(route,evo){
 return '<div class="circuits">'+circuits.map((t,i)=>{
 const name=t.id==='spa'?'Spa':t.name
 return '<button data-route="'+t.id+'" '+(evo&&i===1?'disabled ':'')+'aria-pressed="'+(route===t.id)+'" style="--team:#'+(t.accent||[0xff6d32,0x2cf0de][i]).toString(16).padStart(6,'0')+'"><span class="nation">'+t.country+'</span><b>'+name+'</b><small>'+((t.length||t.L)/1000).toFixed(2)+' km &nbsp; / &nbsp; '+conditions[t.preset]+'</small>'+outline(t.points)+'</button>'
 }).join('')+'</div>'
}
export const privacy='Share only with a trusted friend. Direct play can reveal your IP address to the other driver. Rooms expire after one hour.'
export const conditionName=t=>conditions[t.preset]

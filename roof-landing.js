import {ROAD} from './districts.js'
import {blockType} from './exterior-grid.js'
import {heightAt} from './terrain.js'

// Probe only known permanent flat roofs, never a nearby highest object.
// Offsets are measured inward from the threshold, staying on this venue's
// own footprint. The slight side step on high-rises clears the central mast.
const fronts=['office','hotel','cafe','club','boutique']
const rays=Array.from({length:8},(_,i)=>[Math.sin(i*Math.PI/4),Math.cos(i*Math.PI/4)])
export function roofLanding(g,p){
 const world=g?.surfaces
 if(!world?.probe||!p||p.outdoor||p.original||!Number.isInteger(p.id)||p.id<100000||
    ![p.x,p.z,p.a].every(Number.isFinite))return null
 if(p.waterfront){
   const u=Math.sin(p.a),v=-Math.cos(p.a)
   const x=p.x+u*2.54,z=p.z+v*2.54
   const floor=world.probe(x,z,500).floor
   if(floor-heightAt(p.x,p.z)<6)return null
   return {x,z,floor,a:Math.atan2(-u,v)}
 }
 const lot=blockType(Math.floor(p.x/ROAD),Math.floor(p.z/ROAD))
 let inward,side=0
 if(lot==='downtown'&&p.type==='office'){inward=8.65;side=1.65}
 else if(lot==='core'&&fronts.includes(p.type)){
   const slot=(p.id-100000)%256
   if(slot<0||slot>34)return null // narrow corner arcades
   inward=slot>=32?6:8.65
 }else if(lot==='deco'&&p.type==='hotel')inward=10.66
 else if(lot==='industrial'&&p.type==='workshop')inward=6
 else if(lot==='summit'&&p.type==='cafe')inward=6
 else return null

 const u=Math.sin(p.a),v=-Math.cos(p.a),d=p.depth??1.35
 const foot=p.floor??heightAt(p.x,p.z)
 if(!Number.isFinite(foot)||!Number.isFinite(d))return null
 // The vertical contact at the door ties this lookup to the active kit.
 const wall=world.probe(p.x+u*(d-.18),p.z+v*(d-.18),foot,.36*u,.36*v).wall
 if(!(wall>foot+1.5))return null
 const x=p.x+u*(d+inward)-v*side,z=p.z+v*(d+inward)+u*side
 const floor=world.probe(x,z,foot+500).floor
 if(!Number.isFinite(floor)||floor<foot+10)return null
 // Horizontal contacts include signs and antennae that have no top face.
 // Keep each sweep inside the 90 cm overlap of the surface index bins.
 for(const [a,b] of rays){
   for(let k=0;k<=3;k++){
     const t=k*.75,s=k===3?0:.75
     const q=world.probe(x+a*t,z+b*t,floor,a*s,b*s,.48,2.15)
     if(q.water||q.wall>floor+.08||!(Math.abs(q.floor-floor)<.05)||!(q.above>floor+2.15))return null
   }
 }
 return {x,z,floor,a:Math.atan2(-u,v)}
}

// Extra entrances follow the physical lots, independent of graphics quality.
// The existing city directory owns 0..9999 and scenic stops start at 10000.
// Each new block keeps 256 permanent slots so visiting order never affects IDs.
import {blockType,hash,landmarkType} from './exterior-grid.js'
import {district,districts,addressLot,ROAD,LIMIT} from './districts.js'
import {towerWidth,villaZ,villaWidth} from './courtyards.js'

const quarter=Math.PI/2,half=ROAD/2,n=LIMIT/ROAD
const dx=[0,1,0,-1],dz=[-1,0,1,0]
const kinds={home:0,hotel:0,office:0,cafe:1,club:1,boutique:2,workshop:3,warehouse:3,station:3,market:4,lighthouse:0,pavilion:1,pier:1,marina:3,construction:3}
const venues=[
 ['Lucky Star','club'],['Marlin House','hotel'],['Pearl Exchange','boutique'],['Tide Bank','office'],
 ['Vesper','hotel'],['Shore Drive','boutique'],['Electra','club'],['Riviera','boutique'],
 ['Azul Hotel','hotel'],['Palm Room','cafe'],['Eclipse','club'],['Afterglow','hotel'],
 ['Aqua','club'],['Nōva','boutique'],['The Broadway','hotel'],['Bassline','club']
]
// Name indices and fixed lobby depths in metres for the six Neon Row kits
// (frontage, seed 9472). The geometry test checks every entrance against the
// emitted triangles. No scene, canvas or random stream needed for this lookup.
const fronts=[
 [[12,8,1,7],[16.9779,15.8307,15.534,16.1992]],
 [[6,0,13,2],[16.99,17.0607,16.2285,16.5473]],
 [[11,14,3,4],[16.0652,17.0568,17.125,16.4155]],
 [[9,3,1,8],[16.5141,16.5905,16.6631,16.4447]],
 [[5,2,12,6],[16.5121,16.676,17.0898,16.1979]],
 [[14,11,7],[15.3397,16.409,15.9071]]
]
const deco=['Mirador','Lumina','Biscay','Paloma']
const cache=new Map()

function city(i,j,reserved,enter){
 const serial=(i+3)*6+j+3
 if(i===-3&&j<0)return // rock formations
 const freight=i<0&&j===2,terrace=i>0&&j>0
 const variants=[(serial*5+3)%6,(serial*3+i+6)%6,(serial+j+6)%6,(serial*5+1)%6]
 for(let side=0;side<4;side++){
   const slot=side*8
   // The west side starts six metres further into an addressed lot.
   function door(k,d,s,type,name){
     if(side===0)enter(slot+k,d+(reserved?6:0),ROAD-s,1,type,name)
     if(side===1)enter(slot+k,ROAD-d,s,3,type,name)
     if(side===2)enter(slot+k,s,d,2,type,name)
     if(side===3)enter(slot+k,ROAD-s,ROAD-d,0,type,name)
   }
   if(terrace||freight){
     for(let k=0;k<5;k++){
       const s=freight?22+21*k:k===0?14:k===4?116:18+23*k
       door(k,freight?17:19,s,freight?'warehouse':'home',
         (freight?'Freight Exchange ':'Palm Terrace ')+(slot+k+1))
     }
   }else{
     const [ids,depths]=fronts[variants[side]]
     for(let k=0;k<ids.length;k++){
       const [name,type]=venues[ids[k]]
       // Keep clear of the center mullion and the reserved storefront.
       const offset=reserved&&side===0&&ids.length===3&&k===1?10:1.65
       let s=16+(k+.5)*(ROAD-32)/ids.length+offset
       // A perpendicular wing can mask the end bays at an intersection.
       if(k===0)s=reserved&&side===2?39.76:34.35
       if(k===ids.length-1)s=reserved&&side===3?92.24:97.65
       door(k,depths[k],s,type,name)
     }
   }
 }
 if(terrace||freight)return
 // Each conventional block also has a three-tower courtyard and four small
 // buildings on the exposed street corners. Use the sidewalk-facing edges.
 enter(32,53,65,0,'office','West Court')
 enter(33,80,68,2,'office','South Court')
 enter(34,82,62,0,'office','East Court')
 for(let k=0;k<4;k++)enter(36+k,k&1?116:16,k<2?13.65:118.35,k<2?2:0,'office','Arcade '+(k+1))
}

function buildings(enter,name,style,r){
 const area=districts[r]
 switch(name){
 case 'downtown':
   for(let k=0;k<9;k++){
     const col=k%3,row=Math.floor(k/3),x=34+32*col,z=34+32*row
     const w=towerWidth(k,style)+1
     // The lobby extends one metre beyond the tower. Enter the west middle
     // tower from its north face to leave the shop behind it accessible.
     const dir=k===3?2:col===0?1:col===2?3:row===0?2:0
     enter(k,x-dx[dir]*w,z-dz[dir]*w,dir,'office',area+' Tower '+(k+1))
   }
   break
 case 'suburban':
   for(let col=0;col<3;col++)for(let row=0;row<2;row++){
     const s=col===2||col===1&&row?1:-1,k=col*2+row
     enter(k,32+col*34+s*(villaWidth(col,style)+.047),villaZ(row,col,style),s<0?1:3,'home',area+' Villa '+(k+1))
   }
   break
 case 'beach':
 case 'coast':
   if(name==='beach'&&!style)enter(0,29,64,1,'market',area+' Beach Market')
   else enter(0,29,64,1,'cafe',area+' Beach House')
   if(style===1)enter(1,68,75.4,0,'lighthouse',area+' Lighthouse')
   else if(name==='coast'){
     // Two glass doors on shaded verandas. The centre post is at x=62/81.
     enter(2,61.15,34.5056,2,'home','North Shore Villa')
     enter(3,81.85,87.0019,0,'home','South Shore Villa')
   }
   break
 case 'bridge':
   // Board on the exposed deck beside the cabin, clear of the sail.
   enter(0,52,43.66,1,'marina','Mariner',.06)
   if(style)enter(1,77,81.66,1,'marina','Sea Breeze',.06)
   break
 case 'industrial':
 case 'port':
   // One entrance for every stack, including the two narrower loading
   // aisles. Higher containers share the ground-level freight office.
   for(let k=0;k<15;k++){
     const x=32+k%5*17,z=16+10*Math.floor(k/5)
     enter(8+k,x,z,2,'warehouse',area+' Cargo '+(k+1))
   }
   if(name==='port'){
     if(!style)enter(0,33,86.66,1,'marina','Harbor Launch',.06)
     for(let k=0;k<2;k++)enter(1+k,48+53*k,52,0,'construction','Gantry '+(k+1))
   }else{
     enter(0,28,70,1,'workshop',area+' Works')
     for(let k=0;k<5;k++)enter(1+k,26+19*k,111,0,'warehouse','Storage Silo '+(k+1))
   }
   break
 case 'garden':
   enter(0,66,73,0,'pavilion','Lantern Pavilion')
   break
 case 'pier':
   enter(0,36,72.1,0,'boutique','Surf Shop')
   enter(1,96,72.1,0,'cafe','Drift Bar')
   enter(2,66,56.6,0,'pier','Star Tide Wheel')
   break
 case 'strand':
   for(let k=0;k<4;k++)enter(k,23+28*k,28.1,0,'boutique','Surf Shop '+(k+1))
   enter(4,68,91.16,0,'station','Rescue 07',3.35)
   break
 case 'deco':
   for(let row=0;row<3;row++){
     const z=32+34*row
     enter(2*row,110.16,z,3,'hotel',deco[(row+style*2)%4])
     enter(2*row+1,49.16,z,3,'hotel',deco[(row+style+1)%4])
   }
   break
 case 'service':
   for(let k=0;k<5;k++)enter(k,26.5+k*16,72.1,0,'hotel','Motor Inn '+(k+1))
   // Stand clear of the low pump island, including the walker's forward sweep.
   enter(5,76,102.73,0,'station','Volt 88',0,1.9)
   break
 case 'summit':
   enter(0,66,110,0,'cafe',style?'Mirage Lookout':'Mistral Lookout')
 }
}

export function blockPlaces(i,j){
 if(!Number.isInteger(i)||!Number.isInteger(j)||i< -n||i>=n||j< -n||j>=n)return []
 const index=(j+n)*2*n+i+n
 const existing=cache.get(index)
 if(existing)return existing
 const name=blockType(i,j),reserved=addressLot(i,j),h=hash(i,j)
 const x0=i*ROAD+half,z0=j*ROAD+half,r=district(x0,z0)
 const turn=name==='core'||reserved||name==='downtown'||name==='suburban'||landmarkType(i,j)?0:(h>>>12)%4
 const c=-dz[turn],s=dx[turn],places=[]
 function enter(slot,u,v,dir,type,label,y,depth=1.35){
   // A quarter turn in Three.js rotates +Z to +X. The heading convention
   // looks toward -Z at zero, so it turns in the opposite direction.
   const a=(dir-turn+4)%4
   const x=x0+c*(u-half)+s*(v-half)-depth*dx[a]
   const z=z0+c*(v-half)-s*(u-half)-depth*dz[a]
   const p={id:100000+index*256+slot,x,z,a:(a===3?-1:a)*quarter,kind:kinds[type],r,name:label,type}
   if(y!==undefined)p.y=y
   if(depth!==1.35)p.depth=depth
   places.push(p)
 }
 if(name==='core')city(i,j,reserved,enter)
 else{
   let style=(h>>>7)%(name==='downtown'?3:2)
   if(name==='beach'||name==='coast')style=+(h%5===3)
   if(name==='summit')style=+(i!==-21)
   if(name==='port'&&reserved)style=1
   if(name==='deco')style=j&1
   buildings(enter,name,style,r)
 }
 // Fixed landmarks are in street coordinates, independent of the rotation
 // of the beach or tower template beneath them. The east wheel's central
 // boarding point doubles as a shop, so use the northern wheel support.
 function fixed(slot,x,z,a,type,name){
   places.push({id:100000+index*256+slot,x,z,a,kind:kinds[type],r,type,name})
 }
 if(i===1&&j===-4)fixed(240,198,-410.15,0,'pier','North Quay Wheel')
 if(i===3&&j===1)fixed(241,410.15,186.5,quarter,'pier','East Bay Wheel')
 if(i===11&&j===-33){
   fixed(242,1458.5,-4275.65,0,'construction','Gantry Works')
   fixed(243,1460.5,-4311.65,0,'construction','Tower Crane')
 }
 // Bound memory even if the atlas visits the entire map.
 if(cache.size>=64)cache.delete(cache.keys().next().value)
 cache.set(index,places)
 return places
}

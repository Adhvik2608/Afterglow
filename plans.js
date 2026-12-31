import layout from './plans.json' with {type:'json'}
import {inRiver,nearRiverRoad} from './river-plan.js'
import {roofLanding} from './roof-landing.js'
export {layout}
const {abs,round,hypot,min,max}=Math
export function floorOf(g){
 if(g.room)return g.floorCode||'G'
 const y=g.walking?g.character.floorY:g.vehicleY
 if(g.lastRoof&&g.walking&&abs(y-g.lastRoof.floor)<1.4&&hypot(g.lastRoof.x-g.x,g.lastRoof.z-g.z)<36)return 'R'
 if(abs(g.x-1716)<10.4&&abs(g.z+4092)<48&&y<4)return 'Tunnel'
 if(inRiver(g.x,g.z)&&nearRiverRoad(g.x,g.z).edge<3&&y>10)return 'Deck'
 return 'Street'
}
export function floorOptions(g,place){
 if(!place||place.outdoor||place.custom||place.kind===6)return []
 const list=['G']
 if(place.waterfront||place.type==='hotel'||place.type==='office'||place.type==='workshop'){
   list.unshift('B1');list.push('L2')
 }
 if(roofLanding(g,place))list.push('R')
 return list
}
// Route over the active collision table on a 25 cm grid only after a goal
// or cell changes. Pick the closest legal approach for a counter or doorway.
const cols=47,rows=65,limit=cols*rows
const xx=i=>i%cols*.25-5.75,zz=i=>Math.floor(i/cols)*.25-4.75
const index=(x,z)=>round((x+5.75)*4)+cols*round((z+4.75)*4)
const queue=new Int16Array(limit),prev=new Int16Array(limit)
export function insideRoute(stage,goal){
 if(!stage||!goal)return []
 const start=index(stage.x,stage.z)
 prev.fill(-2);prev[start]=-1;queue[0]=start
 let n=1,best=start,least=Infinity
 for(let k=0;k<n;k++){
   const i=queue[k],cost=(xx(i)-goal.x)**2+(zz(i)-goal.z)**2
   if(cost<least){best=i;least=cost}
   if(least<.05)break
   for(const delta of [-1,1,-cols,cols]){
     const j=i+delta
     if(j<0||j>=limit||prev[j]!==-2||abs(xx(i)-xx(j))>.26||!stage.legal(xx(j),zz(j)))continue
     queue[n++]=j;prev[j]=i
   }
 }
 const points=[]
 for(let i=best;i>=0;i=prev[i])points.push({x:xx(i),z:zz(i)})
 return points.reverse()
}
export function roomGoal(g){
 const a=g.insideGoal,f=floorOf(g)
 if(!a||!g.room||a.building.id!==g.building?.id)return null
 if(a.floor!==f)return layout.lift
 if(a.where==='stairs')return layout.stairs
 return a.where==='exit'?layout.exit:a.where==='wing'?layout.wing:a.where==='lift'?layout.lift:g.indoorStage.desk
}
export function roomPath(g){
 const stage=g.indoorStage,goal=roomGoal(g)
 if(!goal||!stage)return []
 const key=index(stage.x,stage.z)+':'+stage.visit+':'+goal.x+':'+goal.z
 if(g.pathKey!==key){g.pathKey=key;g.roomPath=insideRoute(stage,goal)}
 return g.roomPath
}

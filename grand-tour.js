import {districtX,districtZ} from './districts.js'
import {regionEntries,makeDirectory,closest} from './addresses.js'
// Six sights per region, selected in alternating quadrants to lead drivers
// off the central avenue. This order doubles as the stable per-save index.
export function itinerary(){
 makeDirectory()
 const route=[],sequence=[12,11,10,5,6,7,2,1,0,3,4,9,8,13,14,19,18,17,16,15,20,21,22,23,24]
 const order=[1,5,0,2,3,4],u=[0,1040,-950,920,-1070,150],v=[0,-890,1070,970,-905,-1120]
 for(const r of sequence){
   for(let k=0;k<6;k++)route.push(closest(r,order[k],districtX(r)+u[k],districtZ(r)+v[k]))
 }
 return route
}
// Shortest driving distance on the road grid between two curbside gates.
// Every address is on a north/south block, halfway between crossings.
export function leg(a,b){
 return Math.abs(Math.round(a.x/132)-Math.round(b.x/132))*132+
 (a.z===b.z&&Math.abs(a.x-b.x)>20?132:Math.abs(a.z-b.z))
}
export function mileage(route){
 let meters=0
 for(let i=1;i<route.length;i++)meters+=leg(route[i-1],route[i])
 return meters
}

// Pure map classification shared by the GPU and Canvas renderers.
import {district,themes,gardenLot,addressLot,LIMIT,ROAD} from './districts.js'
const N=LIMIT/ROAD
export function landmarkType(i,j){
 if(i===-41&&j===-40||i===0&&j===-41||i===39&&j===19)return 'pier'
 if(i===-40&&j===-41||i===-41&&j===-41||i===-1&&j===-40||i===40&&j===19||i===20&&j===-1)return 'strand'
 if(i===19&&j>=-4&&j<=4||i===39&&j>=18&&j<=22)return 'deco'
 if(i===-21&&j===-21||i===-41&&j===39)return 'summit'
 if(i>=-49&&i< -31&&j>=-29&&j<30&&(i+41)%8===0&&(j+1)%9===0)return 'service'
 return ''
}
export function hash(x,z){
 let h=Math.imul(x+57,0x9e3779b9)^Math.imul(z+51,0x5b476635)
 h=Math.imul(h^h>>>16,0x85ebca6b)
 return (h^h>>>15)>>>0
}
// Cache visited cells only. The world registry is immutable during play.
const classified=new Array(4*N*N)
export function blockType(x,z){
 if(x< -N||x>=N||z< -N||z>=N)return 'end'
 const key=(z+N)*2*N+x+N
 return classified[key]??(classified[key]=classify(x,z))
}
function classify(x,z){
 if(x< -N||x>=N||z< -N||z>=N)return 'end'
 if(x>=-3&&x<3&&z>=-3&&z<3)return 'core'
 if(gardenLot(x,z))return 'park'
 const landmark=landmarkType(x,z)
 if(landmark)return landmark
 const v=hash(x,z)%16,area=themes[district(x*ROAD+66,z*ROAD+66)]
 if(!addressLot(x,z)&&v<10){
   if(area==='hills'||area==='canyon')return 'ridge'
   if(area==='beach'||area==='coast')return 'dune'
 }
 if(area==='islands')return addressLot(x,z)||v===0?'coast':v<4?'beach':'bridge'
 if(area==='beach'||area==='coast')return v<4&&!addressLot(x,z)?'bridge':v===4?'suburban':area
 if(area==='downtown')return v===0?'garden':v<3?'suburban':'downtown'
 if(area==='suburban')return v<3?'garden':'suburban'
 if(area==='industrial')return v===0?'port':'industrial'
 if(area==='port')return v<3&&!addressLot(x,z)?'bridge':'port'
 return v===0?'garden':v===1?'suburban':area
}
// Connected walk surfaces for the special coastal lots. Leave the drive
// collider on the road and close the pier edges at their guardrails.
export function promenade(x,z){
 const i=Math.floor(x/132),j=Math.floor(z/132),u=x-i*132,v=z-j*132
 const name=landmarkType(i,j)
 if(name==='pier'){
   if(v>=88)return u>55.5&&u<76.5
   if(v>55&&v<78&&u<25)return true
   if(v<37.7||u<=25||u>=107)return false
   if(Math.abs(u-66)>23&&Math.abs(u-66)<37&&v>=63&&v<74)return false
   return !(Math.abs(Math.abs(u-66)-16)<1.38&&(Math.abs(v-42)<1.3||Math.abs(v-55)<1.3))
 }
 if(name==='strand'){
   if(u>61&&u<75&&v>83&&v<95)return false
   if(v<30&&v>18&&Math.abs(((u+500)%28)-14)<7)return false
   return true
 }
 return false
}

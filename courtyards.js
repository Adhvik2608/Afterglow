// Exterior geometry, walk paths and the overhead view use the same footprints.
// Units are metres in the local 132 m block. No collider lists per building.
import {blockType,hash} from './exterior-grid.js'
import {addressLot} from './districts.js'
const {abs,min,floor,round}=Math
export const villaZ=(row,column,style)=>(row?100:32)+((column*2+style+row)%3-1)*2
export const villaWidth=(i,style)=>9+((i+style)%3)
export const towerWidth=(i,style)=>10+((i+style)%3)
export function courtyard(x,z,margin=.28){
 const i=floor(x/132),j=floor(z/132),u=x-i*132,v=z-j*132
 if(min(u,v,132-u,132-v)<10.78)return 0
 const name=blockType(i,j)
 if(name!=='suburban'&&name!=='downtown')return 0
 if(u<20.8+margin&&abs(v-66)<6.5+margin&&addressLot(i,j))return -1
 const h=hash(i,j)>>>7
 if(name==='suburban'){
   if(abs(u-66)<9+margin&&abs(v-66)<9+margin)return -1
   const col=round((u-32)/34),row=+(v>66),style=h%2
   if(col<0||col>2)return 1
   if(abs(u-32-col*34)<villaWidth(col,style)+1+margin&&abs(v-villaZ(row,col,style))<10+margin)return -1
 }else{
   const col=round((u-34)/32),row=round((v-34)/32)
   if(col<0||col>2||row<0||row>2)return 1
   const half=towerWidth(col+3*row,h%3)+1+margin
   if(abs(u-34-col*32)<half&&abs(v-34-row*32)<half)return -1
 }
 return 1
}

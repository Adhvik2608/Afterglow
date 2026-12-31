// A metre is one world unit. Templates and contacts share a triangle diagonal.
import {inRiver,riverFloor} from './river-plan.js'
import {roadHeight} from './elevation.js'
import {outskirtsHeight} from './outskirts.js'
import {courtyard} from './courtyards.js'
import {blockType,hash} from './exterior-grid.js'
const {sin,cos,floor,abs,max,min}=Math
export const cells=22,step=5
function compute(style,i,j){
 const u=i/cells,v=j/cells
 const envelope=(sin(Math.PI*u)*sin(Math.PI*v))**2
 return .025+envelope*((style<3?12:5)+3*sin(7*u+style)*cos(8*v-style)+2*sin(11*v+u*4+style))
}
const grid=Array.from({length:6},(_,s)=>Float32Array.from({length:529},(_,k)=>compute(s,k%23,floor(k/23))))
export function sample(style,i,j){
 return grid[style][max(0,min(22,i))+23*max(0,min(22,j))]
}
export function terrainAt(x,z){
 const i=floor(x/132),j=floor(z/132),u=x-i*132,v=z-j*132
 if(min(u,v,132-u,132-v)<10.78)return -1
 const name=blockType(i,j)
 return name==='ridge'?hash(i,j)%3:name==='dune'?3+hash(i,j)%3:-1
}
export function heightAt(x,z){
 if(max(abs(x),abs(z))>6600){const h=outskirtsHeight(x,z);return inRiver(x,z)?riverFloor(x,z,h):h}
 if(min(abs(x-132*Math.round(x/132)),abs(z-132*Math.round(z/132)))<10.78)return roadHeight(x,z)
 const s=terrainAt(x,z)
 if(s<0)return courtyard(x,z)>0?.16:0
 const u=max(0,min(22,(x-floor(x/132)*132-11)/5)),v=max(0,min(22,(z-floor(z/132)*132-11)/5))
 const i=min(21,floor(u)),j=min(21,floor(v)),k=i+j*23,h=grid[s],a=u-i,b=v-j
 return h[k]*(1-max(a,b))+h[k+24]*min(a,b)+h[k+1]*max(0,a-b)+h[k+23]*max(0,b-a)
}
export function grade(x,z,dx,dz){
 return (heightAt(x+dx,z+dz)-heightAt(x-dx,z-dz))*.5
}

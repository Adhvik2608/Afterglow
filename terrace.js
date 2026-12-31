import {nearRiverRoad,riverTowers} from './river-plan.js'
import {outskirtsHeight} from './outskirts.js'
const {max,min,abs,sin,cos}=Math,probe={}
 // Sample the actual triangular ground once per visible plot. The local
 // gradients keep the terrace and approach paving on rolling terrain.
 const aprons=new WeakMap()
 export function apron(b,s,c){
   let plan=aprons.get(b)
   if(plan)return plan
   const x=b.x+s*b.d*.5,z=b.z+c*b.d*.5
   const y=(u,v)=>outskirtsHeight(x+c*u+s*v,z-s*u+c*v)-b.y
   const ground=y(0,0),du=(y(6,0)-y(-6,0))/12,dv=(y(0,6)-ground)/6
   const depth=nearRiverRoad(x,z,probe).edge-2.12
   const end=Number.isFinite(depth)?Math.min(16,depth):5
   let lift=0
   for(const u of [-b.w*.5-.25,b.w*.5+.25])for(const v of [0,2.5,5]){
     lift=max(lift,y(u,v)-ground-du*u-dv*v-.047)
   }
   plan={ground:ground+lift,du,dv,end,rise:y(0,end)-ground-lift-dv*5}
   aprons.set(b,plan)
   return plan
 }

export const benchX=(b,m)=>m*min(b.w*.5-1.92,7.53+((b.seed>>>4)%4)*.67)
export const benchDepth=b=>2.73+.28*((b.seed>>>6)%3)
export function terraceProps(X,Z,add){
 for(const b of riverTowers(X,Z,66)){
   const s=sin(b.a),c=cos(b.a)
   const {ground,du,dv,end}=apron(b,s,c)
   if(!(end>5&&abs(ground)<.62))continue
   for(const m of [-1,1]){
     const u=benchX(b,m),v=benchDepth(b),x=b.x+c*u+s*(b.d*.5+v),z=b.z-s*u+c*(b.d*.5+v)
     const y=b.y+ground+du*u+dv*v+.067
     for(let k=-3;k<=3;k++){
       add(x+c*k*.348,z-s*k*.348,y,.295,.524,'wood')
       add(x+c*k*.348-s*.235,z-s*k*.348-c*.235,y,.183,1.003,'wood')
     }
   }
 }
}

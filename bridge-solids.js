import {bankX,bridgeMid,riverJunctions,riverRoads,riverSample} from './river-plan.js'
const {min,max,sin,cos}=Math
const layouts=new WeakMap()
export function bridgeLayout(road){
 if(layouts.has(road))return layouts.get(road)
 const m=bridgeMid(road),j=riverJunctions().filter(p=>p.cross===road.id)
 const edge=road.width*.5+2.05
 function bank(side){
   let s=m
   for(let k=0;k<90;k++){
     const p=riverSample(road,s)
     if((p.x-bankX(p.z,side))*side>=0)break
     s+=4*side
   }
   return s
 }
 const west=bank(-1),east=bank(1),length=east-west
 const start=max(j[1].t+37,west-48),end=min(j[2].t-37,east+48)
 const id=road.id,prism=id===11,arch=id===5||id===8||id===13||id===16
 const suspend=id===14||id===6||id===9||id===12||id===18
 const feet=arch?[west-4,east+4]:[west+length*.206,east-length*.206]
 const layout={edge,west,east,length,start,end,id,prism,arch,suspend,feet}
 layouts.set(road,layout);return layout
}
export function bridgeSolids(X,Z,walls){
 for(const road of riverRoads()){
   if(!road.bridge)continue
   const m=riverSample(road,bridgeMid(road))
   if((X-m.x)**2+(Z-m.z)**2>480**2)continue
   const {edge,start,end,arch,feet}=bridgeLayout(road)
   for(const sign of [-1,1]){
     for(const base of feet){
       const p=riverSample(road,base,sign*(edge-2.1))
       walls.box(p.x,p.z,sin(p.a),cos(p.a),2.26,2.12,-2.4,p.y-1.48)
       walls.box(p.x,p.z,sin(p.a),cos(p.a),3.23,3.23,-.93,.81)
       const q=riverSample(road,base,sign*(edge+(arch?1.47:1.24)))
       walls.box(q.x,q.z,sin(q.a),cos(q.a),arch?1.12:1.57,arch?1.24:1.74,q.y-1.8,q.y+(arch?3:10))
     }
     const count=Math.ceil((end-start)/6.2)
     let p=riverSample(road,start,sign*edge)
     for(let i=1;i<=count;i++){
       const q=riverSample(road,start+(end-start)*i/count,sign*edge)
       walls.add(p.x,p.z,q.x,q.z,min(p.y,q.y)-.12,max(p.y,q.y)+1.04)
       p=q
     }
   }
 }
}

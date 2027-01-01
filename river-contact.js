import {riverFloor,riverTowers,nearRiverRoad,riverRoads,riverSample} from './river-plan.js'
const {floor,sin,cos,abs,min,max}=Math
const roadHit={},plane={}
let binX,binZ,nearby
// Continuous sweep against the four walls, in the building's own frame.
// Roof support stays available above the climb height and through LOD changes.
export function riverContact(hit,x,z,dx,dz){
 const ground=hit.floor
 hit.floor=riverFloor(x,z,ground,hit.y)
 hit.top=hit.floor
 const q=nearRiverRoad(x,z,roadHit)
 if(q.edge<=2.2){
   const deck=q.y+(q.edge>0?.135:0)
   if(deck>hit.floor+.5){hit.above=deck-.48;hit.top=deck}
   if(riverRoads()[q.id].bridge&&x<9350&&q.y-ground>1&&hit.y>=q.y-.6&&q.edge>-.4){
     const r=riverRoads()[q.id],p=riverSample(r,q.s,0,plane),u=cos(p.a),v=sin(p.a)
     const side=(x-p.x)*u+(z-p.z)*v>0?1:-1
     const step=(dx*u+dz*v)*side,rel=q.edge-2.05
     if(abs(rel)<.11)hit.support(q.y+1.02)
     if(step*rel<0&&abs(step)>=abs(rel))hit.barrier(q.y+1.02,-rel/step,-u*side*Math.sign(step),-v*side*Math.sign(step))
   }
 }
 const i=floor(x/32),j=floor(z/32)
 if(i!==binX||j!==binZ){
   binX=i;binZ=j;nearby=riverTowers(i*32+16,j*32+16,64)
 }
 for(const t of nearby){
   const cx=x-t.x,cz=z-t.z
   if(abs(cx)>35||abs(cz)>35)continue
   const c=cos(t.a),s=sin(t.a),u=cx*c-cz*s,v=cx*s+cz*c
   const w=t.w/2,d=t.d/2,h=t.y+t.h
   if(abs(u)<=w&&abs(v)<=d){hit.support(h);continue}
   if(!(dx||dz)||hit.y>=h)continue
   const du=dx*c-dz*s,dv=dx*s+dz*c
   if(u*du<0&&abs(u)>w){
     const side=Math.sign(u),a=(side*w-u)/du
     if(a<=1&&abs(v+a*dv)<=d)hit.barrier(h,a,side*c,-side*s)
   }
   if(v*dv<0&&abs(v)>d){
     const side=Math.sign(v),a=(side*d-v)/dv
     if(a<=1&&abs(u+a*du)<=w)hit.barrier(h,a,side*s,side*c)
   }
 }
}

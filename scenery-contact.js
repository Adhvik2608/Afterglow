// Continuous contact of an oriented vehicle footprint with round static props.
// The closest point may be a bumper, a door or a corner. Advance to the
// tangent plane of the rounded rectangle, then re-evaluate the normal.
const {abs,min,max,hypot,exp}=Math
const bound=(a,b)=>max(-b,min(b,a))
export function sweepProps(out,list,x,z,y,dx,dz,s,c,L,W){
 const df=s*dx-c*dz,dr=c*dx+s*dz
 let best=Infinity
 for(const p of list){
   const u=p.x-x,v=p.z-z
   if(y>p.y+p.h-.08||y+1.28<p.y||abs(u)>L+W+p.r+abs(dx)||abs(v)>L+W+p.r+abs(dz))continue
   const f=u*s-v*c,r=u*c+v*s
   let t=0
   for(let k=0;k<8&&t<=1&&t<best;k++){
     const a=f-df*t,b=r-dr*t
     let i=a-bound(a,L),j=b-bound(b,W),d=hypot(i,j)
     if(d<1e-8){
       // An initial overlap can occur during a pivot. Permit withdrawal.
       if(L-abs(a)<W-abs(b)){i=Math.sign(a);j=0}
       else{i=0;j=Math.sign(b)}
     }else{i/=d;j/=d}
     const rate=i*df+j*dr
     if(rate<=1e-8)break
     if(d>p.r+1e-6){t+=(d-p.r)/rate;continue}
     best=t
     out.t=t;out.type=p.type;out.nx=-s*i-c*j;out.nz=c*i-s*j
     out.x=p.x+p.r*out.nx;out.z=p.z+p.r*out.nz
     break
   }
 }
 return best<Infinity
}
// Plants oppose motion at the point of contact. An offset impulse pulls
// the nose towards the bush. The effective mass includes yaw inertia, so
// dense borders cannot reverse a car, spin it up indefinitely or trap it.
export function brushStep(g,list,x,z,y,s,c,L,W,dt){
 if(!list.length||dt<=0)return
 const m=g.vehicle.mass||1500,I=g.inertia||m*(L*L+W*W)/3
 let depth=0,F=0,R=0,n=0,top=0
 for(const p of list){
   const u=p.x-x,v=p.z-z
   if(abs(u)>5||abs(v)>5||y+.11>p.y+p.h||y+1.15<p.y)continue
   const f=u*s-v*c,r=u*c+v*s,a=bound(f,L),b=bound(r,W)
   const w=(1-hypot(f-a,r-b)/p.r)*min(1,(p.y+p.h-y)*1.36)
   if(w<=0)continue
   const k=w*w*(3-2*w)*(g.shared?.props?.resistance(p)??1)
   depth+=k;F+=k*a;R+=k*b;top+=k*(p.y+p.h);n++
 }
 if(!n)return
 F/=depth;R/=depth;top/=depth
 const yaw=g.yawRate||0,vf=(g.speed||0)-yaw*R,vr=(g.slide||0)+yaw*F,speed=hypot(vf,vr)
 if(speed<.15)return
 const f=vf/speed,r=vr/speed,lever=F*r-R*f
 const density=1-exp(-1.28*depth)
 const inv=1/m+lever*lever/I
 const resistance=(145+29*speed)*density*(W<.5?.44:1)
 const impulse=speed*(1-exp(-dt*resistance*inv))/inv
 g.speed-=f*impulse/m;g.slide=(g.slide||0)-r*impulse/m;g.v=abs(g.speed)
 g.yawRate=yaw-lever*impulse/I
 const e=g.foliage??={}
 e.time=g.time??0;e.strength=min(1,speed*.061)*density
 e.x=x+s*F+c*R;e.z=z-c*F+s*R;e.y=min(top,y+.92)
 e.vx=f*s+r*c;e.vz=r*s-f*c;e.side=R
 g.shared?.props?.brush(e)
 g.roadShock=max(g.roadShock||0,.26*e.strength)
 g.shake=max(g.shake||0,.17*e.strength)
}
// A sharp, short rise beneath one tire transfers some horizontal energy
// into its unsprung mass. Continuous grades and ramp faces remain smooth.
export function wheelStep(g,i,rise,dt){
 if(rise<.065||rise>.355||!(dt>0))return
 const speed=Math.abs(g.speed||0)
 if(speed<1.15)return
 const side=i%2?1:-1,bike=g.vehicle.shape==='bike'
 const rate=min(1,(rise-.06)/.13)*min(1,speed/12)
 const v=rate*min(1.35,.047*speed+rise*1.5)
 const dv=v*(bike?.036:.083),sign=Math.sign(g.speed)
 g.speed-=sign*dv;g.v=abs(g.speed)
 if(!bike)g.yawRate=(g.yawRate||0)+side*sign*dv*.5*g.vehicle.track*g.vehicle.mass/g.inertia
 if(g.hubRate)g.hubRate[i]=Math.min(3,g.hubRate[i]+v)
 g.roadShock=max(g.roadShock||0,rate*.86)
 g.shake=max(g.shake||0,rate*.29)
}


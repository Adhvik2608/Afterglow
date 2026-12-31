// Compact local wall segments shared by the car, walker and camera.
// A segment is clipped against the complete moving rectangle in its
// longitudinal, lateral and face-normal axes (continuous SAT).
const {min,max,abs,hypot}=Math
export function collectWalls(X,Z){
 const list=[]
 function add(x,z,u,v,lo,hi){
   const dx=u-x,dz=v-z,l=hypot(dx,dz)
   if(l<.001||hi-lo<.12)return
   const t=min(1,max(0,((X-x)*dx+(Z-z)*dz)/(l*l)))
   if((x+dx*t-X)**2+(z+dz*t-Z)**2>21*21)return
   list.push({x,z,u,v,lo,hi,nx:-dz/l,nz:dx/l,
     left:min(x,u),right:max(x,u),near:min(z,v),far:max(z,v)})
 }
 function box(x,z,s,c,w,d,lo,hi){
   const a=c*w,b=-s*w,i=s*d,j=c*d
   add(x-a-i,z-b-j,x+a-i,z+b-j,lo,hi)
   add(x-a+i,z-b+j,x+a+i,z+b+j,lo,hi)
   add(x-a-i,z-b-j,x-a+i,z-b+j,lo,hi)
   add(x+a-i,z+b-j,x+a+i,z+b+j,lo,hi)
 }
 return {list,add,box}
}
export function sweepWalls(out,walls,x,z,y,dx,dz,s,c,L,W,head=1.34,step=.43,ramp=null){
 let first=Infinity
 const span=L+W+abs(dx)+abs(dz)
 for(const p of walls){
   if(p.hi<=y+step||p.lo>=y+head||x+span<p.left||x-span>p.right||z+span<p.near||z-span>p.far)continue
   // The launch lip supports the front axle from above. Keep the same
   // vertical face solid to a vehicle approaching from below or behind.
   if(ramp&&dx>0&&abs(p.x-ramp.end)<.01&&abs(p.u-ramp.end)<.01&&
       abs(p.hi-ramp.height)<.01&&abs(y-ramp.height)<.69)continue
   const ax=p.x-x,az=p.z-z,bx=p.u-x,bz=p.v-z
   let enter=-Infinity,leave=Infinity,nx=0,nz=0
   for(let k=0;k<3;k++){
     const i=k===0?p.nx:k===1?s:c,j=k===0?p.nz:k===1?-c:s
     const rad=k===1?L:k===2?W:abs(i*s-j*c)*L+abs(i*c+j*s)*W
     const a=ax*i+az*j,b=bx*i+bz*j,v=dx*i+dz*j
     const lo=min(a,b)-rad,hi=max(a,b)+rad
     if(abs(v)<1e-10){
       if(lo>=-1e-8||hi<=1e-8){leave=-Infinity;break}
       continue
     }
     const t=(v>0?lo:hi)/v
     if(t>enter+1e-9){enter=t;nx=v>0?-i:i;nz=v>0?-j:j}
     leave=min(leave,(v>0?hi:lo)/v)
     if(leave<enter)break
   }
   if(enter>leave||leave<0||enter>1||enter>=first||!Number.isFinite(enter))continue
   // If steering just swung an end into a surface, allow extraction
   // and sliding, but never drive deeper into the nearer half-space.
   if(enter<0){
     const signed=ax*p.nx+az*p.nz
     if(signed*(dx*p.nx+dz*p.nz)<=0||-enter>leave)continue
     nx=-Math.sign(signed)*p.nx;nz=-Math.sign(signed)*p.nz
     enter=0
   }
   first=enter
   const cx=x+dx*enter,cz=z+dz*enter
   const f=nx*s-nz*c,r=nx*c+nz*s
   const front=abs(f)<.018?0:-Math.sign(f)*L,right=abs(r)<.018?0:-Math.sign(r)*W
   const tx=cx+s*front+c*right,tz=cz-c*front+s*right
   const u=p.u-p.x,v=p.v-p.z,t=max(0,min(1,((tx-p.x)*u+(tz-p.z)*v)/(u*u+v*v)))
   out.t=first;out.nx=nx;out.nz=nz;out.x=p.x+t*u;out.z=p.z+t*v;out.top=p.hi
 }
 return first<Infinity
}

// Time of contact for a sphere moving along a 3D sightline or a horizontal
// capsule sweep. Include rounded segment ends and the camera's vertical span.
export function castSolids(hit,cache,x,z,y,dx,dz,dy,r,head,step,props=true){
 let first=Infinity
 const speed=dx*dx+dz*dz
 if(speed<1e-12)return false
 const length=Math.sqrt(speed)+r
 function touch(t,nx,nz,lo,hi){
   if(t<0||t>1||t>=first||hi<=y+dy*t+step||lo>=y+dy*t+head)return
   first=t;hit.t=t;hit.nx=nx;hit.nz=nz;hit.top=hi
 }
 function end(u,v,radius,lo,hi){
   const a=x-u,b=z-v,bias=a*dx+b*dz
   if(bias>=0)return
   const disc=bias*bias-speed*(a*a+b*b-radius*radius)
   if(disc<=0)return
   const t=max(0,(-bias-Math.sqrt(disc))/speed)
   if(t>=first||t>1)return
   const i=a+dx*t,j=b+dz*t,k=hypot(i,j)||1
   touch(t,i/k,j/k,lo,hi)
 }
 for(const p of cache.walls||[]){
   if(x+length<p.left||x-length>p.right||z+length<p.near||z-length>p.far)continue
   const d=(x-p.x)*p.nx+(z-p.z)*p.nz,v=dx*p.nx+dz*p.nz
   if(d*v<0){
     const t=max(0,(abs(d)-r)/abs(v)),u=x+dx*t,w=z+dz*t
     if((u-p.x)*(p.u-p.x)+(w-p.z)*(p.v-p.z)>=0&&(u-p.u)*(p.u-p.x)+(w-p.v)*(p.v-p.z)<=0)
       touch(t,Math.sign(d)*p.nx,Math.sign(d)*p.nz,p.lo,p.hi)
   }
   end(p.x,p.z,r,p.lo,p.hi);end(p.u,p.v,r,p.lo,p.hi)
 }
 if(props)for(const p of cache.rigid)end(p.x,p.z,r+p.r,p.y,p.y+p.h)
 return first<Infinity
}

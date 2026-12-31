// A swept vertical capsule against the same nearby solid props as cars.
// Clip only inward travel, then sweep the remainder again for corners.
export function footProps(out,list,x,z,feet,dx,dz,head=1.62){
 const radius=.305
 for(let pass=0;pass<4;pass++){
   const speed2=dx*dx+dz*dz
   if(speed2<1e-12)break
   let t=1,nx=0,nz=0
   for(const p of list){
     const a=x-p.x,b=z-p.z,r=p.r+radius
     if(feet>=p.y+p.h-.025||feet+head<p.y||Math.abs(a)>r+Math.abs(dx)||Math.abs(b)>r+Math.abs(dz))continue
     const dot=a*dx+b*dz
     if(dot>=0)continue
     const disc=dot*dot-speed2*(a*a+b*b-r*r)
     if(disc<=0)continue
     const k=Math.max(0,(-dot-Math.sqrt(disc))/speed2)
     if(k>=t)continue
     t=k;nx=a+k*dx;nz=b+k*dz
   }
   x+=dx*t;z+=dz*t
   if(t===1)break
   const project=(nx*dx+nz*dz)/Math.max(1e-10,nx*nx+nz*nz)
   dx=(dx-project*nx)*(1-t);dz=(dz-project*nz)*(1-t)
 }
 out.x=x;out.z=z
}
export function propFloor(list,x,z,feet,base){
 for(const p of list){
   const y=p.y+p.h
   if(y>base&&feet>=y-.025&&(x-p.x)**2+(z-p.z)**2<(p.r+.095)**2)base=y
 }
 return base
}

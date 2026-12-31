// Shared 3 m lattice. Crossings and verges flatten to meet the city kits.
const {abs,max,min,sin,floor,round}=Math
function smooth(lo,hi,x){
 const u=min(1,max(0,(x-lo)/(hi-lo)));return u*u*(3-2*u)
}
export const gravel=(x,z)=>x>1443&&x<1452&&z< -4248&&z> -4335
function node(x,z){
 if(gravel(x,z))return .045+.043*sin(.63*x+.71*z)
 const r=max(abs(x),abs(z))
 if(r<=412||r>=6600||x>=1300&&x<=2132&&z>=-4510&&z<=-3940)return 0
 const a=abs(x-round(x/132)*132),b=abs(z-round(z/132)*132)
 const f=smooth(412,540,r)*(1-smooth(6540,6600,r))*smooth(12,37,max(a,b))*(1-smooth(4,11,min(a,b)))
 return f*(.64*sin(x*.031+z*.041)+.21*sin(z*.079-x*.072)+.038*sin(x*.69+z*.83))
}
export function roadHeight(x,z){
 const i=floor(x/3)*3,j=floor(z/3)*3,u=(x-i)/3,v=(z-j)/3
 return node(i,j)*(1-max(u,v))+node(i+3,j+3)*min(u,v)+(u>v?node(i+3,j)*(u-v):node(i,j+3)*(v-u))
}
export const roadGLSL=`
float roadY(vec2 p) {
 if(p.x>1443.&&p.x<1452.&&p.y< -4248.&&p.y> -4335.)return .045+.043*sin(.63*p.x+.71*p.y);
 float r=max(abs(p.x),abs(p.y));
 if (r<=412.||r>=6600.||(p.x>=1300.&&p.x<=2132.&&p.y>=-4510.&&p.y<=-3940.)) return 0.;
 vec2 d=abs(mod(p+66.,132.)-66.);
 float f=smoothstep(412.,540.,r)*(1.-smoothstep(6540.,6600.,r))*smoothstep(12.,37.,max(d.x,d.y))*(1.-smoothstep(4.,11.,min(d.x,d.y)));
 return f*(.64*sin(p.x*.031+p.y*.041)+.21*sin(p.y*.079-p.x*.072)+.038*sin(p.x*.69+p.y*.83));
}`

// Millimetres in bind space, before pose, build or stature changes. Detail
// decays with the pixel footprint, including the hair fibres and stubble.
export const complexionGLSL=`
uniform vec4 shape,motion;
uniform float visor;
float oval(vec2 uv,vec2 size){
  vec2 q=uv/size;
  return exp2(-1.45*dot(q,q));
}
float speckle(vec2 p){
  vec2 i=floor(p),f=fract(p);
  f=f*f*(3.-2.*f);
  vec3 a=vec3(i,3.);
  return mix(mix(grain(a),grain(a+vec3(1,0,0)),f.x),
    mix(grain(a+vec3(0,1,0)),grain(a+vec3(1,1,0)),f.x),f.y)-.5;
}
void complexion(inout vec3 base,inout float shine,inout float exponent,vec3 at,float density,float ink,float beard){
  vec3 p=at*1000.;
  float x=abs(p.x),y=p.y;
  vec2 pos=vec2(x,y);
  float front=smoothstep(22.,64.,-p.z);
  float detail=1.-smoothstep(.65,2.7,density);
  float pores=grain(p*1.45)-.5;
  float mottle=speckle(p.xy*.126+p.z*.04)+.51*speckle(p.xy*.33);
  if(ink==10.||ink==19.){
    float lip=sin(p.x*3.75+.43*p.y+5.*mottle);
    base*=mix(vec3(.93,.75,.68),vec3(1.,.94,.92),shape.x);
    base*=.94+(.083*lip+.11*pores)*detail+.055*mottle;
    exponent=43.;shine=ink==10.?.022:.071;
    return;
  }
  float flush=oval(pos-vec2(44.,-24.),vec2(25.,19.))+.71*oval(pos-vec2(1.,-35.),vec2(14.,10.));
  float socket=oval(pos-vec2(32.,1.),vec2(23.,13.));
  float brow=oval(pos-vec2(29.,12.),vec2(27.,6.));
  float trough=oval(pos-vec2(27.,-11.+.012*(x-33.)*(x-33.)),vec2(15.,3.6));
  float philtrum=oval(pos-vec2(0.,-52.),vec2(2.8,7.4));
  float arch=oval(pos-vec2(13.,-46.),vec2(12.,4.6));
  float crease=oval(pos-vec2(17.+.53*max(0.,-y-41.),-54.),vec2(2.2,14.5));
  float beardMask=smoothstep(-.8,.8,mottle+.62)*beard;
  float wisps=oval(pos-vec2(11.,-57.6+.014*(x-11.)*(x-11.)),vec2(14.,4.))*shape.w;
  float shave=max(wisps*.96,beardMask*smoothstep(43.,75.,-y+16.*smoothstep(31.,53.,x)));
  float freckle=smoothstep(.34,.5,speckle(p.xy*.64))*(.6+.4*sin(p.y*.74));
  vec3 melanin=vec3(1.)+vec3(.048,-.041,-.025)*flush;
  melanin*=1.-(vec3(.18,.245,.24)*socket+.16*brow+.105*trough+.09*philtrum+.36*arch+.14*crease);
  melanin*=1.-.135*oval(pos-vec2(0.,-76.),vec2(22.,6.));
  melanin*=1.-.18*smoothstep(26.,63.,y);
  melanin*=1.+.094*mottle+detail*(.14*pores-.21*freckle*flush);
  melanin*=1.-shave*(vec3(.53,.49,.37)+detail*.34*pores);
  base*=mix(vec3(1.),melanin,front);
  shine*=1.+front*(.67*flush+.5*mottle-.72*shave+.55*pores*detail);
  exponent=27.+14.*front;
}
// A radial iris underneath the upper lid. The highlight is tied to the
// cornea, so it stays on the eye when the driver looks to the side.
vec3 cornea(vec3 at,vec3 view,vec3 lighting){
  vec2 p=at.xy*1000.;
  p.x-=sign(p.x)*31.8;
  float upper=smoothstep(.3,4.3,p.y+p.x*p.x*.016+motion.x*7.6);
  vec2 uv=(p-vec2(motion.y*1000.,-.05))/5.69;
  float r=length(uv),a=atan(uv.y,uv.x);
  vec3 iris=mix(vec3(.12,.15,.104),vec3(.121,.053,.025),smoothstep(-.5,.5,shape.z));
  float fibre=sin(a*32.+sin(a*14.)+r*3.)*.32+.17*sin(a*71.-r*4.);
  iris*=.78+fibre-.5*uv.y;
  iris*=1.-.83*smoothstep(.72,1.,r);
  iris=mix(vec3(.003,.002,.002),iris,smoothstep(.46,.57,r));
  vec3 white=vec3(.53,.485,.437)*(1.-.62*smoothstep(6.,15.,abs(p.x)));
  vec3 color=mix(iris,white,smoothstep(.947,1.06,r));
  color*=(.14+.73*lighting)*(1.-.79*upper);
  vec2 gleam=p+vec2(1.65,-1.3)-view.xy*.84;
  color+=vec3(.97,1.,1.1)*(.56*oval(gleam,vec2(.82,.68))+.14*oval(gleam-vec2(1.46,0.),vec2(.39,.6))+.055*oval(gleam-vec2(3.6,-3.),vec2(2.,.66)));
  return color;
}
`

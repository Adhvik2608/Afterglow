import * as T from 'three'
// Small trilinear film transform in linear light. Cool toe, warm shoulder.
export function filmTable(){
 const n=16,b=new Uint8Array(n*n*n*4)
 let i=0
 function curve(c,l,tint){
  const x=Math.max(0,((c-l)*1.088+l)*tint*1.11-.0015)
  return Math.round(255*Math.min(1,x/(1+.119*x)))
 }
 for(let z=0;z<n;z++)for(let y=0;y<n;y++)for(let x=0;x<n;x++){
   const r=x/15,g=y/15,a=z/15,l=.2126*r+.7152*g+.0722*a,k=Math.min(1,l*2.35)
   b[i++]=curve(r,l,.899+k*.19);b[i++]=curve(g,l,1.008)
   b[i++]=curve(a,l,1.09-.154*k);b[i++]=255
 }
 const table=new T.Data3DTexture(b,n,n,n)
 table.minFilter=table.magFilter=T.LinearFilter
 table.needsUpdate=true
 return table
}
export const shader=/* glsl */`
varying vec2 coord;
uniform sampler2D frame,spark,incoming;
uniform float handoff;
uniform highp sampler3D film;
uniform float light,jet,grade,clarity,visor,clockTime,velocity,aspect;
uniform vec2 pixel,texel;
vec3 sharpen(vec2 uv,vec3 c){
 vec3 a=texture2D(frame,uv+vec2(texel.x,0.)).rgb;
 vec3 b=texture2D(frame,uv-vec2(texel.x,0.)).rgb;
 vec3 d=texture2D(frame,uv+vec2(0.,texel.y)).rgb;
 vec3 e=texture2D(frame,uv-vec2(0.,texel.y)).rgb;
 vec3 lo=min(c,min(min(a,b),min(d,e)));
 vec3 hi=max(c,max(max(a,b),max(d,e)));
 vec3 gain=sqrt(clamp(min(lo,1.-hi)/max(hi,vec3(.001)),0.,1.));
 return max(vec3(0.),c+(c-(a+b+d+e)*.25)*(.18+.6*gain)*clarity);
}
vec3 bead(vec2 p){
 // Lens-space radial flow. Refraction is confined to the visor perimeter.
 vec2 grid=p*vec2(aspect,1.)*27.;
 vec2 cell=floor(grid);
 vec3 h=fract(vec3(cell.xyx)*vec3(.1031,.1030,.0973));
 h+=dot(h,h.yzx+33.33);
 h=fract((h.xxy+h.yzz)*h.zyx);
 vec2 d=fract(grid)-.5+(h.xy-.5)*.58;
 float age=fract(h.z+clockTime*(.17+.28*h.x+.3*velocity));
 d.y+=.16-.34*age*age;
 d.y*=.91-.32*velocity;
 float r=(.03+.135*h.y*h.y)*smoothstep(0.,.16,age)*(1.-smoothstep(.73,1.,age));
 float f=length(d)/max(.001,r);
 return vec3(d*(1.-smoothstep(.67,1.,f)),smoothstep(.48,.82,f)*(1.-smoothstep(.82,1.08,f))*max(0.,d.y*7.+.16));
}
void main(){
 vec2 d=coord-.5;float a=dot(d,d);
 vec2 uv=coord;float highlight=0.;
 #ifdef VESPER_VISOR
 if(visor>.5&&a>.061){
  vec3 drop=bead(coord)*smoothstep(.061,.215,a);
  uv-=drop.xy*.093;
  highlight=drop.z*.24;
 }
 #endif
 vec3 c=texture2D(frame,uv).rgb;
 #ifdef VESPER_SHARP
 if(clarity>.01)c=sharpen(uv,c);
 #endif
 // Preserve a single, legible car at the centre. Let the track and
 // grandstands dissolve over a longer interval than the subject.
 if(handoff>0.){
   float window=mix(.18,.50,smoothstep(.04,.32,a));
   float t=smoothstep(.5-window,.5+window,handoff);
   c=mix(c,texture2D(incoming,uv).rgb,t);
 }
 if(jet>.08&&a>.04){
   vec2 v=d*(a*.054)*jet;
   vec3 tail=texture2D(frame,uv-v).rgb+texture2D(frame,uv-v*2.).rgb+texture2D(frame,uv-v*3.).rgb;
   c=mix(c,tail/3.,smoothstep(.04,.4,a)*jet*.72);
 }
 #ifdef VESPER_BLOOM
 if(light>.5){
   vec2 s=pixel*vec2(1.4,1.),b=vec2(s.x,-s.y);
   vec3 small=texture2D(spark,uv).rgb;
   vec3 wide=(texture2D(spark,uv+s).rgb+texture2D(spark,uv-s).rgb+
              texture2D(spark,uv+b).rgb+texture2D(spark,uv-b).rgb)*.25;
   vec2 h=vec2(pixel.x*3.6,0.);
   vec3 flare=(texture2D(spark,uv+h).rgb+texture2D(spark,uv-h).rgb)*.5;
   c+=small*.103+wide*.228+flare*vec3(.034,.052,.072);
 }
 #endif
 #ifdef VESPER_FILM
 if(grade>.5)c=texture(film,clamp(c,0.,1.)*.9375+.03125).rgb;
 #endif
 c*=1.035-a*.38;
 c+=vec3(.012,.13,.22)*a*jet+vec3(.84,.93,1.)*highlight;
 gl_FragColor=vec4(c,1.);
 #include <colorspace_fragment>
}`

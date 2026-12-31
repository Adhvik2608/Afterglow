// Close-range detail in bone-local metres. Filtering by pixel footprint
// prevents moving fabrics from shimmering at normal gameplay distances.
export const garmentGLSL=`
void tailor(inout vec3 base,inout float sheen,inout float sharpness,vec4 at,float ink,float nearDetail,float pixel){
  vec3 p=at.xyz;
  float joint=at.w;
  if(abs(joint-1.)<.5||ink>15.)return;
  bool leather=ink==7.;
  bool twill=ink==3.||ink==4.||ink==14.;
  bool torso=joint<.5;
  float foot=float(joint>9.5&&joint<11.5);
  float arm=float(joint>1.5&&joint<5.5);
  float leg=float(joint>5.5&&joint<9.5);
  float width=abs(p.x);
  float u=p.x+.72*p.z;
  float warp=1.-smoothstep(.00095,.0038,pixel);
  float relief=1.-smoothstep(.002,.013,pixel);
  float hem=torso ? 1.-smoothstep(.08,.222,p.y):0.;
  float elbow=arm*(joint<3.5?1.-smoothstep(.02,.126,abs(p.y+.264)):1.-smoothstep(.02,.084,abs(p.y+.192)));
  float knee=leg*(1.-smoothstep(.04,.133,abs(p.y+.356)));
  float pull=hem+elbow+knee;
  float phase=p.y*157.+width*41.+p.z*18.+1.7*sin(p.x*32.+p.z*11.+p.y*18.);
  float ridge=sin(phase)+.35*cos(phase*1.94);
  float bias=torso?smoothstep(.047,.182,width)*(1.-smoothstep(.29,.421,p.y)):.22;
  float compression=sin(p.y*66.+32.*width+25.*p.z+.63*sin(p.y*19.));
  float nap=grain(p*531.)-.5;
  float weave=sin(u*1422.+p.y*471.)*sin(p.y*1761.);
  float fibre=twill?sin((u-p.y)*1425.)*.48+weave*.28:weave*.46;
  float mark=(nap*.205+fibre*.13)*warp;
  // Raised cuffs have a separate rib knit. Smooth leather takes a
  // narrower highlight and has no woven thread crossings.
  if(leather){
    float cuff=arm*smoothstep(.21,.246,-p.y);
    mark=nap*.125*warp+.093*cuff*warp*cos(u*1837.);
    sheen+=.035;sharpness=36.;
  }else{
    sheen+=twill?.012:.005;
    sharpness=twill?26.:15.;
  }
  float stress=pull*(ridge*.078-.031)+bias*.065*compression;
  base*=1.+nearDetail*(mark+relief*stress);
  sheen+=nearDetail*(pull*.007+warp*nap*.004);
  if(torso&&ink==0.){
    float placket=1.-smoothstep(.006,.019,width);
    base*=1.-.23*placket*(1.-smoothstep(-.11,-.083,p.z));
  }
  if(foot>.5&&ink==6.)base*=.78+.22*smoothstep(-.069,-.039,p.y);
}
void handFinish(inout vec3 base,inout float sheen,vec4 at,float nearDetail,float pixel){
  vec3 p=at.xyz;
  float hand=smoothstep(.258,.323,-p.y);
  float knuckle=1.-smoothstep(.005,.027,abs(p.y+.35-.13*p.z));
  float tip=smoothstep(.384,.43,-p.y);
  float printMask=1.-smoothstep(.0004,.0018,pixel);
  float warm=nearDetail*(.5*knuckle+.54*tip);
  base*=vec3(1.+.085*warm,1.-.112*warm,1.-.13*warm);
  base*=1.+printMask*(grain(p*1240.)-.5)*.066*hand;
  sheen+=.008*hand;
}
`

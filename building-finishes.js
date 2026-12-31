// Building finishes are baked into the shared day/night atlas before either
// street mesh is uploaded. Store reflectance in the otherwise opaque window
// alpha channel. The darkest mask is .61, above both street alpha tests.
import {seeded} from './circuit.js'

export function glaze(c,x,y,w,h,strength=.34){
 c.globalCompositeOperation='destination-out'
 c.fillStyle='rgba(0,0,0,'+strength+')';c.fillRect(x,y,w,h)
 c.globalCompositeOperation='source-over'
}
function finishGlass(map){
 if(map.userData.glazed)return
 map.userData.glazed=true
 const c=map.image.getContext('2d'),r=seeded(50182)
 function paint(x,y,w,h,col){c.fillStyle=col;c.fillRect(x,y,w,h)}
 function shade(x,y,w,h,from,to){
   const g=c.createLinearGradient(0,y,0,y+h)
   g.addColorStop(0,from);g.addColorStop(1,to);paint(x,y,w,h,g)
 }
 c.save()
 for(let i=0;i<4;i++){
   const nx=i%2?8:12,ny=i===2?16:8,bw=512/nx,bh=512/ny
   c.setTransform(1,0,0,1,i*512,0)
   for(let j=0;j<ny;j++)for(let k=0;k<nx;k++){
     const x=bw*k+2,y=bh*j+3,w=bw-4,h=bh*(i%2?.67:.81)
     // Different floors have roller blinds, drapes or office furniture.
     const style=r()
     if(style<.24){
       const stop=3+h*(.17+.51*r())
       shade(x,y,w,stop,'#17233271','#b8bcba59')
       for(let t=3;t<stop;t+=3.5)paint(x,y+t,w,.85,'#1a263dab')
       paint(x,y+stop,w,1.4,'#191d2c')
     }else if(style<.46){
       const side=3+r()*w*.2
       for(let t=0;t<side;t+=3){
         paint(x+t,y,2,h,'#c2bbae37');paint(x+w-t-2,y,2,h,'#e7cea636')
       }
     }else if(style<.78){
       const b=x+3+r()*w*.4
       paint(b,y+h*.73,w*.43,h*.19,'#0c1623d9')
       paint(b+w*.3,y+h*.54,w*.25,h*.13,'#111f32da')
       paint(b+w*.39,y+h*.63,1.5,h*.14,'#0e1e2c')
     }
     shade(x,y,w,h*.32,'#08142299','#07142600')
     shade(x,y+h*.64,w,h*.36,'#03132600','#0a122686')
     glaze(c,x,y,w,h,.27+.12*r())
     paint(x-1,y-2,w+2,1,'#b1d5f982')
     paint(x+w*.5,y,1.5,h,'#101d31')
     paint(x+w*.5+1.5,y,.7,h,'#8aa5bcbe')
     paint(x,y+h,w,1.45,'#070e1f')
     paint(x,y+h+1.5,w,.85,'#a2bed99a')
     if(i!==1)paint(x-1.6,y-1,.92,bh,'#7594b387')
   }
   // A deeper soffit, floor joints, metal channels and the lobby door pulls.
   shade(0,528,512,23,'#040c1dbd','#030c1400')
   shade(0,652,512,22,'#050a1600','#1315239c')
   for(let k=0;k<6;k++){
     const x=k*86+3
     glaze(c,x,528,79,146,.28+r()*.065)
     paint(x,528,1.5,146,'#93bbc966')
     paint(x+1.5,528,4,146,'#14223452')
     paint(x,590,79,2,'#112134dc');paint(x,592,79,1,'#92bbcff0')
     if(k===2||k===3){
       const a=x+(k===2?71:6)
       paint(a,612,3,37,'#1c2131');paint(a,612,1.4,37,'#ffdda7')
     }
     shade(x,678,79,11,'#91acb537','#040e1500')
     paint(x+77,678,2,22,'#070f22')
   }
   paint(0,518,512,1.5,'#a7e2ff93')
 }
 c.restore()
 map.needsUpdate=true
}

// Flat street kits omit normals. Derivatives are evaluated before alpha
// discard, including the distance fade used for anti-aliasing panel joints.
export function streetLight(material,weather,doors=false){
 if(!weather)return
 const outer=material.map.image.width===1792
 if(!outer)finishGlass(material.map)
 material.defines={...material.defines,...(outer?{OUTER_PAGE:1}:{}),...(doors?{SHOP_PAGE:1}:{})}
 material.onBeforeCompile=shader=>{
   shader.uniforms.streetWeather=weather
   shader.uniforms.streetSun=weather.sun
   shader.uniforms.streetAir=weather.air
   if(doors)shader.uniforms.displays={value:doors}
   shader.vertexShader=`
     varying vec3 cityPoint;
     #ifdef SHOP_PAGE
       attribute float room;
       varying float serviceWall;
       varying vec3 shopUV;
     #endif
   `+shader.vertexShader.replace('#include <uv_vertex>',`
     #include <uv_vertex>
     #ifdef SHOP_PAGE
       shopUV=vec3(0.);
       // The cafe's right display shares a material ID with upper-floor
       // windows. Assign its own pastry case on the display page.
       bool bakery=room==4. && instanceMatrix[3].y<3.;
       if((room>=10. || bakery || (room>=5. && room<9.)) && abs(normal.x)>.5){
         float id=bakery?5.:room-10.;
         bool entry=room>=5. && room<9.;
         if(entry)id=room==5.?1.:room==6.?3.:room==7.?2.:0.;
         vec2 corner=vec2(mod(id,4.)*256.+2.,386.-floor(id/4.)*128.);
         vec2 glassUV=entry?vec2(.055+.18*uv.x,uv.y):uv;
         shopUV=vec3((corner+glassUV*vec2(252.,124.))/vec2(1024.,640.),entry?2.:1.);
       }
       // Doors retain the narrow lobby transom and handles.
       vMapUv=vec2(1976.,72.)/2048.;
       serviceWall=room==9. && abs(normal.z)>.5?1.:0.;
       if(room>.5 && room<9. && abs(normal.x)>.5){
         float door=step(4.5,room);
         vec2 ext=mix(vec2(258.,154.),vec2(100.,148.),door);
         float offset=mod(instanceMatrix[3].z,132.)>66.?114.:-114.;
         float start=512.*mod(room-1.,4.)+(512.-ext.x)*.5+offset*(1.-door);
         vMapUv=(vec2(start,1375.)+uv*ext)/2048.;
       }
     #endif
   `).replace('#include <color_vertex>',`
     #include <color_vertex>
     #ifdef SHOP_PAGE
       if(room>.5 && room<9. && abs(normal.x)<.5)vColor.rgb*=.062;
     #endif
   `).replace('#include <project_vertex>',`
     vec4 localStreet=vec4(transformed,1.);
     #ifdef USE_INSTANCING
       localStreet=instanceMatrix*localStreet;
     #endif
     cityPoint=(modelMatrix*localStreet).xyz;
     #include <project_vertex>
   `)
   shader.fragmentShader=`
     varying vec3 cityPoint;
     uniform vec3 streetWeather,streetSun;uniform vec4 streetAir;
     float aggregate(vec2 cell){
       vec2 n=fract(cell*vec2(.1031,.0973));
       return fract((n.x+n.y)*19.19+n.x*n.y*47.31);
     }
     #ifdef SHOP_PAGE
       varying float serviceWall;
       varying vec3 shopUV;
       uniform sampler2D displays;
       float panelMask(vec2 p,vec2 size,float aa){
         vec2 edge=abs(p)-size;
         return 1.-smoothstep(-aa,aa,max(edge.x,edge.y));
       }
     #endif
   `+shader.fragmentShader
   .replace('#include <clipping_planes_fragment>',`
     vec3 faceArea=cross(dFdx(cityPoint),dFdy(cityPoint));
     vec3 faceN=faceArea*inversesqrt(max(1.e-18,dot(faceArea,faceArea)));
     vec2 slab=vec2(abs(faceN.x)>.5?cityPoint.z:cityPoint.x,cityPoint.y);
     vec2 footprint=fwidth(slab);
     vec2 pavingPixel=fwidth(cityPoint.xz);
     #include <clipping_planes_fragment>
   `)
   .replace('#include <map_fragment>',`
     #include <map_fragment>
     #ifdef OUTER_PAGE
       // Project the shared stone or grass patch back onto tree footprints.
       // The hard cutout becomes a soft contact shadow without blending,
       // geometry changes, or a separate pass.
       bool treeShade=vMapUv.x>.428571 && vMapUv.x<.571429 && vMapUv.y<.25 &&
         abs(cityPoint.y-.124)<.001 && vColor.r>.025;
       if(treeShade){
         vec2 ground=fract((mod(cityPoint.xz,132.)-10.8)/27.6);
         vec2 uv=vec2(769.+254.*ground.x,257.+254.*ground.y)/vec2(1792.,1024.);
         diffuseColor=textureLod(map,uv,clamp(max(pavingPixel.x,pavingPixel.y)*6.,.0,3.));
         vec2 uvLocal=vec2(vMapUv.x*1792.-778.,vMapUv.y*1024.-10.)/236.;
         vec2 trunk=uvLocal-vec2(.397,.365);
         float root=1.-smoothstep(.042,.235,length(trunk));
         float crown=1.-smoothstep(.126,.45,length(uvLocal-.5+streetSun.xz*.09));
         float mottled=aggregate(floor(cityPoint.xz*6.));
         diffuseColor.rgb*=1.-root*.44-crown*(.18+.17*mottled);
       }
     #endif
   `)
   .replace('#include <opaque_fragment>',streetFinish)
 }
}

const streetFinish=`
 float day=streetWeather.x, dusk=streetWeather.y, wet=streetWeather.z;
 float direct=smoothstep(-.02,.11,streetSun.y)*(1.-.89*streetAir.x);
 vec3 eye=normalize(cameraPosition-cityPoint);
 vec3 sun=streetSun;
 float faceLight=max(0.,dot(faceN,sun));
 float roof=max(0.,faceN.y);
 vec2 page=vec2(vMapUv.x,1.-vMapUv.y);
 #ifdef OUTER_PAGE
   bool windows=(page.x<.428571 && (page.y<.25 || page.y>.75)) ||
                (page.x<.142857 && page.y>.5 && page.y<.75) ||
                (page.x>.785714 && page.x<.857143 && page.y>.897 && page.y<.93262);
   bool solid=page.x>.793 && page.x<.819 && page.y>.938 && page.y<.972;
   bool deco=page.x>.82 && page.x<.856 && page.y>.934;
   bool garden=treeShade || (page.x>.428571 && page.x<.571429 && page.y>.5 && page.y<.75 && roof>.84);
   bool canopy=page.y<.5 && page.x<.571429 && (page.x>.428571 || (page.x>.285714 && page.y>.25));
   const vec2 crop=vec2(.142857,.25);
 #else
   bool windows=page.y<.34375;
   bool solid=page.x>.94 && page.y>.94;
   const vec2 crop=vec2(.25,.25);
 #endif
 float bright=smoothstep(.28,.86,max(outgoingLight.r,max(outgoingLight.g,outgoingLight.b)));
 float occlusion=smoothstep(-.4,3.5,cityPoint.y);
 float h=smoothstep(4.,63.,cityPoint.y);
 vec3 fill=mix(vec3(.72,.79,1.),vec3(.57,.70,.92),direct);
 fill+=vec3(.18,.17,.16)*roof+vec3(.12,.11,.14)*h;
 vec3 key=mix(vec3(.83,.74,.62),vec3(1.12,.51,.23),dusk);
 vec3 albedo=outgoingLight*mix((fill+key*direct*faceLight)*(.69+.31*occlusion),vec3(1.02),bright);
 float rim=clamp(1.-dot(faceN,eye),0.,1.);
 vec3 reflected=reflect(-eye,faceN);
 float spec=max(0.,dot(reflected,sun));
 spec*=spec;spec*=spec;spec*=spec;
 vec3 air=mix(vec3(.028,.059,.129),vec3(.24,.48,.76),day);
 air=mix(air,vec3(.83,.28,.12),dusk);
 air=mix(air,vec3(.079,.125,.20),wet);
 // Leave the red, blue and gold of the tiles readable under the glass.
 float lamps=streetAir.w;
 if(windows)albedo*=.51+lamps*.56;
 else if(!solid)albedo*=.74+lamps*.28;
 float glaze=windows?1.-smoothstep(.63,.982,sampledDiffuseColor.a):0.;
 #ifdef SHOP_PAGE
   if(shopUV.z>.5){
     albedo=texture2D(displays,shopUV.xy).rgb*vec3(1.38,1.28,1.18)*(.75+.25*lamps);
     if(shopUV.z>1.5){
       // Narrow bronze transom, centre rail and bronze handles. Door
       // hardware follows the animated instance when a player enters.
       vec2 p=vec2(fract(shopUV.x*4.)-.145,fract(shopUV.y*5.));
       float metal=max(step(.081,abs(p.x)),max(step(.46,abs(p.y-.5)),step(p.y,.16)));
       albedo=mix(albedo*.63,vec3(.009,.017,.027),metal);
       albedo+=vec3(.6,.45,.24)*(1.-smoothstep(.001,.003,abs(p.x)))*step(abs(p.y-.46),.125);
     }
     glaze=.55;
   }
 #endif
 #ifdef OUTER_PAGE
 if(deco){
   // West and side elevations reuse the exact existing hotel shell.
   // Its UV strip gives a local origin independent of lot rotation.
   float u=(page.x*1792.-1471.)/58.;
   float bay=u*(abs(faceN.x)>.5?8.:5.);
   float y=cityPoint.y;
   float floorNo=floor((y-5.5)/3.4);
   float fy=floorNo<0.?y/5.5:fract((y-5.5)/3.4);
   float unit=fract(bay);
   float seed=floor(abs(faceN.x)>.5?cityPoint.x:cityPoint.z);
   float shade=aggregate(vec2(floor(bay)+floor(seed*.23),floorNo));
   float aa=clamp(max(footprint.x,footprint.y)*.19,.001,.056);
   float casing=max(abs(unit-.5)-.405,abs(fy-.54)-.315);
   float lite=1.-smoothstep(-aa,aa,casing);
   vec3 base=albedo*(.63+.22*faceLight+.14*day);
   base*=1.-.46*(1.-smoothstep(.08,.22,fy));
   base+=vec3(.42,.31,.25)*(1.-smoothstep(.019,.02+aa,abs(fy-.17)));
   base=mix(base,vec3(.039,.027,.044),1.-smoothstep(.02,.045+aa,casing));
   vec3 suite=textureLod(map,vec2((1412.+63.*step(.62,shade)+59.*unit)/1792.,1.-(923.+28.*(1.-fy))/1024.),clamp(footprint.y*8.,.0,3.)).rgb;
   suite*=.49+lamps*.45;
   float stripe=1.-smoothstep(.023,.027+aa,abs(unit-.5));
   float ledge=1.-smoothstep(.026,.032+aa,abs(fy-.285));
   albedo=mix(base,mix(suite,vec3(.021,.034,.045),stripe),lite);
   albedo+=vec3(.15,.133,.115)*ledge;
   float center=1.-smoothstep(.041,.044+aa,abs(u-.5));
   albedo=mix(albedo,base*.65,center);
   albedo+=vec3(.9,.7,.49)*(1.-smoothstep(.002,.003+aa*.14,abs(abs(u-.5)-.032)));
   glaze=lite*(1.-center)*.82;
 }else if(garden){
   // Lawns and masonry both occupy the same mottled ground patch.
   // Use world units for short grass and paver joints across lot seams.
   float dx=max(pavingPixel.x,pavingPixel.y);
   float sharp=1.-smoothstep(.028,.17,dx);
   float grain=aggregate(floor(cityPoint.xz*vec2(28.,18.)))-.5;
   if(vColor.g>vColor.r*1.3 && vColor.g>vColor.b*1.12){
     float sweep=abs(fract((cityPoint.x+.23*cityPoint.z)*.217)-.5);
     float stripes=smoothstep(.219,.29,sweep);
     float leaf=aggregate(floor(cityPoint.xz*vec2(53.,16.)));
     albedo*=vec3(1.65,1.62,1.21)*(1.+.11*stripes+sharp*(.64*grain+.29*leaf));
     albedo+=vec3(.04,.047,.01)*sharp*step(.89,leaf);
   }else if(cityPoint.y<.2 && cityPoint.y>.1){
     vec2 tile=cityPoint.xz*vec2(.87,1.74);
     tile.x+=.5*mod(floor(tile.y),2.);
     vec2 joint=abs(fract(tile+.5)-.5);
     vec2 gap=1.-smoothstep(vec2(.004),vec2(.011)+pavingPixel*vec2(.27,.54),joint);
     float seal=max(gap.x,gap.y)*(1.-smoothstep(.031,.18,dx));
     float stone=aggregate(floor(tile));
     albedo*=vec3(1.56,1.42,1.25)*(.96+.21*stone-.63*seal+sharp*.29*grain);
     albedo*=1.-.27*wet;
     if(wet>.06){
       vec2 mirrorPoint=cityPoint.xz+reflected.xz*(2.8/max(.14,reflected.y)+grain*sharp*.36);
       vec2 lightUV=(.04+.92*fract(mirrorPoint/vec2(26.,18.)))*crop;
       vec3 lights=textureLod(map,vec2(lightUV.x,.25-lightUV.y),2.8).rgb;
       albedo+=(lights*1.26+air*.24)*wet*(.08+.39*rim*rim)*(.89-.67*seal+stone*.15);
     }
   }
 }else if(canopy){
   // Backlit leaf transmission. Keep the undersides a deeper green.
   float through=max(0.,dot(-eye,sun));
   albedo*=vec3(.91,1.05,1.02)*(1.+direct*(.17+.38*through*through));
   albedo+=vec3(.021,.033,.011)*direct*through*through;
 }
 #endif
 if(glaze>.01){
   // A parallax skyline projected onto the panes. Sample the existing tower
   // mip chain once, only on glass, without a mirror pass or cube capture.
   vec2 axis=abs(faceN.x)>.5?reflected.zy:reflected.xy;
   // Small offsets across separately fitted panes break up the mirror
   // without introducing another sampler or a second scene pass.
   vec2 bay=floor(slab/vec2(1.95,3.51));
   float paneTint=aggregate(bay)-.5;
   float rolled=aggregate(vec2(floor(slab.x*18.),bay.y))-.5;
   float closeUp=1.-smoothstep(.017,.1,max(footprint.x,footprint.y));
   vec2 warp=vec2(paneTint*.44,rolled*.036*wet*closeUp);
   vec2 facade=slab+axis*(26./max(.28,1.-rim))+warp;
   vec2 panel=facade/vec2(22.,28.);
   float pane=fract(floor(panel.x)*.618+.31);
   float skyline=smoothstep(0.,2.4,10.+pane*47.-facade.y)*smoothstep(-2.,2.,facade.y);
   vec2 coord=(.045+.91*fract(panel))*crop;
   float mip=clamp(1.45+rim*1.7+5.*max(footprint.x,footprint.y),1.45,4.);
   vec3 neighbor=textureLod(map,vec2(coord.x,1.-coord.y),mip).rgb;
   vec3 sky=air*(1.32-.98*max(0.,reflected.y)) + vec3(.07,.085,.088)*day;
   sky=mix(sky,air*(.11+.15*wet),1.-smoothstep(-1.,1.,facade.y));
   vec3 mirror=mix(sky,neighbor*(.45+.46*(1.-day))+air*(.11+.21*pane),skyline);
   float fresnel=.18+.31*day+.10*wet+.37*rim*rim;
   albedo*=1.+paneTint*.23+rolled*.12*wet*closeUp;
   mirror*=vec3(.86,.94,1.)*(.85+paneTint*.19);
   albedo=mix(albedo,mirror,min(.91,fresnel)*glaze);
   albedo+=key*direct*spec*spec*spec*glaze*.68;
 }else if(solid && faceN.y>.9 && cityPoint.y>=.14 && cityPoint.y<=.2){
   // The 132 m street grid is shared by all four orientations. Contact
   // shading tucks the pavers under the continuous retail frontages.
   vec2 lane=abs(mod(cityPoint.xz+66.,132.)-66.);
   float curb=min(lane.x,lane.y);
   vec2 tile=(cityPoint.xz-vec2(11.))/2.;
   vec2 side=abs(fract(tile+.5)-.5);
   vec2 seal=1.-smoothstep(vec2(.003),vec2(.010)+pavingPixel*.27,side);
   vec2 cell=floor(tile);
   float shade=aggregate(cell);
   float salt=aggregate(floor(tile*55.));
   float detail=(salt-.5)*.19*(1.-smoothstep(.028,.10,max(pavingPixel.x,pavingPixel.y)));
   float seam=max(seal.x,seal.y)*(1.-smoothstep(.075,.36,max(pavingPixel.x,pavingPixel.y)));
   float base=1.-.53*smoothstep(13.3,16.6,curb);
   albedo*=vec3(1.55,1.43,1.27)*base*(.94+shade*.14+detail-.51*seam);
   albedo*=1.-wet*(.14+.22*shade);
   vec2 stall=abs(mod(cityPoint.xz+vec2(54.2,0.),132.)-66.);
   float spill=(1.-smoothstep(.1,2.23,stall.x))*(1.-smoothstep(5.2,7.,stall.y));
   albedo+=vec3(.141,.070,.023)*spill*(1.-.81*day)*(1.-.47*seam);
   if(wet>.06){
     vec2 offset=cityPoint.xz+reflected.xz*(1.77/max(.11,reflected.y)+detail*1.32);
     vec2 lobby=.25*(.055+.89*fract(offset/vec2(15.,13.)));
     #ifdef OUTER_PAGE
       vec2 uv=vec2(lobby.x*.571428,.25-lobby.y);
     #else
       vec2 uv=vec2(lobby.x,.75-lobby.y*.375);
     #endif
     vec3 lights=textureLod(map,uv,3.).rgb;
     albedo+=(lights*.57+air*.13)*wet*(.19+rim*rim)*(.71+.25*shade-.54*seam);
   }
 }else if(solid && faceN.y>.9 && cityPoint.y>11. && bright<.22){
   // Felt membrane laps, flashing, and uneven bleaching on walkable roofs.
   vec2 deck=cityPoint.xz*vec2(.303,.88);
   vec2 margin=abs(fract(deck+.5)-.5);
   vec2 seam=1.-smoothstep(vec2(.002),vec2(.017)+pavingPixel*.52,margin);
   float strip=aggregate(floor(deck));
   float grit=aggregate(floor(deck*vec2(43.,15.)));
   float fade=1.-smoothstep(.08,.42,max(pavingPixel.x,pavingPixel.y));
   albedo+=(vec3(.023,.024,.03)*(.53+.39*strip+.32*grit-.51*max(seam.x,seam.y)))*fade;
 }else if(solid && abs(faceN.y)<.18 && footprint.y<.22){
   // Fine aggregate and rain streaks on unpainted slab joints. Filter the
   // narrow seams as the camera moves away to avoid distant shimmer.
   vec2 panel=slab/vec2(1.8,.82);
   vec2 edge=abs(fract(panel+.5)-.5);
   vec2 joint=1.-smoothstep(vec2(.003),vec2(.012)+footprint*.65,edge);
   float grime=fract(floor(slab.x*9.)*.75488);
   vec2 cell=floor(slab*24.);
   float grain=aggregate(cell);
   float wear=.18*max(joint.x,joint.y)+.055*grime*(1.-fract(panel.y));
   wear+=(grain-.5)*.117*(1.-smoothstep(.012,.057,footprint.y));
   float jointFade=1.-smoothstep(.055,.22,max(footprint.x,footprint.y));
   albedo*=1.-wear*(1.-bright*.79)*jointFade;
   albedo*=.62+.38*smoothstep(.06,1.,cityPoint.y);
 }
 #ifdef SHOP_PAGE
 if(serviceWall>.5){
   // Side elevation under the canopy. A recessed utility door, two return
   // grilles, downpipe and warm service sconce share the existing wall quad.
   vec2 p=vec2(mod(cityPoint.x,132.)-14.45,cityPoint.y);
   float aa=max(.003,max(footprint.x,footprint.y)*.55);
   float pipe=abs(p.x+2.09);
   albedo*=1.-.48*(1.-smoothstep(.06,.16,pipe));
   albedo+=vec3(.23,.25,.28)*(1.-smoothstep(.014,.042+aa,abs(p.x+2.115)));
   vec2 door=p-vec2(0.,1.31);
   albedo=mix(albedo,vec3(.009,.013,.022),panelMask(door,vec2(.69,1.31),aa));
   vec3 metal=vec3(.046,.061,.088)*(.57+.43*clamp(p.y-1.,0.,1.));
   albedo=mix(albedo,metal,panelMask(door,vec2(.60,1.22),aa));
   albedo+=vec3(.52,.50,.43)*panelMask(p-vec2(.41,1.26),vec2(.11,.038),aa);
   vec2 grille=vec2(abs(p.x)-1.30,p.y-2.05);
   float slat=step(.58,fract(p.y*12.))*(1.-smoothstep(.02,.054,aa));
   albedo=mix(albedo,vec3(.014,.018,.022)+vec3(.066)*slat,panelMask(grille,vec2(.34,.44),aa));
   vec2 lamp=p-vec2(0.,2.93);
   vec3 bulb=vec3(1.,.67,.35);
   albedo+=bulb*(1.-smoothstep(0.,1.77,length(lamp*vec2(1.4,.82))))*.107*(1.-smoothstep(.0,.27,lamp.y));
   albedo+=bulb*panelMask(lamp,vec2(.35,.044),aa);
 }
 #endif
 albedo+=air*rim*rim*(.045+.24*wet)*(.32+.68*occlusion);
 albedo+=key*spec*spec*spec*direct*(.024+.25*roof*wet);
 outgoingLight=albedo;
 #include <opaque_fragment>
`

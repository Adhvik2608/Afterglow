// One reusable floor light map. Furniture footprints, the light from the
// windows and practical fixtures are baked on entry, never in the frame loop.
import * as T from 'three'
import {offering} from './venue-services.js'
export function roomMaterials(parts){
 const tile=document.createElement('canvas'),w=tile.width=480,h=tile.height=660
 const floor=new T.CanvasTexture(tile)
 floor.anisotropy=4
 const cast={value:new T.Color()},lightMap={value:floor}
 const bridge=shader=>{
   shader.uniforms.indoorMap=lightMap
   shader.uniforms.indoorCast=cast
   shader.vertexShader='varying vec3 roomPoint;\n'+shader.vertexShader.replace('#include <project_vertex>',`
     #include <project_vertex>
     roomPoint=(instanceMatrix*vec4(transformed,1.)).xyz;
   `)
   shader.fragmentShader='varying vec3 roomPoint; uniform sampler2D indoorMap; uniform vec3 indoorCast;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
     vec3 p=roomPoint;
     vec2 uvRoom=vec2((p.x+6.)/12.,(11.5-p.z)/16.5);
     vec3 light=texture2D(indoorMap,uvRoom).rgb;
     float gap=min(5.99-abs(p.x),min(11.51-p.z,5.+p.z));
     float wall=smoothstep(.0,.88,gap);
     float floorV=smoothstep(.0,.71,p.y);
     vec3 surfaceNormal=normal*mat3(viewMatrix);
     float ceiling=smoothstep(2.65,3.6,p.y);
     float wallLamp=smoothstep(.07,.89,cos(p.x*2.6+.23*sin(3.*p.y)));
     float wash=(.19+.81*wallLamp)*smoothstep(1.09,3.46,p.y);
     float edge=max(1.-wall,smoothstep(5.34,5.97,abs(p.x)));
     vec3 oblique=p.x< -3.1?vec3(.04,.071,.13)*(1.-smoothstep(-5.92,-3.1,p.x)):vec3(0.);
     vec3 occ=mix(vec3(.51)+.48*light,vec3(1.),floorV);
     vec3 bounce=vec3(.98,.96,.93)+oblique+edge*wash*vec3(.87,.65,.38);
     outgoingLight*=occ*bounce*(.91+.11*floorV-.23*ceiling);
     vec3 eye=normalize(cameraPosition-p);
     float grazing=1.-max(.0,dot(surfaceNormal,eye));
     vec3 reflected=reflect(-eye,surfaceNormal);
     float streak=1.-smoothstep(.014,.16,abs(reflected.y-.68));
     float glint=streak*streak*(.14+.86*max(.0,surfaceNormal.y));
     outgoingLight+=vec3(.021,.019,.016)*glint*(.1+grazing);
     if(p.y<.02&&surfaceNormal.y>.9){
       float spec=grazing*grazing;
       vec3 tint=light*(.98+.25*spec);
       // Preserve the stone inlays at the two premium locations.
       outgoingLight*=tint;
       outgoingLight+=vec3(.043,.055,.072)*spec*light.g;
       outgoingLight+=indoorCast*light.r*(.037+.113*spec)*streak;
     }
     float rail=(1.-smoothstep(.0,.14,abs(p.y-.91)))*(1.-smoothstep(.0,.078,abs(p.z+1.91)));
     if(p.x>-.78&&p.x<2.87)outgoingLight+=indoorCast*rail*.076;
     vec3 over=max(vec3(0.),outgoingLight-.75);
     outgoingLight-=over*over/(.25+over);
     #include <opaque_fragment>
   `)
 }
 for(const part of parts){
   const m=part.mesh.material
   m.customProgramCacheKey=()=> 'vesper-room-v2'
   m.onBeforeCompile=bridge
 }
 function bake(address,tint,blockers,count,premium){
   cast.value.set(tint)
   const c=tile.getContext('2d'),kind=address.kind
   let seed=address.id+337
   const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
   const fill=(x,y,a,b,color)=>{c.fillStyle=color;c.fillRect(x,y,a,b)}
   const pool=(x,z,r,color)=>{
     const a=240+x*40,b=200+z*40,g=c.createRadialGradient(a,b,1,a,b,r*40)
     g.addColorStop(0,color);g.addColorStop(1,'#ffffff00')
     fill(a-r*40,b-r*40,80*r,80*r,g)
   }
   fill(0,0,w,h,'#aeb0b2')
   const tiles=kind===3||kind===4
   if(tiles){
     const size=premium?35:kind===3?32:24
     for(let j=0;j<h;j+=size)for(let i=0;i<w;i+=size){
       const v=135+Math.round(random()*32)+((i+j)/size%2)*15
       fill(i,j,size-.66,size-.66,'rgb('+v+','+(v+5)+','+(v+12)+')')
       fill(i,j,size,.73,'#ffffff33')
     }
   }else{
     fill(0,0,w,h,'#725b49')
     for(let y=0;y<h;y+=10){
       const width=93+random()*43
       for(let x=-width*random();x<w;x+=width){
         const v=Math.round(154+random()*34)
         fill(x,y,width-.71,9.55,'rgb('+v+','+(v-3)+','+(v-8)+')')
         for(let j=0;j<15;j++){
           const d=x+random()*width
           fill(d,y+random()*9,Math.min(x+width-d,random()*43),.7,j%2?'#fcf2c834':'#4827132c')
         }
       }
     }
   }
   // Mip filtering keeps fine scratches quiet in the wide camera.
   for(let j=0;j<6000;j++)fill(random()*w,random()*h,tiles?1:5,.82,j%2?'#33333933':'#f8f6e933')
   c.globalCompositeOperation='screen'
   pool(1,-2.35,3.17,'#ffce90b0');pool(2.72,9.44,2.71,'#ffbd7ab5')
   pool(-4.7,-1.76,4.95,'#7cb3fff2');pool(-1.8,7.94,3.61,'#8dbffcce')
   pool(3.7,2.2,2.34,'#fbe7a366')
   for(let j=0;j<5;j++){
     c.save();c.translate(0,24+j*45);c.transform(1,.32,0,1,0,0)
     const g=c.createLinearGradient(0,0,228,0)
     g.addColorStop(0,'#a9cdea87');g.addColorStop(1,'#769cff00')
     fill(0,0,228,36,g);c.restore()
   }
   c.globalCompositeOperation='source-over'
   c.save()
   for(let i=0;i<count*4;i+=4){
     const x=240+blockers[i]*40,y=200+blockers[i+1]*40
     const a=Math.max(2,(blockers[i+2]-.225)*40),b=Math.max(2,(blockers[i+3]-.225)*40)
     const round=Math.abs(a-b)<9
     if(round){
       c.save()
       c.translate(x+1.9,y+1.3);c.scale(a+15,b+14)
       const g=c.createRadialGradient(0,0,0,0,0,1)
       g.addColorStop(0,'#090f1acc');g.addColorStop(.44,'#0a0d188d');g.addColorStop(1,'#0b102000')
       fill(-1,-1,2,2,g)
       c.restore()
     }else{
       for(let j=0;j<10;j++){
         const d=j*2-6
         c.beginPath();c.roundRect(x-a-d+2,y-b-d+2,Math.max(1,2*(a+d)),Math.max(1,2*(b+d)),Math.max(1,d+5))
         c.fillStyle='rgba(9,13,24,'+(.194-j*.019)+')';c.fill()
       }
     }
   }
   c.restore()
   floor.needsUpdate=true
 }
 return {bake,dispose(){floor.dispose()}}
}

// Hand-lettered shop boards replace generic lobby art. The list matches
// the available actions so a player can check prices before using the desk.
export const repairQuote=g=>g.mods?.insured?0:Math.ceil(((g.damage||0)+(g.wear||0)*.28)*1250)
export function shopBoard(panel,kind,premium,g,door=g.room){
 const tile=panel.material.map.image,c=tile.getContext('2d')
 const cost=repairQuote(g)
 const data=[
   ['VESPER BAY','WARDROBE','03','VELOCITY   /   RIVIERA   /   CARGO','LISTENING ROOM'],
   ['EMBER','ESPRESSO','$8','FULL BOOST','ROASTERY'],
   ['RIVIERA','NEW FITS','03','VELOCITY   /   RIVIERA   /   CARGO','FITTING ROOM'],
   [premium?'VESPER COLLECTION':'PITLANE','SERVICE','$'+cost,'REPAIRS   /   TIRES','INSPECTION BAY'],
   ['BAY MART','PROVISIONS','$14','FULL BOOST','PRODUCE HALL']
 ][kind]
 const accent=['#dfac72','#f5b777','#fcafa0','#ffa65a','#9ee4b4'][kind]
 const venue=door?offering(door):null
 const slogan=venue?'T   /   '+venue.task.toUpperCase():data[4]
 const typography=(s,y,px,color)=>{
   c.fillStyle=color;c.font='bold '+px+'px Arial';c.textAlign='center'
   c.fillText(s,256,y,438)
 }
 c.fillStyle=kind===2?'#281c29':'#11202b';c.fillRect(0,0,512,512)
 c.lineWidth=3;c.strokeStyle=accent;c.strokeRect(16,16,480,480)
 c.fillStyle=accent;c.fillRect(32,89,448,3)
 typography(venue?venue.label.toUpperCase():data[0],67,29,accent)
 typography(data[1],181,63,'#f8eedf')
 typography(data[2],337,data[2].length>3?122:158,accent)
 typography('Y   /   '+data[3],388,20,'#f8eedf')
 c.fillStyle=accent;c.fillRect(32,420,448,2)
 typography(slogan,465,27,'#f8eedf')
 panel.material.map.needsUpdate=true
 return cost
}

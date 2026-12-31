// Store-specific stock and fixtures fit within the collision volumes
// already registered by the room kit. No new mesh or material per item.
export function stockRoom(a,premium,box,lit,round,bulb,inventory){
 const {PI}=Math
 const oak=0x774528,ink=0x1b2230,brass=0xce9459,ivory=0xe9d8b8,chrome=0x8a979f,green=0x4b855c
 const type=a.kind
 if(!type){
   // Kitchen sink, tap, chopping board, two-burner hob and oven knobs.
   box(5.32,1.084,.72,.71,.02,.83,chrome)
   box(5.32,1.099,.72,.61,.016,.71,ink)
   round(5.65,1.235,.72,.051,.32,.051,chrome)
   box(5.51,1.399,.72,.31,.041,.047,chrome)
   round(5.36,1.369,.72,.046,.094,.046,chrome)
   box(5.06,1.098,1.67,.58,.046,.78,oak)
   for(let j=0;j<3;j++)bulb(4.93+j*.125,1.196,1.63+.08*(j%2),.152,.142,.151,j===2?green:0xc83629)
   box(5.23,1.088,2.83,.84,.027,1.02,ink)
   for(const side of [-1,1]){
     round(5.23,1.112,2.83+side*.22,.371,.02,.371,chrome)
     round(5.23,1.127,2.83+side*.22,.341,.023,.341,ink)
     round(4.68,.872,2.83+side*.22,.11,.06,.11,chrome,0,0,PI/2)
     box(.437*side,1.29,-4.044,.836,2.45,.055,0x674329)
     box(.208*side,1.26,-3.989,.026,.414,.049,brass)
   }
   box(4.67,.443,2.83,.071,.62,.945,0x46444b)
   box(4.624,.443,2.83,.045,.472,.801,0x111621)
   for(let i=0;i<3;i++)round(-2.55,.556,.33+i*.171,.157,.18,.15,i===1?brass:ivory)
   return
 }
 // Fine trim on the counter, terminal and overhead track lights.
 box(1.05,.078,-1.861,3.658,.09,.063,ink)
 box(1.05,.989,-1.879,3.66,.037,.046,brass)
 box(2.37,1.168,-2.32,.394,.076,.361,ink)
 box(2.37,1.244,-2.297,.079,.22,.076,chrome)
 for(let j=0;j<4;j++)lit(2.31,1.239+j*.051,-2.19,.27-j*.026,.017,.013,0x11303c)
 for(let j=0;j<3;j++){
   const x=-.24+j*1.26
   round(x,3.213,-2.35,.228,.11,.228,ink)
   round(x,3.121,-2.35,.539,.017,.539,brass)
 }
 box(1.06,2.451,-4.913,3.524,.989,.035,ink)
 lit(1.06,2.982,-4.879,3.518,.015,.03,0xffda99)
 // A lighted niche frames the back station with shelving and brass.
 for(const side of [-1,1]){
   const x=2.72+side*2.042
   box(x,2.23,11.387,.258,2.28,.063,ink)
   for(let i=0;i<3;i++)box(x+(i-1)*.073,2.23,11.347,.019,2.21,.065,brass)
 }
 if(!premium){
   for(const x of [-3.36,-2.14,-.92,.31,1.54,2.77,4.0,5.22]){
     round(x,3.38,-3.58,.19,.21,.19,ink)
     lit(x,3.256,-3.58,.14,.032,.14,0xffdd9e)
   }
   for(let i=0;i<6;i++)box(-1.48+i*.132,1.835,-4.867,.031,2.977,.069,oak)
 }
 if(type===1){
   // Twin-head espresso machine. A soft brass surround catches the practicals.
   box(-.221,1.2,-2.312,.886,.12,.62,ink)
   box(-.218,1.457,-2.442,.874,.447,.326,0x4a5847)
   box(-.218,1.699,-2.307,.914,.096,.61,brass)
   box(-.218,1.604,-2.081,.866,.133,.116,ink)
   for(const x of [-.44,.016]){
     round(x,1.506,-2.085,.143,.084,.132,chrome)
     round(x,1.405,-2.087,.149,.161,.149,ivory)
     round(x,1.494,-2.087,.13,.012,.13,oak)
     round(x,1.617,-2.011,.077,.041,.077,brass,0,PI/2)
   }
   for(let i=0;i<3;i++)round(-.442+i*.208,1.827,-2.246,.144,.161,.144,ivory)
   round(.455,1.368,-2.295,.247,.449,.242,ink)
   round(.455,1.692,-2.295,.282,.209,.29,0x7a4530)
   round(.455,1.816,-2.295,.322,.053,.322,brass)
   box(1.688,1.164,-2.113,.728,.057,.462,oak)
   for(let j=0;j<6;j++)bulb(1.454+(j%3)*.222,1.256,-2.214+.189*Math.floor(j/3),.191,.126,.158,j%2?0xd68e40:0x974525)
   for(let j=0;j<3;j++){
     const x=1.72+j,z=10.72
     round(x,1.708,z+.257,.18,.068,.183,ink,0,PI/2)
     round(x,1.708,z+.298,.117,.022,.121,ivory,0,PI/2)
     box(x,1.448,z+.271,.065,.067,.21,ink)
   }
 }else if(type===2){
   // Folded knits, brass hat stand, and a stack of shoe boxes.
   for(let i=0;i<3;i++){
     box(-.291,1.186+i*.103,-2.272,.654,.092,.411,inventory[(i+a.id)%6])
     box(-.283,1.202+i*.103,-2.053,.108,.044,.014,ivory)
     box(1.738,1.192+i*.116,-2.323,.501,.112,.456,ink)
     box(1.738,1.24+i*.116,-2.32,.529,.037,.474,i===2?brass:oak)
   }
   round(.347,1.151,-2.34,.306,.042,.306,brass)
   round(.347,1.322,-2.34,.023,.335,.023,brass)
   bulb(.347,1.508,-2.34,.388,.271,.383,0x34495a)
   box(.347,1.45,-2.117,.327,.021,.218,0x34495a,.03,.08)
   for(const x of [1.58,2.72,3.86]){
     box(x,1.255,10.312,.112,.068,.038,ivory)
     round(x,1.371,10.57,.069,.027,.069,brass)
   }
 }else if(type===3){
   // Cutaway wheel and alignment tablet. Valve caps, hub and disc.
   round(-.226,1.503,-2.31,.732,.243,.732,ink,0,PI/2)
   round(-.226,1.503,-2.179,.549,.034,.549,chrome,0,PI/2)
   round(-.226,1.503,-2.161,.462,.027,.462,ink,0,PI/2)
   for(let i=0;i<6;i++)box(-.226,1.503,-2.139,.036,.49,.034,chrome,0,0,i*PI/6)
   round(-.226,1.503,-2.109,.134,.05,.134,brass,0,PI/2)
   for(let k=0;k<3;k++){
     const x=1.341+.207*k
     round(x,1.296,-2.313,.157,.314,.157,k===2?brass:ink)
     round(x,1.467,-2.313,.09,.041,.09,chrome)
     round(x,1.269,-2.313,.162,.096,.162,0xaf3721)
   }
   for(const x of [-1.66,-.63,.4]){
     for(let i=0;i<5;i++)box(x,1.18,8.109,.04,.512,.042,0x3c454f,0,0,i*PI/5)
     round(x,1.18,8.081,.105,.04,.105,brass,0,PI/2)
   }
   if(!premium){
     box(5.751,2.543,.63,.161,1.477,3.97,0x232934)
     for(let i=0;i<13;i++){
       const z=-1.11+i*.292
       const h=.373+.153*Math.cos(i*2.864)
       box(5.636,2.651-h*.5,z,.073,h,.039,chrome)
       round(5.625,2.688,z,.11,.083,.111,chrome,0,0,PI/2)
       box(5.631,2.626-h,z,.082,.162,.071,i%2?0xb54b2c:brass)
     }
   }
 }else if(premium){
   // A carafe, glassware and the concierge bell.
   for(let i=0;i<4;i++){
     const x=-.398+i*.176
     round(x,1.161,-2.266,.119,.033,.119,brass)
     round(x,1.254,-2.266,.017,.187,.017,brass)
     bulb(x,1.403,-2.266,.16,.233,.16,i%2?0xdc794e:0xeab361)
   }
   round(1.61,1.151,-2.227,.326,.037,.326,ink)
   bulb(1.61,1.198,-2.227,.244,.151,.244,brass)
   round(1.61,1.29,-2.227,.071,.043,.071,brass)
 }else{
   // Checkout belt with a raised till and a small crate of loose fruit.
   box(.274,1.149,-2.164,1.781,.032,.516,ink)
   for(let j=0;j<3;j++){
     box(1.706,1.208+j*.086,-2.267,.705,.069,.464,oak)
   }
   for(let i=0;i<10;i++)bulb(1.438+(i%5)*.135,1.445,-2.195-.137*(i>>2),.125,.145,.126,i%2?green:0xf2a236)
   for(let i=0;i<3;i++)round(-.284+i*.192,1.302,-2.202,.156,.239,.156,inventory[(a.id+i)%6])
 }
}

// Small venue-specific fixtures fit the registered furniture footprints.
// A remote lodge retains the bedroom and services of its parent layout.
export const palettes={
 hotel:0x684350,office:0x2b4251,club:0x452969,park:0x2f5e42,pavilion:0x1b6177,
 lookout:0x254453,lodge:0x704438,lighthouse:0x1b4956,pier:0x824748,
 station:0x364962,construction:0x554337,warehouse:0x3b494a,marina:0x254453
}
export function venueDecor(a,box,lit,round,bulb){
 const {PI}=Math,t=a.type
 const dark=0x1b2230,brass=0xd5aa68,silver=0xb9c3c9,oak=0x80482e
 if(t==='club'){
   // Suspended light bars, wall speakers and a mirrored centrepiece.
   for(let i=-5;i<=5;i++){
     const z=2.5+.31*i
     lit(0,3.36,z,3.8-.27*Math.abs(i),.035,.057,i%2?0x89f4f3:0xfe78c3)
   }
   round(.01,3.19,2.5,.031,.42,.031,silver)
   bulb(0,2.89,2.5,.64,.64,.64,0x8586bb)
   for(let i=0;i<5;i++){
     const y=2.89+(i-2)*.101
     round(0,y,2.5,.648-.041*(i-2)**2,.019,.648-.041*(i-2)**2,brass)
   }
   for(const x of [-4.48,4.59]){
     box(x,2.72,-4.51,.89,1.39,.57,dark)
     for(const y of [2.41,3.01]){
       round(x,y,-4.206,.54,.05,.54,silver,0,PI/2)
       round(x,y,-4.166,.48,.041,.48,dark,0,PI/2)
       bulb(x,y,-4.124,.196,.196,.091,brass)
     }
   }
 }else if(t==='hotel'){
   // Brass room key cubbies, luggage and linen trolley.
   box(.01,1.52,-3.965,1.62,1.88,.088,dark)
   for(let j=0;j<5;j++)box(.01,.62+j*.444,-3.884,1.62,.042,.125,brass)
   for(let i=0;i<7;i++){
     const x=-.761+.254*i
     box(x,1.5,-3.892,.03,1.78,.14,oak)
     if(i<6)for(let j=0;j<4;j++)if((i+j)%3){
       round(x+.116,.922+j*.444,-3.839,.061,.056,.061,silver,0,PI/2)
       box(x+.122,.822+j*.444,-3.808,.081,.131,.013,brass)
     }
   }
   for(let i=0;i<2;i++){
     const z=-3.18+i*.56
     box(1.89,.39,z,.36,.744,.512,i?0x693638:0x996443)
     for(const f of [-1,1]){
       box(1.89,.39,z+f*.153,.373,.75,.039,brass)
       box(1.89,.904,z+f*.102,.027,.287,.027,silver)
     }
     box(1.89,1.032,z,.058,.058,.26,dark)
   }
 }else if(t==='office'){
   // Workstations on the desk in the private office.
   for(const z of [-3.18,-1.91]){
     box(4.6,1.043,z,.49,.058,.42,silver)
     box(4.6,1.26,z,.09,.39,.088,silver)
     box(4.55,1.5,z,.091,.661,1.07,dark)
     lit(4.49,1.5,z,.02,.585,.985,0x286072)
     for(let j=0;j<6;j++)lit(4.47,1.683-j*.064,z-.131+.07*(j%3),.011,.023,.432+.142*(j%3),0xe6f7ff)
     box(3.814,1.046,z,.227,.044,.615,dark)
     for(let j=0;j<5;j++)box(3.74+.038*j,1.071,z,.026,.012,.589,silver)
     for(let j=0;j<5;j++)box(2.771,1.03+.048*j,z,.413,.046,.313,j%2?0xe3d4bc:0x418892,j*.038)
   }
 }else if(t==='lighthouse'||t==='lookout'||t==='lodge'){
   // A framed compass dial and sighting scope beside the window.
   round(3.21,2.05,-.113,1.514,.072,1.514,brass,0,PI/2)
   round(3.21,2.05,-.071,1.415,.035,1.415,dark,0,PI/2)
   for(let i=0;i<24;i++){
     const r=i*PI/12
     box(3.21+.61*Math.sin(r),2.05+.61*Math.cos(r),-.045,.027,i%3?.071:.168,.017,brass,0,0,-r)
   }
   box(3.21,2.05,-.025,.069,1.001,.04,0xe0624c,0,0,-.4)
   round(3.21,2.05,.015,.149,.06,.149,silver,0,PI/2)
 }else if(t==='warehouse'||t==='construction'||t==='station'||t==='marina'){
   // Safety chevrons, a numbered pallet and mounted rescue floats.
   for(let i=0;i<10;i++)box(-2.36+i*.356,.022,3.18,.19,.01,.477,i%2?0x1d2132:0xffb62c,.38)
   for(let i=0;i<3;i++){
     const x=-4.48+i*1.294
     if(t==='marina'||t==='station'){
       for(let j=0;j<16;j++){
         const d=j*PI/8
         box(x+.396*Math.sin(d),2.15+.396*Math.cos(d),4.776,.195,.135,.15,j%4?0xe45239:0xedebd1,0,0,-d)
       }
     }else{
       box(x,2.14,4.764,1.222,1.184,.19,oak)
       for(const sign of [-1,1])box(x,2.14,4.654,1.46,.094,.07,brass,0,0,sign*.79)
     }
   }
 }else if(t==='park'||t==='pavilion'||t==='pier'||a.name.startsWith('Surf Shop')){
   // Waxed boards on the back wall, with centre stripes and fins.
   for(let i=0;i<4;i++){
     const x=-4.79+i*.834
     bulb(x,1.794,4.751,.706,2.76,.179,[0x39baa8,0xeea75f,0xd55552,0x4377aa][i])
     box(x,1.8,4.663,.033,2.442,.027,0xffe1b6)
     box(x,.924,4.579,.027,.323,.216,brass,0,-.25)
   }
 }
}

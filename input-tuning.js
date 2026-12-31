// Centre drift is removed before the response curve so full lock stays available.
export function axis(value,zone=.115,power=1){
 const x=Math.min(1,Math.abs(value)||0)
 return x<=zone?0:Math.sign(value)*Math.pow((x-zone)/(1-zone),power)
}
export const tuning={deadzone:.115,stickCurve:1,rumbleGain:1,turnRate:1,mouseRamp:false,carLook:1,jumpCam:false}
const lenses=[53,60,64,74]
for(let i=0;i<4;i++){tuning['look'+i]=1;tuning['fov'+i]=lenses[i]}
const speed=[1,1.25,1.5,.55,.75],gain=['Standard','Fast','Very fast','Fine','Gentle']
export const tuningMenu=[
 ['turnRate','Keyboard turning',speed,gain],
 ['carLook','Driving look',speed,gain],
 ['mouseRamp','Mouse acceleration',[false,true],['Off','On']],
 ['deadzone','Stick deadzone',[.115,.16,.22,.04,.08],['11.5%','16%','22%','4%','8%']],
 ['stickCurve','Steering curve',[1,1.45,1.9,.8],['Linear','Progressive','Fine centre','Quick']],
 ['rumbleGain','Rumble strength',[1,.35,.65],['Full','Light','Medium']],
 ['jumpCam','Solo stunt camera',[false,true],['Off','Slow motion']],
 ...['Third person','Shoulder','Wide','First person'].flatMap((name,i)=>{
   const fov=[0,6,12,-10,-5].map(d=>d+lenses[i])
   return [['look'+i,name+' look',speed,gain],['fov'+i,name+' FOV',fov,fov.map(v=>v+'°')]]
 })
]

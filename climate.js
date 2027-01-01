// Game seconds and local solar time are independent from race timers. The
// zero-rate setting holds the hour without freezing rain, clouds or traffic.
export const climates=['Clear','Overcast','Foggy','Light Drizzle','Heavy Rain','Tropical Storm']
const {min,max,round,sin,cos,PI,exp,abs}=Math
const clamp=(a,l=0,h=1)=>min(h,max(l,a))
const wrap=h=>h-24*Math.floor(h/24)
const smooth=(a,b,h)=>{const f=clamp((h-a)/(b-a));return f*f*(3-2*f)}
const finite=(n,f)=>Number.isFinite(n)?n:f
// Cloud cover, low mist, instantaneous precipitation, wind, pavement film.
const presets=[
 [.09,.018,0,.12,0],[.8,.135,0,.31,0],[.69,1,0,.078,.077],
 [.78,.31,.24,.28,.45],[.92,.37,.77,.61,.87],[1,.46,1,1,1]
]
const legacy={Storm:[5,22,0],Night:[0,23,0],Sunset:[0,18.06,0],Day:[0,12,0],Cycle:[0,7,60]}
function conditions(g){
 if(!g.climate){
   const [weather,hour,rate]=legacy[g.clock]||legacy.Storm
   const p=presets[weather]
   g.climate={clock:g.clock,weather,hour,rate,auto:g.clock==='Cycle',visual:hour,time:0}
   g.rain=finite(g.rain,p[2]);g.day=finite(g.day,0);g.sunset=finite(g.sunset,0)
   g.cloud=p[0];g.mist=p[1];g.wind=p[3];g.wetness=finite(g.rain,p[4])
   g.lightning=0;g.lampGain=1;g.solar={x:0,y:-1,z:0}
   g.moon={x:0,y:1,z:0}
 }
 return g.climate
}
function local(g){
 const state=conditions(g)
 if(state.clock!==g.clock){
   const [weather,hour,rate]=legacy[g.clock]||legacy.Storm
   if(!state.time&&g.rain===0&&weather===0)g.wetness=0
   state.weather=weather;state.hour=hour;state.rate=rate;state.clock=g.clock
   state.auto=g.clock==='Cycle';state.quick=true
 }
 return state
}
function broadcast(g){
 const s=g.shared
 return s&&s.self!==0&&s.climate?.length===5?s.climate:null
}
function sharedHour(g,row){
 const elapsed=clamp(g.shared.time-row[3]*.001,-1,3600)
 return wrap((row[1]+elapsed*row[2]/60)/60)
}
function dynamic(h){
 // One repeatable weather front in the legacy Cycle preset. Explicit phone
 // choices fix their weather independently of the clock rate.
 return h<3?4:h<5?3:h<7?2:h<10?1:h<16?0:h<18?1:h<20?3:h<23?0:5
}
// Weather envelopes in world metres. Continuous even when crossing a district
// boundary. Keep explicit phone presets and convoy authority independent.
const cells=[[10450,1700,2480,1],[14200,-4300,3120,.87],[18150,380,2370,1],[16500,4900,1980,.62],[8900,-2510,1680,.64]]
export function stormAt(x,z,t){
 let front=0
 for(let i=0;i<cells.length;i++){
   const c=cells[i],u=x-c[0]-870*sin(t*.008+i*1.4),v=z-c[1]-520*cos(t*.006+i)
   front=max(front,c[3]*(1-smooth(.18,1,Math.hypot(u,v*1.17)/c[2])))
 }
 return front
}
function weatherIndex(s){return s.auto?dynamic(s.hour):s.weather}
export function selectPeriod(g,period){
 if(!Object.hasOwn(legacy,period))return false
 g.regionalWeather=period==='Cycle';g.cellActive=false
 conditions(g).clock=null
 g.clock=period
 local(g)
 return true
}
export function setClimate(g,name,hour,cycle=false,rate=60){
 const s=local(g),index=climates.indexOf(name)
 if(index<0||!Number.isFinite(hour))return false
 g.regionalWeather=false;g.cellActive=false
 s.hour=wrap(hour);s.rate=cycle?clamp(round(finite(rate,60)),1,600):0
 s.weather=index;s.auto=false;s.quick=false
 if(!broadcast(g)){g.weather=name;g.hour=s.hour;g.clockRate=s.rate}
 return true
}
export function clockHour(g){
 const row=broadcast(g)
 return row?sharedHour(g,row):local(g).hour
}
export function weatherName(g){
 const row=broadcast(g)
 if(g.cellActive&&!row)return g.weather
 return climates[row?row[0]:weatherIndex(local(g))]??climates[0]
}
export function packClimate(g,seconds=g.shared?.time??g.time){
 const s=local(g)
 return [weatherIndex(s),round(s.hour*60)%1440,s.rate,clamp(round(finite(seconds,0)*1000),0,2147483647),round(1000*clamp(g.wetness))]
}
export function advanceClimate(g,dt){
 const s=local(g),row=broadcast(g)
 dt=max(0,finite(dt,0));s.time+=dt
 s.hour=wrap(s.hour+s.rate*dt/3600)
 let hour=s.hour,idx=weatherIndex(s),fast=s.quick
 if(row){
   hour=sharedHour(g,row);idx=row[0];fast=false
 }else if(g.shared&&g.shared.self!==0&&legacy[g.shared.clock]){
   const m=legacy[g.shared.clock]
   hour=wrap(m[1]+g.shared.time*m[2]/3600)
   idx=m[2]?dynamic(hour):m[0];fast=true
 }
 // Adjust the visible sun along the shorter arc when the hour is scrubbed.
 const delta=wrap(hour-s.visual+12)-12
 s.visual=wrap(s.visual+delta*(1-exp(-dt*(fast?3.4:2.24))))
 const phase=(s.visual-6)*PI/12
 const sun=g.solar,moon=g.moon
 sun.x=cos(phase);sun.y=.87156*sin(phase);sun.z=.49029*sin(phase)
 moon.x=-sun.x;moon.y=-sun.y;moon.z=-sun.z
 let p=presets[idx]||presets[0]
 const t=g.shared?.time??s.time
 g.cellActive=!!(g.regionalWeather&&!g.shared&&g.x>6611&&g.x<20700&&abs(g.z)<6550)
 if(g.cellActive){
   const k=stormAt(g.x,g.z,t),water=smooth(.29,.92,k),gust=smooth(.52,1,k)
   const v=s.front??=[0,0,0,0,0]
   v[0]=.09+.91*smooth(0,.85,k);v[1]=.018+.44*k;v[2]=water
   v[3]=.12+.38*k+.5*gust;v[4]=min(1,.26+water)
   idx=water>.88?5:water>.46?4:water>.04?3:k>.24?1:0
   p=v
 }
 const blend=1-exp(-dt*(fast?1.92:.56))
 const gust=.5+.26*sin(t*.56)+.24*sin(t*.218+1.1)
 const rain=p[2]*(idx===5?.92+.08*gust:idx===4?.84+.16*gust:1)
 g.cloud+=(p[0]-g.cloud)*blend;g.wind+=(p[3]-g.wind)*blend
 g.mist+=(p[1]-g.mist)*blend;g.rain+=(rain-g.rain)*blend
 if(g.rain<.001)g.rain=0
 const day=smooth(.012,.36,sun.y),gold=(1-day)*smooth(-.204,-.023,sun.y)
 const tint=1-exp(-dt*3.6)
 g.day+=(day-g.day)*tint;g.sunset+=(gold-g.sunset)*tint
 // Residual water evaporates more slowly after dark. Legacy presets retain
 // short resets used by the garage, HUD and handling tests.
 const water=row?clamp(row[4]/1000):p[4]
 const speed=row?5:fast?1.62:water>g.wetness?.48:.082+.066*g.day
 g.wetness+=(water-g.wetness)*(1-exp(-speed*dt))
 if(g.wetness<.001)g.wetness=0
 const light=1-smooth(-.023,.27,sun.y)
 g.lampGain+=((max(light,.88*g.mist,.83*g.rain))-g.lampGain)*tint
 // Diffuse single cloud pulse, disabled by reduced motion.
 const age=(t+5.5+1.46*sin(t*.103))%19.27
 g.lightning=g.stable?0:smooth(.81,.97,g.rain)*smooth(.03,.18,age)*exp(-max(0,age-.18)*4.6)
 g.weather=climates[idx];g.hour=hour;g.clockRate=row?row[2]:s.rate
}

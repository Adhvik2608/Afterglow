// 24 s rolling buffer, 20 samples/s. Live state is restored before yielding to
// the browser so a replay cannot send historical car positions to the relay.
import {heightAt} from './terrain.js'
const fields=['x','z','a','speed','v','turn','slide','rpm','brake','throttle','day','sunset','rain','time','wing','steering','gear','driver','s']
const N=480,S=fields.length,PI=Math.PI
export class Clip{
 constructor(){
  this.data=new Float32Array(N*S);this.live=new Float64Array(S)
  this.mask=new Uint16Array(N);this.n=this.tail=0
 }
 put(g,keys){
  const base=this.tail*S
  for(let i=0;i<S;i++)this.data[base+i]=+g[fields[i]]||0
  this.mask[this.tail]=keys.mask|keys.pad
  this.tail=(this.tail+1)%N;this.n=Math.min(N,this.n+1)
 }
 index(i){return (this.tail-this.n+i+N)%N}
 sample(g,cursor){
  const i=Math.floor(cursor),a=this.index(i)*S,b=this.index(Math.min(i+1,this.n-1))*S
  let f=cursor-i
  if(Math.abs(this.data[a]-this.data[b])+Math.abs(this.data[a+1]-this.data[b+1])>25)f=0
  this.gear=g.gear
  for(let j=0;j<S;j++){
    this.live[j]=g[fields[j]]
    let delta=this.data[b+j]-this.data[a+j]
    if(j===2)delta=Math.atan2(Math.sin(delta),Math.cos(delta))
    g[fields[j]]=this.data[a+j]+delta*(j===16||j===17?0:f)
  }
 }
 restore(g){
  for(let i=0;i<S;i++)g[fields[i]]=this.live[i]
  g.gear=this.gear
 }
}
export function createDirector(g,toast){
 const clip=new Clip(),path=new Float32Array(480*6),dock=document.createElement('div')
 let count=0,tick=0,cursor=0,rate=.5,last=0,playing=true,angle=-.6,elevation=.27,range=7.8,drag=false
 dock.id='director';dock.hidden=true
 dock.innerHTML='<button data-play>Pause</button><button data-rate>½ speed</button><input aria-label="Replay timeline" type="range" min="0" step=".01"><button data-focus>Focus · Deep</button><button data-export>Export path</button><button data-close>Exit</button>'
 document.body.append(dock)
 const btn=k=>dock.querySelector('[data-'+k+']'),slider=dock.querySelector('input')
 function stop(){api.active=false;dock.hidden=true;document.body.classList.remove('replay');drag=false}
 function start(){
  if(api.active){stop();return}
  if(g.walking||clip.n<5){toast('Drive for a moment to record a clip');return}
  cursor=0;playing=true;last=count=0;btn('play').textContent='Pause'
  slider.max=clip.n-1;api.active=true;dock.hidden=false;document.body.classList.add('replay')
 }
 btn('close').onclick=stop
 btn('play').onclick=()=>{playing=!playing;btn('play').textContent=playing?'Pause':'Play'}
 btn('rate').onclick=()=>{rate=rate===.5?.25:rate===.25?1:.5;btn('rate').textContent=rate+'×'}
 btn('focus').onclick=()=>{api.focus=(api.focus+1)%3;btn('focus').textContent='Focus · '+['Deep','Portrait','Macro'][api.focus]}
 slider.oninput=()=>{cursor=+slider.value;playing=false;btn('play').textContent='Play'}
 btn('export').onclick=()=>{
   const frames=[]
   for(let i=0;i<clip.n;i++){
     const j=clip.index(i)
     frames.push([clip.mask[j],...clip.data.subarray(j*S,j*S+S)])
   }
   const data={version:1,hz:20,vehicle:g.vehicle.name,fields:['keys',...fields],frames,cameraFields:['sample','x','y','z','yawOffset','fov'],path:Array.from(path.subarray(0,count*6))}
   const a=document.createElement('a')
   a.href=URL.createObjectURL(new Blob([JSON.stringify(data)],{type:'application/json'}))
   a.download='Vesper-camera.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000)
 }
 function down(e){drag=api.active&&!dock.contains(e.target)}
 function move(e){if(drag){angle-=e.movementX*.009;elevation=Math.max(.03,Math.min(1.39,elevation+e.movementY*.006))}}
 function up(){drag=false}
 function zoom(e){if(api.active)range=Math.min(30,Math.max(3.3,range+e.deltaY*.012))}
 window.addEventListener('pointerdown',down);window.addEventListener('pointermove',move);window.addEventListener('pointerup',up);window.addEventListener('wheel',zoom)
 function step(keys){
   if(g.walking||g.garage||g.photo||api.active)return
   if(g.vehicle.id!==api.id){api.id=g.vehicle.id;clip.n=clip.tail=0}
   if(++tick%3===0)clip.put(g,keys)
 }
 function begin(t){
   if(playing&&last){cursor+=Math.min(.08,t-last)*20*rate;if(cursor>=clip.n-1)cursor=0}
   last=t;slider.valueAsNumber=cursor
   clip.sample(g,cursor)
 }
 function end(){clip.restore(g)}
 function camera(c,t,aspect){
   if(dock.hidden===!!(api.active||g.photo))dock.hidden=!api.active&&!g.photo
   if(!api.active)return
   const a=g.a+angle,d=range*Math.cos(elevation)
   c.clearViewOffset();c.aspect=aspect;c.fov=aspect<1?64:46;c.updateProjectionMatrix()
   const x=g.x-Math.sin(a)*d,z=g.z+Math.cos(a)*d,y=heightAt(g.x,g.z)
   c.position.set(x,Math.max(y+.68+range*Math.sin(elevation),heightAt(x,z)+.4),z)
   c.lookAt(g.x,y+.7,g.z)
   if(count<480){
    const k=count++*6
    path[k]=cursor;path[k+1]=c.position.x;path[k+2]=c.position.y;path[k+3]=c.position.z;path[k+4]=angle;path[k+5]=c.fov
   }
 }
 function dispose(){
   stop();dock.remove();window.removeEventListener('pointerdown',down);window.removeEventListener('pointermove',move)
   window.removeEventListener('pointerup',up);window.removeEventListener('wheel',zoom)
 }
 const api={step,start,stop,camera,begin,end,dispose,active:false,focus:0,id:-1}
 return api
}

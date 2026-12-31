// Sample by distance, so exact comparisons are possible at the same point
// in a race. The link carries no personal data, input recording or account ID.
import {levels,clamp,laps} from './track.js'
import {routeLength} from './circuit.js'
import {venues} from './tracks.js'
const routeIds=['vesper','city',...venues.map(x=>x.id)]
const count=459, split=count/9
export const prefix='#duel='
export function raceId(g){
 return (g.route&&g.route!=='vesper'&&g.route!=='city'?g.route+'-':'')+(g.city?'street':g.evo?'evo':'circuit'+g.p)+'-'+g.difficulty
}
export class Trace{
 constructor(mode,p,difficulty,route=mode===0?'city':'vesper'){
  this.route=route
  this.mode=mode;this.stage=p;this.difficulty=difficulty
  this.steps=new Uint32Array(count+1);this.lane=new Float32Array(count+1)
  this.lane[0]=-1.85
  this.length=routeLength(route)*laps
  this.per=this.length/count;this.written=0;this.prevPos=0;this.prevTime=0;this.prevX=-1.85
  this.cursor=0;this.s=0;this.x=-1.85;this.visible=false
  this.diff=0;this.lastSplit=-1;this.splitDiff=0
 }
 record(g){
  if(g.time<0)return
  const end=g.finished?this.length:g.s
  while(this.written<count&&(end>=(this.written+1)*this.per||g.finished)){
   const i=++this.written
   const ratio=clamp((i*this.per-this.prevPos)/Math.max(end-this.prevPos,.00001),0,1)
   this.steps[i]=i===count?Math.round(g.time*1000):Math.round((this.prevTime+(g.time-this.prevTime)*ratio)*1000)
   this.lane[i]=this.prevX+(g.x-this.prevX)*ratio
  }
  this.prevPos=g.s;this.prevTime=g.time;this.prevX=g.x
 }
 sample(g){
  const ms=Math.max(0,g.time*1000)
  this.visible=ms<this.steps[count]
  let i=this.cursor
  while(i<count-1&&this.steps[i+1]<ms)i++
  while(i>0&&this.steps[i]>ms)i--
  this.cursor=i
  const f=clamp((ms-this.steps[i])/(this.steps[i+1]-this.steps[i]),0,1)
  this.s=(i+f)*this.per;this.x=this.lane[i]+f*(this.lane[i+1]-this.lane[i])
  const t=clamp(g.s/this.per,0,count),j=Math.min(count-1,Math.floor(t))
  this.diff=(ms-this.steps[j]-(t-j)*(this.steps[j+1]-this.steps[j]))*.001
  const checkpoint=Math.floor(g.trace.written/split)*split
  if(checkpoint!==this.lastSplit){
   this.lastSplit=checkpoint
   this.splitDiff=(g.trace.steps[checkpoint]-this.steps[checkpoint])*.001
  }
 }
 get total(){return this.steps[count]*.001}
 encode(){
  if(this.written!==count)return ''
  let data=String.fromCharCode(2,this.mode,this.stage,levels.indexOf(this.difficulty),routeIds.indexOf(this.route))
  for(let i=1;i<=count;i++){
   let change=this.steps[i]-this.steps[i-1]
   if(change<1||change>3600000)return ''
   while(change>=65535){data+=String.fromCharCode(255,255);change-=65535}
   data+=String.fromCharCode(change>>8,change&255,clamp(Math.round(this.lane[i]*15)+128,0,255))
  }
  return btoa(data).replaceAll('/','_').replaceAll('+','-').replaceAll('=','')
 }
}
export function decode(value){
 if(!value||typeof value!=='string'||value.length>4000||!/^[a-zA-Z0-9_-]+$/.test(value))return null
 try{
   const bytes=atob(value.replaceAll('_','/').replaceAll('-','+'))
   const mode=bytes.charCodeAt(1),p=bytes.charCodeAt(2),difficulty=levels[bytes.charCodeAt(3)]
   const version=bytes.charCodeAt(0)
   if((version!==1&&version!==2)||!difficulty||mode>2||p<1||p>20||mode===0&&p!==1||mode===2&&p!==20)return null
   const route=version===1?(mode===0?'city':'vesper'):routeIds[bytes.charCodeAt(4)]
   if(!route||mode===0&&route!=='city')return null
   const t=new Trace(mode,p,difficulty,route)
   let j=version===1?4:5
   for(let i=1;i<=count;i++){
     let dt=0,word
     do{
       if(j+3>bytes.length)return null
       word=bytes.charCodeAt(j++)*256+bytes.charCodeAt(j++);dt+=word
     }while(word===65535)
     if(dt<Math.floor(t.per*1000/120)||dt>3600000)return null
     t.steps[i]=t.steps[i-1]+dt;t.lane[i]=(bytes.charCodeAt(j++)-128)/15
   }
   if(j!==bytes.length)return null
   t.written=count
   return t
 }catch{return null}
}

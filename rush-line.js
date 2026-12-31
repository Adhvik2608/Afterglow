import {Trace} from './challenge.js'
// 153 intervals along the same Vesper course. Two bytes per elapsed
// millisecond delta and one for lateral position. Keep this in the URL
// fragment so the recording is not included in the HTTP request.
export function rushTrace(){
 const t=new Trace(1,1,'racer')
 t.length/=3;t.per/=3
 return t
}
export function packLine(t){
 if(t.written!==459)return ''
 let data=''
 for(let i=3;i<=459;i+=3){
   const ms=t.steps[i]-t.steps[i-3]
   if(ms<90||ms>65535)return ''
   const lane=128+Math.round(t.lane[i]*15)
   if(lane<0||lane>255)return ''
   data+=String.fromCharCode(ms>>8,ms&255,lane)
 }
 return btoa(data).replaceAll('+','-').replaceAll('/','_')
}
export function unpackLine(code){
 if(typeof code!=='string'||code.length!==612||!/^[a-zA-Z0-9_-]+$/.test(code))return null
 const data=atob(code.replaceAll('-','+').replaceAll('_','/'))
 const t=rushTrace()
 for(let i=0;i<data.length;i+=3){
   const delta=data.charCodeAt(i)*256+data.charCodeAt(i+1)
   const end=(data.charCodeAt(i+2)-128)/15
   if(delta<90||Math.abs(end)>8.25)return null
   for(let j=1;j<=3;j++){
     t.steps[i+j]=t.steps[i]+Math.round(delta*j/3)
     t.lane[i+j]=t.lane[i]+(end-t.lane[i])*j/3
   }
 }
 t.written=459
 return t
}

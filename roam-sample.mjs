import {createDrive} from './roam-drive.js'
for(let level of ['novice','pro','legend']){
 let n=0
 for(let u of [116,110,104,100,96,92,84])for(let m of [250,242,236,230,224,218,212]){
 const {g,step}=createDrive(level,{assist:'full'})
 const keys=new Set(['KeyW'])
 let phase=0,log=[]
 for(let i=0;i<60*24;i++){
   const x=g.x,z=g.z,a=g.a,v=g.speed
   if(!phase&&z<-40){phase=1;keys.add('ShiftLeft')}
   if(phase===1&&z<-u){phase=2;keys.add('KeyD');keys.add('Space');keys.delete('ShiftLeft')}
   if(phase===2&&a>1.35){phase=3;keys.delete('KeyD');keys.delete('Space');keys.add('ShiftLeft')}
   if(phase===3&&x>m){phase=4;keys.add('KeyA');keys.add('Space');keys.delete('ShiftLeft')}
   if(phase===4&&a<.22){phase=5;keys.delete('KeyA');keys.delete('Space')}
   if(phase===5&&z<-235){phase=6;keys.delete('KeyW');keys.add('KeyS')}
   if(phase===6&&v<1){phase=7;keys.clear()}
   if(i%60===0)log.push([i/60,x|0,z|0,(a*57)|0,v|0,g.place,g.phase,g.closest|0,g.calm|0].join(' '));step(1/60,keys,(e,c)=>{if(e==='payday')n++})
   if(g.job)break
 }
 if(u===104&&m===230)console.log(log.join('\n'))
 }
 console.log(level,n)
}

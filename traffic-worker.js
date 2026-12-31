// Protocol 1: one transferable Float32Array(1024) per direction. The worker
// returns the same storage with rows enriched in-place. No JSON or requests.
// Header: tick, cars, walkers, patrol capacity, driver x/z, work ms, visits.
// Cars: x,z,sin,cos,heading,speed,pass,target x/z | flags, speed cap, next turn.
// Walkers and patrols: x,z,enabled. A maximum of 60 + 48 + 5 subjects.
// Offsets 887..946 hold turn intentions; 947..994 return crossing risks.
// A zero sent from the worker is the initialization handshake.
//
// The entire closure is self-contained to work as a Blob on both file:// and
// the hosted single-file site. Keep dependency imports outside this function.
export function trafficKernel(){
 const head=new Int16Array(32*32),next=new Int16Array(113)
 const east=new Int8Array([0,1,0,-1]),south=new Int8Array([-1,0,1,0])
 const {min,max,abs,sin,floor}=Math
 // 40 m cells in a wraparound table cover arbitrarily distant districts.
 // Wrap each axis independently across the seams. The metric filters below
 // reject any unrelated agents sharing the same hash entry.
 function cell(x,z){return (floor(x/40)&31)|((floor(z/40)&31)<<5)}
 function solve(data){
  const begin=performance.now(),n=data[1],walkers=data[2],count=60+walkers+data[3]
  head.fill(-1)
  let visits=0
  for(let i=0;i<count;i++){
    if(i>=n&&i<60)continue
    const k=i<60?8+12*i:728+(i-60)*3
    // Elevated traffic has its own lane solver, so a car on the deck
    // cannot block a zebra crossing or a queue on the street beneath it.
    if(i<60&&data[k+6]<0)continue
    if(i>=60&&!data[k+2])continue
    const id=cell(data[k],data[k+1])
    next[i]=head[id];head[id]=i
  }
  for(let i=0;i<n;i++){
    const k=8+i*12,x=data[k],z=data[k+1],f=data[k+2],h=data[k+3]
    const dir=data[k+4],v=data[k+5],pass=data[k+6],nx=data[k+7],nz=data[k+8]
    const range=(nx-x)*f-(nz-z)*h
    // Cache routing one crossing ahead. Results stay valid until the target
    // or approach direction changes. Interceptors remain reactive on main.
    const approach=data[887+i],turn=(dir+approach+4)%4
    const tx=nx+east[turn]*132,tz=nz+south[turn]*132
    let best=-1e6,choice=turn
    for(let j=0;j<4;j++){
      if(j===(turn+2)%4||abs(tx+east[j]*132)>6600||abs(tz+south[j]*132)>6600)continue
      if(abs(tx+east[j]*132)===6600&&abs(tz+south[j]*132)===6600)continue
      const score=(j===turn?.25:0)+sin(i*713+tx*.37+tz*.69+j*3.14*.48)
      if(score>best){choice=j;best=score}
    }
    data[k+11]=choice===turn?0:(choice-turn+4)%4===1?1:-1
    let flags=0,cap=100
    if((data[4]-x)**2+(data[5]-z)**2<190*190){
      const center=cell(x,z)
      // Largest neighborhood is the 37 m emergency yield radius. Three
      // adjacent cells per axis cover every candidate at 40 m resolution.
      for(let dz=-32;dz<=32;dz+=32)for(let dx=-1;dx<=1;dx++){
        for(let j=head[((center+dx)&31)|((center+dz)&992)];j!==-1;j=next[j]){
          if(i===j)continue
          visits++
          const b=j<60?8+j*12:728+(j-60)*3
          const ux=data[b]-x,uz=data[b+1]-z,dist=ux*f-uz*h,side=ux*h+uz*f
          if(j>=60+walkers){
            if(ux*ux+uz*uz<37*37&&abs(side)<7.7){flags|=4;cap=min(cap,5)}
          }else if(j>=60){
            if(dist>0&&dist<21&&abs(side)<5.8)cap=min(cap,max(0,(dist-5)*1.1))
          }else{
            if(dist< -16||dist>29||abs(side)>7)continue
            const aligned=dir===data[b+4]
            if(aligned&&dist<16&&abs(side+(pass-1)*3.6)<2.38)flags|=2
            if(aligned&&dist<14&&abs(side+pass*3.6)<2.1)flags|=8
            if(dist<=0||abs(side)>2.5||aligned&&dist<2.35&&abs(side)>1.85)continue
            if(range>45&&range<110&&v>data[b+5]+.8&&aligned&&data[b+6]<.25&&dist>7)flags|=1
            // When two opposing turns meet nose-to-nose, the lower
            // slot proceeds only after the other driver has stopped.
            if(aligned&&dist<29){
              const speed=max(0,data[b+5]),gap=dist-5.65
              cap=min(cap,gap<=0?0:max(0,speed+(gap-.94*v)*.83))
            }else if(!aligned&&dist<14&&(i>j||dist<8&&data[b+5]>1.2))cap=min(cap,max(0,(dist-5.65)*1.16))
          }
        }
      }
    }
    data[k+9]=flags;data[k+10]=cap
  }
  // Predict through traffic entering a sidewalk ramp. A walker about to
  // cross waits for a safe gap, even when their signal has turned green.
  for(let i=0;i<walkers;i++){
    const k=728+i*3,x=data[k],z=data[k+1],center=cell(x,z)
    let risk=0
    if((data[4]-x)**2+(data[5]-z)**2<148*148)
    for(let dz=-32;dz<=32;dz+=32)for(let dx=-1;dx<=1;dx++){
      for(let j=head[((center+dx)&31)|((center+dz)&992)];j!==-1;j=next[j]){
        if(j>=60)continue
        visits++
        const b=8+j*12,ux=x-data[b],uz=z-data[b+1],f=data[b+2],h=data[b+3]
        const ahead=ux*f-uz*h,side=abs(ux*h+uz*f)
        if(ahead<0||ahead>min(38,data[b+5]*1.72+2.5)||data[b+5]<2.5)continue
        if(side<3.2)risk=2
        else if(side<9)risk=max(risk,1)
      }
    }
    data[947+i]=risk
  }
  data[6]=performance.now()-begin;data[7]=visits
 }
 return solve
}
export function workerSource(){
 return 'const solve=('+trafficKernel.toString()+')(),out=[null];onmessage=function(e){const data=e.data;solve(data);out[0]=data.buffer;postMessage(data,out)};postMessage(0)'
}
function pack(g,data){
 data[0]=g.frame;data[1]=g.count;data[2]=g.walkers;data[3]=g.cops.length;data[4]=g.x;data[5]=g.z
 for(let i=0;i<g.count;i++){
  const c=g.traffic[i],k=8+i*12
  data[k]=c.x;data[k+1]=c.z;data[k+2]=Math.sin(c.a);data[k+3]=Math.cos(c.a)
  data[k+4]=c.dir;data[k+5]=c.v;data[k+6]=c.roadY>1.65?-1:c.pass;data[k+7]=c.nx;data[k+8]=c.nz
  data[887+i]=c.turnIntent
 }
 for(let i=0;i<g.walkers;i++){
  const p=g.crowd[i],k=728+3*i
  data[k]=p.x;data[k+1]=p.z;data[k+2]=+p.cross
 }
 for(let i=0;i<g.cops.length;i++){
  const p=g.cops[i],k=728+3*(i+g.walkers)
  data[k]=p.x;data[k+1]=p.z;data[k+2]=+p.alive
 }
}
export class TrafficAI{
 constructor(){
   this.current=new Float32Array(1024)
   this.staged=new Float32Array(1024)
   this.out=new Float32Array(1024)
   this.transfer=[null]
   this.local=trafficKernel()
   this.mode='Local';this.worker=null;this.url=''
   this.ready=false;this.busy=false;this.sent=-1;this.returned=-1
   this.due=0;this.seeded=false;this.boot=0;this.lastCount=-1;this.lastWalkers=-1
   this.cpuMs=this.workerMs=this.jobs=this.replies=this.fallbacks=this.queries=0
   this.startTick=-1;this.busySince=0
 }
 open(){
   if(typeof Worker!=='function'||typeof Blob!=='function'||typeof URL==='undefined'||typeof URL.createObjectURL!=='function')return
   try{
    this.url=URL.createObjectURL(new Blob([workerSource()],{type:'text/javascript'}))
    const port=this.worker=new Worker(this.url,{name:'Vesper street AI'})
    this.mode='Starting';this.boot=performance.now()
    port.onmessage=e=>{
     if(this.worker!==port)return
     if(e.data===0){this.releaseURL();this.ready=true;this.mode='Worker';return}
     if(!(e.data instanceof Float32Array)||e.data.length!==1024||!this.busy||e.data[0]!==this.sent){this.close();return}
     this.out=e.data;this.busy=false;this.returned=e.data[0]
     this.workerMs=e.data[6];this.replies++
    }
    port.onerror=e=>{e.preventDefault?.();this.close()}
    port.onmessageerror=()=>this.close()
   }catch{this.close()}
 }
 releaseURL(){if(this.url){URL.revokeObjectURL(this.url);this.url=''}}
 close(){
   if(this.worker){
    this.worker.onmessage=this.worker.onmessageerror=this.worker.onerror=null
    this.worker.terminate();this.worker=null
   }
   this.releaseURL();this.ready=this.busy=false;this.returned=-1;this.mode='Local'
 }
 dispose(){this.close();this.mode='Closed'}
 tick(g,pressure){
   if(this.mode==='Closed')return
   if(this.startTick===-1&&g.count>=8){
     this.startTick=g.frame
     this.open()
   }
   if(this.worker&&((!this.ready&&performance.now()-this.boot>2500)||(this.busy&&performance.now()-this.busySince>1200)))this.close()
   if(!g.count){this.seeded=false;this.lastCount=0;return}
   const reset=!this.seeded||this.lastCount!==g.count||this.lastWalkers!==g.walkers||
     (g.x-this.current[4])**2+(g.z-this.current[5])**2>90*90
   if(!reset&&g.frame<this.due)return
   if(reset){
    this.seeded=true;this.lastCount=g.count;this.lastWalkers=g.walkers
    pack(g,this.current);this.local(this.current)
   }else{
    // Always apply the prior scheduled snapshot. When an answer misses its
    // deadline, run the identical kernel on its local backup. Never wait, add
    // catch-up jobs, or apply a late answer from an older generation.
    if(this.returned===this.staged[0]&&!this.busy)this.current.set(this.out)
    else{
      this.local(this.staged);this.current.set(this.staged)
      if(this.ready)this.fallbacks++
    }
   }
   this.queries=this.current[7]
   this.due=g.frame+(pressure>=2?5:3)
   pack(g,this.staged)
   if(this.ready&&!this.busy){
    this.out.set(this.staged);this.transfer[0]=this.out.buffer
    this.sent=this.staged[0];this.returned=-1;this.busy=true;this.busySince=performance.now()
    try{this.worker.postMessage(this.out,this.transfer);this.jobs++}catch{this.close()}
   }
 }
 valid(c){
   const data=this.current,k=8+c.id*12
   return this.seeded&&c.id<data[1]&&data[k+4]===c.dir&&data[k+7]===c.nx&&data[k+8]===c.nz
 }
}

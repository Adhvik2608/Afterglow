// Quantized snapshots use integer centimetres and milliradians. Every
// render-frame sample reads these preallocated slots without a JSON parse.
import {pushMotion,playMotion} from './motion-window.js'
import net from './netcode.json' with {type:'json'}
const R=net.convoy, {cos,sin,atan2,round,min,max}=Math
// Both cars and walkers can travel past the road network.
const coordinate=n=>max(-2147483647,min(2147483647,round(n*100)))
export function encodePose(buffer,g,sequence){
  const c=g.walking?g.park:g
  buffer[0]=sequence
  buffer[1]=coordinate(c.x);buffer[2]=coordinate(c.z)
  buffer[3]=round(atan2(sin(c.a),cos(c.a))*1000)
  buffer[4]=g.walking?0:round(g.speed*100)
  buffer[5]=g.paint&0xffffff;buffer[6]=g.vehicle.id
  buffer[7]=(g.brake>.15?1:0)|(g.walking?2:0)|(Math.abs(g.slipAngle)>.124?4:0)|(g.walking&&g.room?8:0)
  return buffer
}
// An optional side channel leaves the eight-field pose and delta mask intact.
// A parked car retains its own elevation even as the driver climbs away.
export function encodeVehicleY(g){
 return Number.isFinite(g.vehicleY)?max(-1000000,min(1000000,round(g.vehicleY*100))):undefined
}
// Walking clients retain the parked car in the ordinary pose, and send
// this independent, optional actor sample only while out of the vehicle.
export function encodeFoot(out,g){
  if(!g.walking)return null
  const driver=g.drivers[g.driver]
  out[0]=coordinate(g.x);out[1]=coordinate(g.z)
  out[2]=round(atan2(sin(g.a),cos(g.a))*1000)
  out[3]=round(max(-16,min(16,g.speed))*100)
  out[4]=g.driver;out[5]=driver.outfit%5;out[6]=+driver.hat
  out[7]=round(max(0,min(4.99,g.character.height||0))*100)
  // The optional ninth field disambiguates floors above the same x/z.
  // Jump height stays relative for animation on both client generations.
  const floor=g.character.floorY
  if(Number.isFinite(floor))out[8]=max(-1000000,min(1000000,round(floor*100)))
  else if(out.length>8)out.length=8
  return out
}
export class PeerPool {
  constructor(){
    this.list=Array.from({length:R.capacity},()=>({
      x:0,z:0,a:0,sx:0,sz:0,sa:0,dx:0,dz:0,da:0,v:0,id:0,rgb:0,flags:0,
      vehicleY:undefined,fromY:0,toY:0,seen:0,seq:0,until:0,t0:0,show:false,marker:false,
      walk:false,floorY:undefined,fromFloor:0,toFloor:0,wx:0,wz:0,wa:0,wy:0,wv:0,hx:0,hz:0,ha:0,hy:0,
      tx:0,tz:0,ta:0,ty:0,driver:0,outfit:0,hat:0,phase:0
    }))
    this.rendered=new Uint8Array(R.capacity)
    this.reset()
  }
  reset(){
    this.rendered.fill(0);this.cursor=0
    for(let i=0;i<this.list.length;i++){
      const p=this.list[i]
      p.touching=false;p.estimate=p.correction=null;p.motion=p.source=null;p.wantsUntil=0;p.pulses=0;p.fast=false;p.fastUntil=0;p.name=p.session=null;p.vehicleY=undefined;p.show=false;p.walk=false;p.marker=false;p.seq=0;p.seen=-Infinity;p.until=-Infinity
    }
  }
  accept(near,far,now,count=near.length,vehicleY,fast=false,pulse=null){
    for(let j=0;j<count;j++){
      const f=near[j],p=this.list[f[0]]
      if(!p||f.length!==10||!fast&&(now<p.fastUntil||!pulse&&f[1]<=p.seq&&now<p.until))continue
      const source=pulse||p.source
      const stamp=source&&(fast?f[1]:source.stamp)
      if(stamp&&stamp<=p.motion?.last)continue
      if(fast)p.fastUntil=now+235
      p.fast=fast
      const x=f[2]*.01,z=f[3]*.01,a=f[4]*.001
      const snap=!p.show||!stamp&&(now-p.seen>950||(p.x-x)**2+(p.z-z)**2>35*35)
      const cm=vehicleY?.[j]
      if(stamp){
        if(!fast){p.netSlide=source.side;p.netYaw=source.turn;p.netLift=source.lift}
        pushMotion(p,stamp,now,x,z,(cm||0)*.01,a,f[5]*.01,p.netSlide||0,p.netYaw||0,p.netLift||0,fast,pulse?.rtt)
      }
      if(Number.isSafeInteger(cm)&&Math.abs(cm)<=1000000){
        p.toY=cm*.01
        if(snap||p.vehicleY===undefined)p.vehicleY=p.toY
        p.fromY=p.vehicleY
      }else p.vehicleY=undefined
      if(!fast&&!pulse)p.seq=f[1]
      p.v=f[5]*.01;p.rgb=f[6];p.id=f[7];p.flags=f[8]
      if(!(p.flags&2)||snap)p.walk=false
      p.seen=stamp?now:now-f[9];p.t0=now
      p.sx=snap?x:p.x;p.sz=snap?z:p.z;p.sa=snap?a:p.a
      p.dx=x-p.sx;p.dz=z-p.sz;p.da=atan2(sin(a-p.sa),cos(a-p.sa))
      p.x=p.sx;p.z=p.sz;p.a=p.sa;p.show=p.marker=true
      p.until=p.seen+R.markerExpiryMs
    }
    for(let j=0;j<far.length;j+=3){
      const p=this.list[far[j]]
      if(!p||now<p.fastUntil||p.motion&&now-p.seen<430)continue
      p.motion=null
      p.vehicleY=undefined;p.x=far[j+1];p.z=far[j+2];p.seq=p.flags=0;p.show=false;p.walk=false;p.marker=true;p.until=now+R.markerExpiryMs
    }
  }
  walkers(frames,fast=false,pulse=false){
    if(!Array.isArray(frames))return
    for(let i=0;i<frames.length&&i<R.capacity;i++){
      const f=frames[i],p=this.list[f[0]]
      if(!p||!p.show||!fast&&(performance.now()<p.fastUntil||!pulse&&p.motion&&p.source?.stamp!==p.motion.last)||!(p.flags&2)||f.length!==9&&f.length!==10)continue
      if(f.length===10&&(!Number.isSafeInteger(f[9])||Math.abs(f[9])>1000000))continue
      const x=f[1]*.01,z=f[2]*.01,a=f[3]*.001,y=f[8]*.01
      const snap=!p.walk||(x-p.wx)**2+(z-p.wz)**2>100
      if(f.length===10){
        p.toFloor=f[9]*.01
        if(snap||p.floorY===undefined)p.floorY=p.toFloor
        p.fromFloor=p.floorY
      }else p.floorY=undefined
      if(snap){
        p.wx=x;p.wz=z;p.wa=a;p.wy=y
      }
      p.walk=true;p.hx=p.wx;p.hz=p.wz;p.ha=p.wa;p.hy=p.wy
      p.tx=x-p.wx;p.tz=z-p.wz;p.ta=atan2(sin(a-p.wa),cos(a-p.wa));p.ty=y-p.wy
      p.wv=f[4]*.01;p.driver=f[5];p.outfit=f[6];p.hat=f[7]
    }
  }
  // Bound integration work for mass arrivals, exits and AOI crossings.
  // Intermediate updates coalesce in-place, so a saturated queue cannot grow.
  reconcile(x,z,radius,low){
    const limit=low?R.ecoSpawnLimit:R.spawnLimit
    let changed=0
    for(let n=0;n<R.capacity;n++){
      const i=this.cursor
      this.cursor=(i+1)%R.capacity
      const p=this.list[i]
      const requested=+(p.show&&!p.motion?.cut&&((p.x-x)**2+(p.z-z)**2<=radius*radius||p.walk&&(p.wx-x)**2+(p.wz-z)**2<=radius*radius))
      if(this.rendered[i]===requested)continue
      this.rendered[i]=requested
      if(++changed>=limit)break
    }
    return changed
  }
  sample(now){
    // Sample continuously. Rounding down at 60 Hz duplicates frames on high-refresh displays.
    for(let i=0;i<this.list.length;i++){
      const p=this.list[i]
      if(!p.marker)continue
      if(now>p.until){p.show=p.marker=false;p.seq=0;continue}
      if(!p.show||p.until===Infinity)continue
      if(now-p.seen>(p.motion?2200:1200)){p.show=false;continue}
      const t=max(0,now-p.t0),u=min(1,t/(p.fast?45:1000/R.sendHz))
      const delta=max(0,min(R.maxExtrapolationSeconds,(now-p.seen)*.001-1/R.sendHz))*p.v
      if(p.walk){
        const x=p.hx+p.tx*u,z=p.hz+p.tz*u
        p.phase+=Math.min(.65,Math.hypot(p.wx-x,p.wz-z)*3.1)
        if(p.floorY!==undefined)p.floorY=p.fromFloor+(p.toFloor-p.fromFloor)*u
        p.wx=x;p.wz=z;p.wy=p.hy+p.ty*u;p.wa=p.ha+p.ta*u
      }
      if(p.motion){playMotion(p,now);continue}
      if(p.vehicleY!==undefined)p.vehicleY=p.fromY+(p.toY-p.fromY)*u
      if(p.session){
        // Integrate velocity once from the accepted sample, blending only
        // the correction. Repeated HTTP frames cannot rewind direct poses.
        const horizon=min(p.fast?.115:.26,max(0,(now-p.seen)*.001))
        const blend=Math.exp(-t/(p.fast?24:72))
        const theta=p.sa+p.da,turn=(p.netYaw||0)*horizon
        const s=sin(theta+turn*.5),c=cos(theta+turn*.5),side=p.netSlide||0
        p.a=theta+turn-p.da*blend
        p.x=p.sx+p.dx+(s*p.v+c*side)*horizon-p.dx*blend
        p.z=p.sz+p.dz+(s*side-c*p.v)*horizon-p.dz*blend
        if(p.fast&&p.vehicleY!==undefined)p.vehicleY+=(p.netLift||0)*horizon*u
        continue
      }
      p.a=p.sa+p.da*u
      p.x=p.sx+p.dx*u+sin(p.a)*delta
      p.z=p.sz+p.dz*u-cos(p.a)*delta
    }
  }
  showMeet(vehicles){
    this.reset()
    for(let i=0;i<R.capacity-1;i++){
      const col=i%4,row=i>>2,p=this.list[i],car=vehicles[i%vehicles.length]
      p.x=(col===0?-8.3:col===1?-4.9:col===2?4.9:8.3)
      p.z=76-row*6.1
      p.a=(col<2?1:-1)*(row%2?.32:Math.PI-.32)
      p.rgb=car.paint;p.id=car.id;p.flags=0;p.walk=false;p.show=p.marker=true;p.until=Infinity
    }
  }
}

// HTTP can occasionally deliver stale data through a delayed response. Decode
// only against the confirmed key, then publish a complete batch of poses.
export class ConvoyDecoder {
  constructor(){
    this.key=new Float64Array(60*8)
    this.batch=Array.from({length:60},()=>new Float64Array(10))
    this.reset()
  }
  reset(){this.base=this.seq=0;this.key.fill(0)}
  apply(msg,pool,arrival){
    if(msg?.world?.radio&&!(msg.seq<=this.seq))for(const r of msg.world.radio){
      const p=pool.list[r[0]]
      if(!p)continue
      if((p.source?.id??p.session)!==r[1]){
        p.motion=null;p.fastUntil=0;p.seq=0
      }
      p.source=r[7]?{id:r[1],side:r[3]*.01,turn:r[4]*.001,stamp:r[7],lift:r[8]*.01}:null
    }
    if(!Array.isArray(msg?.far)||msg.far.length>180||msg.far.length%3)return false
    if(msg.seq===undefined&&Array.isArray(msg.near)){
      pool.accept(msg.near,msg.far,arrival,msg.near.length,msg.vehicleY)
      return true
    }
    if(!Number.isSafeInteger(msg.seq)||msg.seq<=this.seq)return false
    if(msg.base===msg.seq&&Array.isArray(msg.near)&&msg.near.length<=60){
      this.key.fill(0)
      for(let j=0;j<msg.near.length;j++){
        const row=msg.near[j]
        if(!row||row.length!==10||!Number.isInteger(row[0])||row[0]<0||row[0]>=60){this.reset();return false}
        for(let k=0;k<8;k++)this.key[row[0]*8+k]=row[k+1]
      }
      this.seq=this.base=msg.seq
      pool.accept(msg.near,msg.far,arrival,msg.near.length,msg.vehicleY)
      return true
    }
    if(!this.base||this.base!==msg.base){this.base=0;return false}
    const stream=msg.delta
    if(!Array.isArray(stream)||stream.length>600)return false
    let n=0,i=0
    while(i<stream.length){
      const bits=stream[i++],slot=bits&63
      if(!Number.isInteger(bits)||bits<0||bits>16383||slot>=60||n>=60||i===stream.length)return false
      const row=this.batch[n++]
      row[0]=slot;row[9]=stream[i++]
      for(let k=0;k<8;k++){
        const diff=bits&(1<<(k+6))?stream[i++]:0
        if(!Number.isSafeInteger(diff))return false
        row[k+1]=this.key[slot*8+k]+diff
      }
    }
    this.seq=msg.seq
    pool.accept(this.batch,msg.far,arrival,n,msg.vehicleY)
    return true
  }
}

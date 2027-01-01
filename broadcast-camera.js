import {Euler} from 'three'
import {active,pointTo,clamp,mix,V,bend,wrap,yaw,pitch,roll} from './circuit.js'
const {abs,atan,exp,max,min,PI,floor,round,cos,sin}=Math
const smooth=x=>{x=clamp(x,0,1);return x*x*(3-2*x)}
const plans=new WeakMap()
// Fit the nose, wing and rear tyres with safe space for the speed readout.
// Use the loaded chassis axes, not a world-aligned rectangle on banked turns.
function lensGuard(){
 const attitude=new Euler(),p=V(),right=V(),back=V(),base=V(),up=V()
 return (camera,g,aspect)=>{
   const ride=g.chassis
   attitude.set(pitch(g.s)+(ride?.pitch||0),yaw(g.s)-(g.grid[0].turn||0)*.12+(ride?.kick||0),roll(g.s)+(ride?.roll||0),'YXZ')
   right.set(1.14,0,0).applyEuler(attitude)
   back.set(0,0,2.79).applyEuler(attitude)
   up.set(0,1.16,0).applyEuler(attitude)
   pointTo(base,g.s,g.x,.01+(ride?.heave||0))
   camera.updateMatrixWorld()
   let fit=0
   for(let i=0;i<8;i++){
     p.copy(base).addScaledVector(right,i&1?1:-1).addScaledVector(back,i&2?1:-1)
     if(i&4)p.add(up)
     p.applyMatrix4(camera.matrixWorldInverse)
     fit=max(fit,max(abs(p.x)/(.87*aspect),abs(p.y)/.76)/max(.1,-p.z))
   }
   return fit
 }
}

// Space stations by visibility along the course. A long straight has room
// for a telephoto pan, a tight bend needs an earlier handoff. Integrate
// around a full lap before spacing the mounts so the last shot also fits.
export function cameraPlan(){
 if(plans.has(active))return plans.get(active)
 const count=Math.ceil(active.L/4),ds=active.L/count
 const weight=new Float64Array(count+1)
 for(let i=0;i<count;i++){
   const s=i*ds
   const curve=max(abs(bend(s,14)),abs(bend(s+18,20)),abs(bend(s-18,20)))
   weight[i+1]=weight[i]+ds/(142-77*smooth(curve*55))
 }
 const n=max(3,round(weight[count])),pitch=weight[count]/n,shots=[]
 for(let i=0,k=0;i<n;i++){
   const key=(i+.255)*pitch
   while(k+1<count&&weight[k+1]<key)k++
   const s=(k+(key-weight[k])/(weight[k+1]-weight[k]))*ds
   const curve=bend(s,28),turn=smooth(abs(curve)*53)
   const side=turn>.14?(curve>0?-1:1):i%4<2?1:-1
   // An elevated camera can see the exit over the outside wall. Low
   // lenses stay inside the catch fence. A short rail eases the fastest pans.
   const crane=i%4===2||turn>.5
   const height=crane?7.25+turn*2.55:i%3===1?4.4:2.28
   shots.push({s,side,height,turn,rail:i%3===0?0:crane?2.6:4.3,span:crane?7.3:5.9})
 }
 for(let i=0;i<n;i++){
   const c=shots[i],next=shots[(i+1)%n]
   const gap=wrap(next.s-c.s,active.L)
   // Hold the departing angle long enough to see the rear wing, leaving
   // a longer approach to the next camera.
   c.end=c.s+gap*(.43+.055*c.turn)
 }
 plans.set(active,shots)
 return shots
}
function locate(shots,s){
 const lap=floor(s/active.L),at=s-lap*active.L
 let i=0
 while(i<shots.length&&shots[i].end<=at)i++
 if(!i&&shots.at(-1).end-active.L>at)i--
 return lap*shots.length+i
}

// One scene submission per displayed frame. Only during the short dissolve
// do we interleave two live views. Both lenses follow the current simulation.
// The compositor receives the incoming weight separately from the draw order.
export function broadcastCamera(){
 const aim=V(),focus=V(),forward=V()
 const guard=lensGuard()
 const edit={blend:1,outgoing:false,station:0,rendered:0}
 let previous=null,route=null,last=0,index=0,age=0,duration=0,frame=0
 let battle=0,braking=0,speed=0,edge=0
 return function follow(camera,g,dt,aspect,height=0){
   if(!g){previous=null;edit.blend=1;edit.outgoing=false;return edit}
   const shots=cameraPlan(),n=shots.length,s=g.s,x=g.x
   const cut=g!==previous||route!==active||abs(s-last)>25||s<last-4
   const pace=clamp(g.v/80,0,1),steady=g.stable
   let pair=0
   for(let i=1;i<g.grid.length;i++){
     const c=g.grid[i],gap=c.s-s
     if(c.done||abs(gap)>24||abs(c.x-x)>9)continue
     const d=min(abs(gap),abs(gap+((c.v||0)-g.v)*.28))
     pair=max(pair,smooth((12-d)/8)*smooth((9-abs(c.x-x))/3))
   }
   if(cut){
     index=locate(shots,s);age=duration=frame=0
     speed=pace;edge=x;battle=pair;braking=g.brake||0
   }else{
     speed=mix(speed,pace,1-exp(-dt*4.5))
     edge=mix(edge,x,1-exp(-dt*9))
     battle=mix(battle,pair,1-exp(-dt*(pair>battle?6:2.3)))
     braking=mix(braking,g.brake||0,1-exp(-dt*4))
     const end=shots[wrap(index,n)].end+floor(index/n)*active.L
     if(s>=end&&age>=duration){
       index++;age=0;frame=0
       duration=steady?.29:.23-.055*speed
     }
   }
   previous=g;route=active;last=s
   age+=max(0,dt)
   const blending=age<duration
   edit.blend=blending?smooth(age/duration):1
   edit.outgoing=blending&&!!(frame++%2)
   edit.station=index
   const which=edit.rendered=index-Number(edit.outgoing)
   const shot=shots[wrap(which,n)]
   const anchor=shot.s+floor(which/n)*active.L
   const delta=s-anchor
   const fly=Math.tanh(delta/11)
   const mount=anchor+shot.rail*fly
   const side=shot.side,bank=side*8.46
   const near=1-smooth((abs(delta)-4)/27)
   // Raise the lens before an inside pass can fill the entire screen.
   // Anticipate lane changes, but never apply a divergent last-frame zoom.
   const inside=smooth((side*edge-1.4)/5.8)
   const high=max(shot.height,steady?6.65:0)
   const rise=high+height*.38+near*inside*max(0,6.95-high)+
     (steady?0:1.75*battle+.83*braking)
   pointTo(camera.position,mount,bank,rise)
   pointTo(focus,s,x,.64)
   pointTo(forward,s+5,x,.64)
   // Pan with a little nose room at the apex of the pass. Long shots
   // converge to the same frame centre for a clean change of angle.
   const lead=(.25+near*(.52+.61*speed))*(steady?.65:1)*(1-.57*near*inside)
   aim.copy(focus).lerp(forward,lead/5)
   aim.y+=.33+.13*near
   // A near-vertical look-at loses its heading if gravity alone is up.
   // Blend toward the inward track normal before the car passes directly
   // beneath the lens. Keep the horizon level on the long shots.
   const overhead=smooth((side*edge-1.1)/6)*near
   const normal=side*overhead*6.8/rise,heading=yaw(mount)
   camera.up.set(-normal*cos(heading),1,normal*sin(heading)).normalize()
   camera.lookAt(aim)
   // Compensate optically for distance, letting the subject grow during
   // the pass. Widen in a duel without tying the lens to wheel jitter.
   const distance=max(1,camera.position.distanceTo(aim))
   const half=shot.span+.92*(1-near)+2.18*battle+.53*braking+(steady?.64:0)
   const vertical=max(3.45+2.05*near*inside,half/max(.53,aspect))
   camera.fov=clamp(atan(max(vertical/distance,guard(camera,g,aspect)))*360/PI,4.4,144)
   return edit
 }
}

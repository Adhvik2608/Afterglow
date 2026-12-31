// World-space contact particles feed the player's existing two-bone IK.
// Only an unbalanced player runs the solver. Arms and legs have soft reach
// limits, the pelvis-to-neck span is rigid and the head stays above the hip.
import {heightAt} from './terrain.js'
const {sin,cos,min,max,hypot,abs,exp,ceil}=Math
const clamp=(x,l,h)=>min(h,max(l,x))
function ease(x){x=clamp(x,0,1);return x*x*(3-2*x)}
export const balanceLimits={sprint:5.7,lip:.142,barrier:.47,grade:.85,descent:.87,fall:11.6,bail:8,tapMs:420}
export function balanceState(){
 // Hip, neck, ankles, hands. Inverse mass controls how strongly each
 // endpoint yields to a constraint. All buffers survive the next impact.
 return {active:false,stage:'idle',weight:0,points:Array.from([.185,.181,.078,.078,.062,.062],
   (radius,i)=>({x:0,y:0,z:0,radius,inverse:i===0?.28:i===1?.42:1}))}
}
export function clearBalance(p){
 p.balance=p.balanceTime=p.balanceSide=p.risk=p.balancePower=0
 p.exitTap=undefined;p.slopeCaught=false
 const r=p.ragdoll
 if(r){r.active=false;r.stage='idle';r.weight=0}
}
function catchStep(p,side,power){
 p.balanceSide=side<0?-1:1;p.balanceTime=.36;p.balancePower=power
 p.actionLock=.68
}
export function vehicleStumble(g,c){
 const p=g.character
 if(!p||p.actionLock||p.entry||p.gripWall||p.mantleTime||p.vault||p.fallSpeed||p.ragdoll?.active||p.mode==='Swim')return
 const side=(g.x-c.x)*cos(g.a)+(g.z-c.z)*sin(g.a)
 catchStep(p,side,clamp(.22+c.v*.071,.27,.86))
 if(c.v>4.5)p.stumble=.55
}
export function balanceTick(p,dt){
 if(p.balanceTime>0){
   p.balanceTime=max(0,p.balanceTime-dt)
   const t=1-p.balanceTime/.36
   p.balance=p.balancePower*ease(t/.27)*ease((1-t)/.73)
 }
}
function ground(g,x,z,y){
 return g.surfaces?.probe(x,z,y,0,0,.39).floor??heightAt(x,z)
}
export function footing(g,dt,previous,sprint,motion,wasGrounded){
 const p=g.character,b=balanceLimits
 // A chest-high construction rail still receives the existing automatic
 // mantle. The first stride into a low barrier adds a soft arm brace.
 if(motion==='Mantle'&&sprint&&wasGrounded&&!p.actionLock&&p.mantleSpeed>b.sprint*.71){
   catchStep(p,cos(p.gait.step),.51)
 }
 if(motion==='Swim'||p.gripWall||p.vault||p.entry||p.fallSpeed||p.height||p.ragdoll.active)return
 if(p.land===p.landTime&&p.impact*15>=b.fall){
   tumble(g,'landing',p.vx,p.vz,-p.impact*15)
   return
 }
 if(!sprint||p.actionLock||!wasGrounded||g.v<b.sprint||p.cover||p.crouching||!Number.isFinite(previous)){
   p.risk=0;return
 }
 const distance=hypot(p.moveX,p.moveZ),rise=p.floorY-previous
 if(!Number.isFinite(rise)||distance<.001)return
 const gradient=rise/distance
 // Do not mistake one downward stair for a slope. A sustained steep
 // descent at a run has to last for several successive foot samples.
 if(gradient < -b.descent){
   p.risk+=dt
   if(p.risk>.128&&!p.slopeCaught){p.slopeCaught=true;tumble(g,'slope',p.vx,p.vz,-g.v);return}
 }else {p.risk=0;p.slopeCaught=false}
 if(rise>b.lip&&rise<=b.barrier&&(gradient>b.grade||rise>.15&&distance>.24)){
   catchStep(p,cos(p.gait.step),min(.67,.16+rise*.97))
 }
}
// Inherit vehicle velocity on release and cap extreme arcade speeds.
// Low horizontal energy permits a fast kneeling catch on a vertical drop.
export function tumble(g,cause,vx,vz,down=0){
 const p=g.character,r=p.ragdoll
 const c=cos(g.a),s=sin(g.a)
 const scale=g.drivers[g.driver].build?.968:1.033
 const bail=cause==='bail',speed=hypot(vx,vz)
 const gain=min(1,(bail?16:9)/max(.001,speed))
 const y=p.floorY??heightAt(g.x,g.z)
 r.active=true;r.stage='tumble';r.cause=cause;r.weight=0;r.time=r.rise=r.wallUntil=0
 r.stationary=speed<1.4&&cause==='landing';r.scale=scale;r.a=g.a
 r.gradeF=r.gradeX=0;r.support=y
 // A vertical drop beside a tower is caught away from the wall. This
 // keeps the head and hands on the same side as the pelvis.
 const backward=r.stationary&&g.surfaces?.probe(g.x,g.z,y,s*.93,-c*.93,.22,1.46).wall>y+.22
 const sign=p.balanceSide||((g.walkPhase||0)%6.28>3?-1:1)
 function point(i,u,h,v,fwd,side){
   const n=r.points[i]
   if(backward){v=-v;fwd=-fwd}
   n.x=g.x+(c*u-s*v)*scale;n.z=g.z+(s*u+c*v)*scale
   n.y=y+h*scale+(bail?.23:0)
   n.vx=vx*gain+c*side+s*fwd;n.vz=vz*gain+s*side-c*fwd
   n.vy=bail?.55:clamp(down,-9,-2)
 }
 point(0,0,.89,0,0,0)
 point(1,0,1.51,-.11,1.14,.68*sign)
 for(let i=0;i<2;i++){
   const j=i*2-1
   point(i+2,.155*j,.084,.095*j,-1.08,j*.6)
   point(i+4,.328*j,.92,-.34,1.32,j*.59)
 }
 p.stumble=p.crouch=p.lean=p.anticipate=p.up=p.height=p.fallSpeed=0
 p.crouching=p.cover=p.gripWall=false;p.gait.initialized=false
 p.balance=p.balanceTime=p.risk=0;p.actionLock=1.1
 p.mode='Tumble'
}
function reach(a,b,lo,hi){
 const x=b.x-a.x,y=b.y-a.y,z=b.z-a.z,d=hypot(x,y,z)
 if(d<.00001||d>=lo&&d<=hi)return
 const error=(d-clamp(d,lo,hi))/(d*(a.inverse+b.inverse))
 const u=error*a.inverse,v=error*b.inverse
 a.x+=x*u;a.y+=y*u;a.z+=z*u
 b.x-=x*v;b.y-=y*v;b.z-=z*v
}
function bodyStep(g,r,dt){
 const nodes=r.points,hip=nodes[0],neck=nodes[1],scale=r.scale
 const wet=g.wetness??g.rain??0
 for(let i=0;i<6;i++){
   const n=nodes[i]
   n.x0=n.x;n.y0=n.y;n.z0=n.z
   n.x+=n.vx*dt;n.z+=n.vz*dt;n.y+=(n.vy-4.905*dt)*dt
   const y=ground(g,n.x,n.z,n.y0-n.radius)
   n.limit=y+n.radius;n.sampleX=n.x;n.sampleZ=n.z
 }
 // Only the pelvis steers the root. Sweep ahead of it to prevent a fast
 // release crossing a thin railing. Limit the step to a curb-height lip.
 const dx=hip.x-hip.x0,dz=hip.z-hip.z0,d=hypot(dx,dz)
 if(g.surfaces&&d>.00001){
   const extent=(.33+d)/d
   const y=hip.y0-hip.radius
   const hit=g.surfaces.probe(hip.x0,hip.z0,y,dx*extent,dz*extent,.23,.88)
   if(hit.wall>y+.23){
     r.wallUntil=r.time+.39
     const normal=hit.wallNX||hit.wallNZ
     const nx=normal?hit.wallNX:-dx/d,nz=normal?hit.wallNZ:-dz/d
     for(let i=0;i<6;i++){
       const n=nodes[i],dot=min(0,n.vx*nx+n.vz*nz)
       n.x-=dot*nx*dt;n.z-=dot*nz*dt
     }
   }
 }
 for(let pass=0;pass<4;pass++){
   reach(hip,neck,.631*scale,.639*scale)
   for(let i=0;i<2;i++){
     reach(hip,nodes[i+2],.46*scale,.875*scale)
     reach(neck,nodes[i+4],.33*scale,.783*scale)
     reach(hip,nodes[i+4],.29*scale,.94*scale)
   }
   reach(nodes[2],nodes[3],.218*scale,.94*scale)
   reach(nodes[4],nodes[5],.36*scale,1.32*scale)
   neck.y=max(neck.y,hip.y+.012)
   for(let j=0;j<6;j++)nodes[j].y=max(nodes[j].limit,nodes[j].y)
 }
 let touching=0
 for(let j=0;j<6;j++){
   const n=nodes[j]
   // Only sweep extremities near an actual wall hit. Clamp the reach
   // at that wall, leaving tangential motion free along its surface.
   if(j&&r.wallUntil>r.time){
     const x=n.x-hip.x,z=n.z-hip.z,d=hypot(x,z)
     if(d>.001){
       const span=1+n.radius/d,y=n.y-n.radius
       const hit=g.surfaces.probe(hip.x,hip.z,y,x*span,z*span,.09,.4)
       if(hit.wall>y+.09&&Number.isFinite(hit.wallT)){
         const f=clamp(hit.wallT*span-n.radius/d,0,1)
         // This geometric correction removes penetration. Moving the
         // reference by the same amount avoids an artificial rebound.
         n.x0-=x*(1-f);n.z0-=z*(1-f)
         n.x=hip.x+x*f;n.z=hip.z+z*f
       }
     }
   }
   if(abs(n.sampleX-n.x)+abs(n.sampleZ-n.z)>.002){
     n.limit=ground(g,n.x,n.z,n.y0-n.radius)+n.radius
     n.y=max(n.y,n.limit)
   }
   const contact=n.y<=n.limit+.001
   const speed=hypot(n.x-n.x0,n.z-n.z0)/dt
   // Surface friction is force-limited at speed, then heavily damped
   // near rest to prevent chatter between distance and floor constraints.
   const drag=contact?max(0,1-(14-4*wet)*dt/max(.58,speed))*exp(-dt*1.5):exp(-dt*.32)
   // Bound sideways energy injected by competing foot and wall constraints.
   const cap=r.stationary?(j===0?1.65:3.35):17
   n.vx=clamp((n.x-n.x0)/dt*drag,-cap,cap)
   n.vz=clamp((n.z-n.z0)/dt*drag,-cap,cap)
   n.vy=contact?max(0,-n.vy*.058):clamp((n.y-n.y0)/dt-4.905*dt,-38,r.stationary?1.4:6)
   if(contact)touching++
 }
 return touching
}
function finish(g,p){
 const r=p.ragdoll
 r.active=false;r.stage='idle';r.weight=0
 p.gait.initialized=false;p.vx=p.vz=p.moveX=p.moveZ=p.risk=p.land=p.stumble=0
 p.actionLock=.88;g.speed=g.v=0;p.mode='Idle'
}
export function recover(g,dt,moving){
 const p=g.character,r=p.ragdoll
 g.a=r.a
 if(r.stage==='rise'){
   r.rise+=dt*(moving?1.28:1)
   r.weight=1-ease(r.rise/(r.stationary?.226:.352))
   if(!r.weight){finish(g,p);return false}
   return true
 }
 r.time+=dt
 r.weight=ease(r.time/.105)
 const count=ceil(dt*120),hip=r.points[0]
 let contacts=0
 for(let i=0;i<count;i++)contacts=bodyStep(g,r,dt/count)
 g.x=hip.x;g.z=hip.z
 const hit=g.surfaces?.probe(g.x,g.z,hip.y-hip.radius,0,0,.39)
 const support=r.support=hit?.floor??heightAt(g.x,g.z)
 p.floorY=max(support,hip.y-.91*r.scale)
 g.speed=g.v=hypot(hip.vx,hip.vz);p.vx=hip.vx;p.vz=hip.vz
 if(hit?.water&&p.floorY===support){finish(g,p);p.mode='Swim';return true}
 if(hip.y-support>=1.1&&r.time>.43){
   finish(g,p);p.fallSpeed=max(0,-hip.vy);p.mode='Fall'
   return true
 }
 if((contacts>0&&r.time>(r.stationary?.179:.39)&&g.v<3.8||r.time>1.12)&&hip.y-support<1.1){
   r.stage='rise';p.mode='Recover';p.floorY=support;g.speed=g.v=p.vx=p.vz=0
   const s=sin(g.a),c=cos(g.a)
   // Probe both sides of the support plane. Using the current floor as
   // the probe reference keeps a bridge deck separate from the water.
   function slope(dx,dz){
     const a=ground(g,g.x+dx,g.z+dz,support)
     const b=ground(g,g.x-dx,g.z-dz,support)
     return abs(a-support)<.36&&abs(b-support)<.36?clamp((a-b)/.54,-.56,.56):0
   }
   r.gradeX=slope(.27*c,.27*s);r.gradeF=slope(.27*s,-.27*c)
 }
 return true
}

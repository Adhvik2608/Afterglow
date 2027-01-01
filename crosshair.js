// This UI layer is independent of render-target size, scene jitter, HUD
// density and camera FOV. No per-frame layout reads or separate animation loop.
export const reticleSetting=['crosshair','Crosshair',['simple','complex'],['Simple Dot','Complex']]
export function reticleState(g,menu=false){
 if(menu||g.garage||g.handOpen||g.netMenu||g.radial||g.photo||g.director?.active||g.wheelTrip)return 'off'
 if(g.room)return g.indoorPrompt?'focus':'explore'
 if(g.walking){
   const p=g.park
   const close=p&&(p.x-g.x)**2+(p.z-g.z)**2+((g.character?.floorY??0)-(g.vehicleY??0))**2<=16
   return g.nearPlace||close||g.bayNotice?'focus':'explore'
 }
 if(g.nearPlace||g.bayNotice||g.bayWait>0)return 'focus'
 return g.viewMode===2?'cockpit':'drive'
}
const style=`
#aimPoint{position:fixed;inset:0;width:24px;height:24px;margin:auto;z-index:4;pointer-events:none;user-select:none;contain:layout style;isolation:isolate;opacity:.92;transition:opacity 105ms ease-out;will-change:opacity;--gap:0px}
#aimPoint[hidden],body:has(#veil:not([hidden]),dialog[open]) #aimPoint{display:none}
#aimPoint::before{content:"";position:absolute;inset:0;margin:auto;box-sizing:content-box;width:4px;height:4px;border-radius:50%;background:radial-gradient(circle at 40% 27%,#fff 0 56%,#e7f5ff 78%,#fff 99%);border:1px solid rgba(5,12,20,.68);box-shadow:inset 0 .5px 0 #fff,0 0 0 .5px #fff3}
#aimPoint[data-context=drive]{opacity:.36}
#aimPoint[data-context=cockpit]{opacity:.68}
#aimPoint[data-context=focus]{opacity:1;--gap:2px}
#aimPoint[data-context=focus]::before{animation:aimConfirm 190ms ease-out}
#aimPoint i{position:absolute;inset:0;display:none;transform:rotate(var(--turn))}
#aimPoint[data-mode=complex] i{display:block}
#aimPoint i::before{position:absolute;content:"";left:11px;top:1px;background:#fffffff2;width:2px;height:4px;box-shadow:0 0 0 1px #02091687;border-radius:1px;transform:translateY(var(--gap));transition:transform 125ms ease-out}
@keyframes aimConfirm{0%,100%{transform:scale(1)}45%{transform:scale(1.065)}}
@media(prefers-reduced-motion:reduce){#aimPoint,#aimPoint i::before{transition:none}#aimPoint[data-context=focus]::before{animation:none}}
@media(forced-colors:active){#aimPoint::before{background:CanvasText;border-color:Canvas}}
`
export function crosshair(settings){
 const node=document.createElement('div'),css=document.createElement('style')
 node.id='aimPoint';node.hidden=true;node.setAttribute('aria-hidden','true')
 css.textContent=style
 for(let i=0;i<4;i++){
   const tick=document.createElement('i')
   tick.style.setProperty('--turn',i*90+'deg');node.append(tick)
 }
 document.head.append(css);document.body.append(node)
 let mode,previous
 function update(g,menu){
   const next=reticleState(g,menu)
   if(mode!==settings.crosshair){mode=settings.crosshair;node.dataset.mode=mode==='complex'?'complex':'simple'}
   if(next===previous)return
   previous=next;node.hidden=next==='off';node.dataset.context=next
 }
 return {update,dispose(){node.remove();css.remove()}}
}

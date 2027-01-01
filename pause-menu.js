import {physical,sections,defaults,entries,displayKeys,remap,mapping,memoryEstimate} from './settings-schema.js'
const tabs=['Map','Info','Settings','Game','Online']
const wrap=(n,m)=>(n+m)%m
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;')
const actions={defaults:'Restore defaults',benchmark:'Run benchmark',save:'Save now',sync:'Cloud saves',openAtlas:'Open world map',help:'Controls',resume:'Resume',nightRuns:'Night runs',restartCity:'Restart Free Roam',home:'Main menu',replay:'Instant replay',crewCruise:'Online free roam',crewJob:'Co-op heist',multiplayer:'Multiplayer',close:'Back',tour:'Auto tour and benchmark'}
const general='Use the arrows to change a value. Your preferences save automatically on this device.'
const label=k=>({Comma:',',Mouse1:'Middle click',Mouse3:'Mouse 4',Mouse4:'Mouse 5',Period:'.',Backquote:'`',ShiftLeft:'Left Shift',Slash:'/'}[k]||k.replace(/^Key|^Digit/,''))
export function pauseMenu(root,s,api){
 let open=false,tab=2,category=0,row=0,side=true,items=[],modal=null,timer=0,benchmark=null,lastSound=0,lastMeter=0
 const $=sel=>root.querySelector(sel)
 function tick(){if(performance.now()-lastSound>48){lastSound=performance.now();api.tick()}}
 function info(){
   const m=api.context(),again=m.resume?'resume':'close'
   if(tab===0)return ['World map','Plan a drive through Vesper Bay or cross the river to Aurora Reach. Set a route, select a district or travel to a scenic stop.',m.roam?['openAtlas',again]:[again]]
   if(tab===1)return [m.place,m.activity||'Explore 25 districts of Aurora Reach. Follow the illuminated gates, find gold shortcuts and claim the five station bonuses.',m.roam?['nightRuns','help',again]:['help',again]]
   if(tab===4)return ['Online','Meet other drivers in Free Roam or invite friends to a crew job. Convoy voice is opt-in and starts muted.',m.roam?['crewCruise','crewJob',again]:['multiplayer',again]]
   const hotkey=physical(s.bindings,'Comma')
   const steering='Move left or right to steer. Right-drag to look around. '+physical(s.bindings,'KeyA')+' and '+physical(s.bindings,'KeyD')+' take priority. Press '+(hotkey===','?'comma':hotkey)+' to turn mouse steering off.'
   return [m.resume?'Game paused':'Afterglow',m.resume?(s.mouseSteering?steering:s.hoverLook?'Move the mouse to look around. Click the road to capture or release the cursor.':'Hold a mouse button and drag to look around. Release it to move the cursor freely.'):'Choose your next drive from the main menu.',m.roam?[again,'mouseSteering','hoverLook','nightRuns','replay','restartCity','home']:[again]]
 }
 function note(t){const el=$('.pmNote');if(el)el.textContent=t}
 function highlight(scroll=false){
   $('.pmSide')?.setAttribute('data-active',String(side))
   $('.pmRows').dataset.active=String(!side)
   const pick=side?$('[aria-current=true]'):$('[data-row="'+row+'"]')
   root.querySelectorAll('.pmRow.picked').forEach(e=>e.classList.remove('picked'))
   if(!side)pick?.classList.add('picked')
   if(scroll)pick?.scrollIntoView({block:'nearest',inline:'nearest'})
   const k=items[row],tip=entries.get(k)?.[4]
   note(side?general:tip||(category===1?'Choose an action, then press a key or a middle or side mouse button. Existing assignments swap. Esc cancels.':k==='benchmark'?'Measure a live scene for 5 seconds. The simulation stays paused.':k==='defaults'?'Reset only this category.':k==='brightness'?'Adjust until the darkest two bars are just distinguishable.':general))
 }
 function meter(){
   const el=$('.pmMeter');if(!el)return
   const q=api.quality(),m=memoryEstimate(s,innerWidth,innerHeight,devicePixelRatio||1,q.limited||q.phone,q.textures,q.geos)
   el.style.setProperty('--use',Math.min(100,100*m.used/m.budget)+'%')
   el.style.setProperty('--tone',({safe:'#70dc94',near:'#ffd363',over:'#ff776d'})[m.level])
   el.innerHTML='<div><b>Video memory · estimate</b><strong>'+m.used+' / '+m.budget+' MiB</strong></div><i></i><small>'+m.width+' × '+m.height+' max　/　'+Math.round((q.frameStats?.bytes||0)/1048576)+' MiB tracked　/　'+({safe:'Within budget',near:'Near limit',over:'Over budget'})[m.level]+'　/　'+(q.fps?Math.round(q.fps)+' FPS  ·  '+q.p95+' ms p95':'Scene budget')+'</small>'
 }
 function body(k,i){
   if(actions[k])return '<button data-action="'+k+'">'+actions[k]+'</button><span>›</span>'
   if(tab===2&&category===1){
     const bound=Object.keys(s.bindings).find(v=>s.bindings[v]===k)||k
     return '<button data-key="'+k+'">'+mapping[k]+'</button><kbd>'+esc(label(bound))+'</kbd>'
   }
   const [,name,opts,labels]=entries.get(k),pos=Math.max(0,opts.indexOf(s[k]))
   const bar=typeof opts[0]==='number'&&opts.length>=4&&!['station','camera','outputSize','refresh'].includes(k)?'<span class="pmBar"><i style="width:'+((s[k]-Math.min(...opts))/(Math.max(...opts)-Math.min(...opts))*100)+'%"></i></span>':''
   const on=k==='display'?(document.fullscreenElement?1:0):pos
   const extra=k==='crosshair'?'<span class="pmDot" data-plus="'+(on===1)+'"></span>':k==='brightness'?'<span class="pmGrey" style="filter:brightness('+s.brightness+'%)"></span>':''
   return '<button id="set-'+k+'" aria-label="'+esc(name)+'" aria-description="'+esc(labels[on])+'">'+name+'</button>'+extra+'<div class="pmVal"><button data-dir="-1" aria-label="Decrease '+esc(name)+'">‹</button>'+bar+'<b>'+esc(labels[on])+'</b><button data-dir="1" aria-label="Increase '+esc(name)+'">›</button></div>'
 }
 function render(slide=0){
   const m=api.context(),settings=tab===2
   let content=''
   if(settings){
     items=category===1?Object.keys(mapping):[...sections[category][1]]
     if(category===5)items.unshift('benchmark')
     if(category===7){items.push('save');if(!m.resume)items.push('sync')}
     items.push('defaults')
     content='<div class="pmSide">'+sections.map(([title],i)=>'<button aria-current="'+(category===i)+'" data-cat="'+i+'">'+title+'<span>›</span></button>').join('')+'</div><div class="pmRight">'+([5,6].includes(category)?'<section class="pmMeter"></section>':'')
   }else{
     const [title,description,options]=info();items=options
     content='<div class="pmFeature"><section><div class="pmHeadline">'+esc(title)+'</div><p>'+esc(description)+'</p></section>'
   }
   row=Math.min(row,items.length-1)
   content+='<div class="pmRows">'+items.map((k,i)=>'<div class="pmRow" data-row="'+i+'">'+body(k,i)+'</div>').join('')+'</div>'+(settings?'<section class="pmNote"></section>':'')+'</div>'
   root.innerHTML='<div class="pmBrand"><strong>Afterglow</strong><em>'+esc(m.place)+'</em><span><small>'+esc(m.driver)+'</small>'+esc(m.status)+'</span></div><nav role="tablist" aria-label="Pause menu">'+tabs.map((v,i)=>'<button role="tab" aria-selected="'+(i===tab)+'" data-tab="'+i+'">'+v+'</button>').join('')+'</nav><div class="pmContent'+(slide?' pmSlide':'')+'" style="--travel:'+(slide<0?-18:18)+'px">'+content+'</div><div class="pmFoot"><button data-back><kbd>ESC</kbd> Back</button><span><kbd>Q</kbd><kbd>E</kbd> Tabs</span><span><kbd>← →</kbd> Adjust</span>'+(settings&&!side?'<button data-side>Categories</button>':'')+(m.resume?'<button data-resume>Resume ›</button>':'<button data-resume>Done</button>')+'</div>'
   $('[aria-current=true]')?.scrollIntoView({block:'nearest',inline:'nearest'})
   highlight(true);meter()
 }
 function choose(i){const prev=tab;tab=i;side=tab===2;row=0;render(i-prev)}
 function group(i,toRows=true){category=i;side=!toRows;row=0;render()}
 function pop(title,detail,buttons){
   const e=document.createElement('div');e.className='pmModal';e.setAttribute('role','alertdialog');e.setAttribute('aria-modal','true')
   e.innerHTML='<article><strong>'+title+'</strong><div role="status">'+detail+'</div>'+buttons.map(([id,name])=>'<button data-modal="'+id+'">'+name+'</button>').join('')+'</article>'
   root.append(e);e.querySelector('button')?.focus()
 }
 function dismiss(){clearInterval(timer);modal=null;benchmark=null;$('.pmModal')?.remove()}
 function reply(yes){
   const box=modal;dismiss()
   if(box.prev){
     if(!yes){Object.assign(s,box.prev);api.apply(box.keys)?.catch?.(()=>note('Use the browser fullscreen control to finish reverting.'))}
     else api.persist()
   }else if(box.restore&&yes){restore();return}
   render()
 }
 function change(delta){
   const keys=Object.keys(delta),prev=Object.fromEntries(keys.map(k=>[k,k==='display'?(document.fullscreenElement?'fullscreen':'window'):s[k]]))
   const heavy=keys.some(k=>displayKeys.includes(k)&&delta[k]!==prev[k])
   Object.assign(s,delta)
   const result=api.apply(keys)
   if(heavy){
     if(keys.length===1)$('[data-row="'+row+'"]').innerHTML=body(items[row],row)
     meter()
     const end=Date.now()+15000
     const box=modal={prev,keys}
     pop('Apply changes?','Revert in <b id="pmClock">15</b> seconds',[['yes','Keep changes'],['no','Revert']])
     timer=setInterval(()=>{const t=Math.ceil((end-Date.now())/1000);if(t<=0)reply(false);else $('#pmClock').textContent=t},200)
     Promise.resolve(result).catch(()=>{if(modal===box){reply(false);note('The browser declined the display change. Previous settings restored.')}})
   }else{
     api.persist()
     if(tab===3&&['hoverLook','mouseSteering'].includes(keys[0]))$('.pmFeature p').textContent=info()[1]
     if(keys.length>1||keys[0]==='bindings'||keys[0]==='pacing')render()
     else{
       const el=$('[data-row="'+row+'"]')
       el.innerHTML=body(items[row],row);meter();highlight()
     }
   }
 }
 function restore(){
   const d={}
   if(category===1)d.bindings={}
   else for(const k of sections[category][1])d[k]=defaults[k]
   change(d)
 }
 function adjust(dir=1){
   const k=items[row]
   if(actions[k]){
     if(k==='defaults'){modal={restore:true};pop('Restore defaults?',esc(sections[category][0])+' will return to its original settings.',[['yes','Restore'],['no','Cancel']]);return}
     if(k==='benchmark'){
       if(!api.context().resume){api.run('tour');return}
       benchmark={start:performance.now(),last:0,frames:[]};modal={benchmark:true}
       pop('Benchmark','Warming the renderer…',[['no','Cancel']]);return
     }
     if(k==='save'){note(api.save()?'Progress saved on this device.':'Storage unavailable.');return}
     api.run(k);return
   }
   if(tab===2&&category===1){modal={bind:k};pop('Bind '+mapping[k],'Press a key, middle mouse button or side button.',[['no','Cancel']]);return}
   const opts=entries.get(k)[2],old=k==='display'?(document.fullscreenElement?'fullscreen':'window'):s[k]
   change({[k]:opts[wrap(opts.indexOf(old)+dir,opts.length)]})
 }
 function input(key){
   if(!open)return false
   if(modal){
     if(key==='Escape')reply(false)
     else if(modal.bind){
       const next={...s.bindings}
       if(remap(next,modal.bind,key)){dismiss();change({bindings:next})}
       else $('.pmModal [role=status]').textContent='That input is reserved. Choose another key.'
     }else if(key==='Enter'||key==='Space')reply(!benchmark&&document.activeElement?.dataset.modal!=='no')
     else if(['ArrowLeft','ArrowRight','KeyA','KeyD'].includes(key))$('.pmModal button:not(:focus)')?.focus()
     return true
   }
   if(key==='Escape'){if(!side&&tab===2){side=true;render()}else api.back();return true}
   const dir=['KeyA','ArrowLeft','KeyW','ArrowUp','KeyQ'].includes(key)?-1:1
   if(key==='KeyQ'||key==='KeyE')choose(wrap(tab+dir,tabs.length))
   else if(['KeyW','KeyS','ArrowUp','ArrowDown'].includes(key)){
     if(side)group(wrap(category+dir,sections.length),false)
     else{row=wrap(row+dir,items.length);highlight(true)}
   }else if(['Enter','Space','KeyD','ArrowRight','KeyA','ArrowLeft'].includes(key)){
     if(side){if(dir===1){side=false;row=0;render()}}
     else if(['Space','Enter'].includes(key)||entries.has(items[row])&&(tab!==2||category!==1))adjust(dir)
     else if(dir===-1&&tab===2){side=true;render()}
   }else if(key==='Tab'&&tab===2){side=!side;render()}
   else return true
   tick();return true
 }
 root.addEventListener('click',e=>{
   if(!open)return
   e.stopPropagation();tick()
   const btn=e.target.closest('button'),d=btn?.dataset||{},r=e.target.closest('[data-row]')
   if(modal){if(d.modal)reply(d.modal==='yes');return}
   if(d.tab!=null)choose(+d.tab)
   else if(d.cat!=null)group(+d.cat)
   else if(d.back!=null)input('Escape')
   else if(d.side!=null){side=true;render()}
   else if(d.resume!=null)api.run(api.context().resume?'resume':'close')
   else if(r){
     row=+r.dataset.row;side=false
     const bar=e.target.closest('.pmBar')
     if(bar){
       const box=bar.getBoundingClientRect(),k=items[row],values=entries.get(k)[2]
       const target=Math.min(...values)+(e.clientX-box.left)/box.width*(Math.max(...values)-Math.min(...values))
       change({[k]:values.reduce((x,y)=>Math.abs(x-target)<Math.abs(y-target)?x:y)})
     }else adjust(Number(d.dir||1))
   }
 })
 root.addEventListener('pointermove',e=>{
   if(!open||modal||e.pointerType==='touch'||(!e.movementX&&!e.movementY))return
   const el=e.target.closest('[data-row]')
   if(el&&(row!==+el.dataset.row||side)){side=false;row=+el.dataset.row;highlight();tick()}
 })
 function frame(now){
   if(!open)return
   if(now-lastMeter>900){lastMeter=now;meter()}
   if(!benchmark)return
   const b=benchmark,elapsed=now-b.start
   if(elapsed<5500){
     api.draw()
     if(b.last&&elapsed>500)b.frames.push(now-b.last)
     b.last=now
     $('.pmModal [role=status]').textContent='Sampling this view · '+Math.ceil((5500-elapsed)/1000)+' s'
   }else{
     const a=b.frames.sort((x,y)=>x-y),sum=a.reduce((x,y)=>x+y,0)
     dismiss();modal={}
     pop('Benchmark complete',sum?(1000*a.length/sum).toFixed(1)+' FPS　/　'+Math.round(a[Math.ceil(.95*a.length)-1])+' ms p95　/　'+a.length+' frames':'No samples. Keep the game visible.',[['no','Done']])
   }
 }
 function close(){if(!open)return;if(modal?.prev){Object.assign(s,modal.prev);api.apply(modal.keys)?.catch?.(()=>{})}dismiss();open=false;root.className='panel'}
 return {open(type){open=true;root.className='pauseDesk';tab=type==='pause'?3:2;row=0;side=tab===2;render(1)},get active(){return open},get binding(){return modal?.bind},input,frame,close}
}

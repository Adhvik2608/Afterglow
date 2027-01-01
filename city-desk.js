import {roofLanding} from './roof-landing.js'
import {balance} from './save.js'
import {districts,districtX,districtZ} from './districts.js'
import {hues} from './addresses.js'
import {streetBlock} from './city-places.js'
import {cityWork,order,cost,serviceDetail,offering,passport,nameOf,remark} from './venue-services.js'
import {visitAt} from './visits.js'
const {floor,hypot,round}=Math
const metric=n=>n>=1000?(n*.001).toFixed(1)+' km':round(n)+' m'
const cash=n=>'$'+n.toLocaleString('en-US')
const btn=(id,title,style='',disabled=false)=>'<button data-do="'+id+'" class="'+style+'" '+(disabled?'disabled':'')+'>'+title+'</button>'
// District search is on demand and only a page of results becomes DOM.
// This is separate from the simulation cache and discarded on close.
const area=p=>p.waterfront?'Aurora Reach':districts[p.r]
export function districtList(r){
 if(r===25){
   const entries=[]
   for(let i=50;i<156;i++)for(let j=-48;j<48;j++)for(const p of streetBlock(i,j))if(p.waterfront)entries.push(p)
   return entries
 }
 const list=[],x=districtX(r)/132,z=districtZ(r)/132
 for(let i=x-10;i<x+10;i++)for(let j=z-10;j<z+10;j++)list.push(...streetBlock(i,j))
 return list
}
export function cityDesk(g,inside,registry,route,travel,sync,tell,access){
 const dlg=document.createElement('dialog'),open=document.createElement('button')
 open.id='visitOpen';open.hidden=true;open.textContent='Interact · T'
 dlg.id='cityDesk';dlg.setAttribute('aria-label','Vesper city guide')
 dlg.innerHTML='<div class="cdHead"><div><small></small><h2></h2></div>'+btn('close','×','cdClose')+'</div><div class="cdBody"></div><div class="cdFoot"><span></span><strong></strong></div>'
 const $=s=>dlg.querySelector(s),body=$('.cdBody'),work=cityWork(g)
 $('.cdClose').setAttribute('aria-label','Close')
 document.body.append(open,dlg)
 let entries,results,page,scope,seq,contact,destination,view
 const distance=p=>hypot(p.x-g.x,p.z-g.z)
 function status(){
   const s=passport(g)
   $('.cdFoot span').textContent=s.districts.toString(2).split('1').length-1+' / 25 districts   ·   '+s.shifts+' shifts   ·   '+s.parcels+' deliveries'
   $('.cdFoot strong').textContent=cash(balance())
 }
 function title(h,k,c='#78eee6'){
   $('h2').textContent=h;$('.cdHead small').textContent=k
   dlg.style.setProperty('--accent',c);status()
 }
 function start(){
   if(g.garage||g.photo||g.radial||g.director?.active||g.mode!=='Cruise'||g.activity?.active||g.coop?.active||g.place||dlg.open)return false
   if(document.pointerLockElement)document.exitPointerLock?.()
   g.garage=g.netMenu=true
   return true
 }
 function close(){
   if(!dlg.open)return
   dlg.close();g.garage=g.netMenu=false
   entries=results=seq=contact=destination=null;body.replaceChildren();sync()
 }
 dlg.oncancel=e=>{e.preventDefault();close()}
 dlg.onkeydown=e=>{
   e.stopPropagation()
   if(e.key==='Escape'||e.target.tagName!=='INPUT'&&(e.code==='Slash'||e.code==='KeyT')){
     e.preventDefault();if(!e.repeat)close()
   }
 }
 function load(){
   scope=+$('#cdFilter').value
   entries=scope<0?registry.nearby():districtList(scope).sort((a,b)=>distance(a)-distance(b)||a.id-b.id)
   filter()
 }
 function filter(){
   const q=$('#cdSearch').value.trim().toLowerCase()
   results=q?entries.filter(p=>(p.name+' '+p.type+' '+area(p)).toLowerCase().includes(q)):entries
   page=0;render()
 }
 function render(){
   const begin=page*6,to=Math.min(begin+6,results.length)
   let rows=''
   for(let j=begin;j<to;j++){
     const p=results[j],d=distance(p),active=g.pin?.id===p.id
     const info=offering(p),live=scope<0&&!p.outdoor&&[0,1,2].some(s=>visitAt(p,g.shared?.time??g.cityTime,s).inside)
     rows+='<div class="cdRow" style="--loc:'+hues[p.kind]+'"><div><b>'+p.name+'</b><small>'+info.label+'  ·  '+metric(d)+(roofLanding(g,p)?'  ·  Lift':live?'  ·  Busy':'')+'</small></div>'+btn('gps'+j,active?'Clear':'GPS','cdGps')+btn('visit'+j,'Arrive','cdGo',!!g.meet?.active||!!work.parcel)+'</div>'
   }
   $('#cdRows').innerHTML=(rows||'<p>No matches. Try another district or search term.</p>')+'<div class="cdPager">'+btn('prev','‹ Back','',!page)+'<span>'+(results.length?(begin+1)+'–'+to+' of '+results.length:'0 results')+'</span>'+btn('next','Next ›','',to===results.length)+'</div>'
 }
 function directory(){
   if(!start())return
   view='map';title('City guide','Vesper Bay   /   Destinations')
   const run=work.parcel
   body.innerHTML='<div class="cdQuery"><input type="search" aria-label="Find a place" id="cdSearch" placeholder="Name or type…" autocomplete="off"><select aria-label="Search area" id="cdFilter"><option value="-1">Nearby</option>'+[...districts,'Aurora Reach'].map((v,i)=>'<option value="'+i+'">'+v+'</option>').join('')+'</select></div>'+
    (run?'<div class="cdRun"><div>Deliver '+run.item+' to '+run.to.name+'</div>'+btn('track','Track')+btn('cancel','Cancel job')+'</div>':'<p>'+(g.meet?.active?'Travel on foot or by car in a convoy. Set GPS for directions.':'Arrive on foot, then press Y or tap the door prompt.')+'</p>')+
    '<div id="cdRows"></div>'
   $('#cdSearch').oninput=filter;$('#cdFilter').onchange=load
   load();dlg.showModal()
 }
 function counter(msg=''){
   view='counter'
   const p=g.room,info=offering(p),wait=work.wait,run=work.parcel
   contact=inside.nearestPerson(3.4)
   const here=run?.to.id===p.id
   title(p.name,area(p)+'   /   '+info.label,hues[p.kind])
   let items=''
   for(let i=0;i<2;i++){
     const item=info.goods[i],price=cost(g,item,i)
     items+=btn('buy'+i,item+'<em>'+(price?cash(price):'Free')+'</em>','cdTile')
   }
   destination=run?run.to:registry.nearby().filter(a=>distance(a)>42&&distance(a)<210&&a.id!==p.id&&a.type!==p.type)
   if(!run)destination=destination[(p.id+passport(g).parcels)%Math.min(8,destination.length)]||registry.nearby().find(a=>a.id!==p.id)
   const parcelLabel=here?'Hand over '+run.item:run?'Track '+run.item:'Deliver '+info.parcel
   const parcelTag=destination&&(here?'+$95':destination.name+' · '+metric(distance(destination)))
   const role=contact?({clerk:'On shift',visitor:'Shopping',regular:'Local',assistant:'On shift'})[contact.role]||'Local':''
   body.innerHTML='<div class="cdGrid">'+items+'</div><div class="cdNote" role="status"></div>'+
    (contact?btn('talk','Talk to '+nameOf(contact)+'<em>'+role+'</em>','cdWide'):'<p>Move closer to a customer or member of staff to chat.</p>')+
    (p.type==='pier'?btn('ride','Ride the Ferris wheel<em>Star Tide</em>','cdWide'):access.roof?btn('roof','Take the lift to the roof<em>'+round(access.roof.floor-access.door.floor)+' m</em>','cdWide'):'')+
    btn('work',info.task+'<em>'+(wait?'Next shift in '+wait+'s':'+$45')+'</em>','cdWide',!!wait)+
    (destination?btn(here?'deliver':run?'track':'dispatch',parcelLabel+'<em>'+parcelTag+'</em>','cdWide cdAccent'):'')+
    (run&&!here?btn('cancel','Cancel delivery','cdLink'):'')
   $('.cdNote').textContent=msg||info.line
 }
 function interact(){
   if(!g.room||!start())return
   counter();dlg.showModal()
 }
 function shift(){
   seq=work.task();if(!seq)return
   g.indoorSync?.action(3)
   const info=offering(g.room)
   title(info.task,g.room.name+'   /   Shift   ·   +$45',hues[g.room.kind])
   body.innerHTML='<p>Remember the order. Repeat it from memory to finish the shift.</p><div class="cdSteps">'+seq.map(s=>'<b>'+s+'</b>').join('')+'</div>'+btn('ready','Ready','cdWide cdAccent')+btn('back','Back to counter','cdLink')
 }
 function begin(){
   body.innerHTML='<p>Tap the items in order.</p><div class="cdSteps">'+seq.map(()=>'<b>·</b>').join('')+'</div><div class="cdGrid">'+offering(g.room).parts.map((s,i)=>btn('part'+i,s,'cdTile')).join('')+'</div>'+btn('back','Back to counter','cdLink')
 }
 function track(){
   const target=work.parcel?.to
   if(!target)return
   route(target);close();tell('Deliver to '+target.name+' · Follow GPS')
 }
 dlg.onclick=e=>{
   const k=e.target.closest('button')?.dataset.do
   if(!k)return
   if(k==='close')return close()
   if(k==='cancel'){if(g.pin?.id===work.parcel?.to.id)route(null);work.cancel();if(g.room)counter('Delivery cancelled.');else{close();directory()}return}
   if(k==='track')return track()
   if(view==='map'){
     if(k==='prev'||k==='next'){page+=k==='next'?1:-1;render();return}
     const p=results[Number(k.replace(/^\D+/,''))]
     if(!p)return
     if(k.startsWith('gps')){route(g.pin?.id===p.id?null:p);close()}
     else if(k.startsWith('visit')&&!g.meet?.active&&!work.parcel){close();travel(p)}
     return
   }
   if(!g.room)return close()
   if(k==='ride'||k==='roof'){close();access.go(k);return}
   if(k==='talk'&&contact){inside.greet(contact);const line=nameOf(contact)+' · '+remark(g.room,contact);close();tell(line,4.2)}
   if(k.startsWith('buy')){
     const msg=order(g,+k.at(-1))
     if(msg&&!/^(You need|Earn )/.test(msg))g.indoorSync?.action(1,serviceDetail(offering(g.room).goods[+k.at(-1)]))
     counter(msg)
   }
   if(k==='work')shift()
   if(k==='ready')begin()
   if(k==='back')counter()
   if(k.startsWith('part')){
     const item=offering(g.room).parts[+k.at(-1)],n=work.pick(item)
     if(n===true){g.indoorSync?.action(4);counter('Order complete · You earned $45.')}
     else if(!n)counter('One item was out of order. Try the shift again.')
     else $('.cdSteps').children[n-1].textContent=item
   }
   if(k==='dispatch'&&work.dispatch(destination)){g.indoorSync?.action(5);track()}
   if(k==='deliver'&&work.deliver()){g.indoorSync?.action(6);if(g.pin?.id===g.room.id)route(null);counter('Parcel delivered · You earned $95.')}
 }
 open.onclick=interact
 return {directory,interact,open,work,dispose(){dlg.remove();open.remove()}}
}

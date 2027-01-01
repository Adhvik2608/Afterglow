import {backupEndpoint} from './relay.js'
import {readProfile,writeProfile} from './save.js'
const racing='vesper.afterglow.racing.v2',rollback='vesper.restore.undo',localCode='vesper.cloud.code'
const pack=a=>{let s='';for(let i=0;i<a.length;i+=4096)s+=String.fromCharCode(...a.subarray(i,i+4096));return btoa(s)}
const unpack=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0))
const random=n=>crypto.getRandomValues(new Uint8Array(n))
const parseCode=s=>{if(!/^[a-zA-Z0-9_-]{75}$/.test(s))throw Error('Enter your entire 75-character code.');return unpack(s.replaceAll('-','+').replaceAll('_','/'))}
export const createCode=()=>pack(random(56)).replaceAll('+','-').replaceAll('/','_').replace('=','')
export async function vault(code,action,snapshot){
 const bytes=parseCode(code),handle=pack(bytes.slice(0,24))
 const key=await crypto.subtle.importKey('raw',bytes.slice(24),'AES-GCM',false,['encrypt','decrypt'])
 let payload=''
 if(action==='put'){
  const iv=random(12),data=new TextEncoder().encode(JSON.stringify(snapshot))
  const cipher=await crypto.subtle.encrypt({name:'AES-GCM',iv},key,data)
  payload=pack(iv)+pack(new Uint8Array(cipher))
 }
 const res=await fetch(backupEndpoint,{referrerPolicy:'no-referrer',method:'POST',cache:'no-store',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,handle,payload})})
 if(!res.ok)throw Error(res.status===404?'No save found for that code.':res.status===413?'Save too large for cloud storage.':'Save service unavailable. Try again later.')
 if(action!=='get')return
 const data=(await res.json()).payload
 const plain=await crypto.subtle.decrypt({name:'AES-GCM',iv:unpack(data.slice(0,16))},key,unpack(data.slice(16)))
 return JSON.parse(new TextDecoder().decode(plain))
}
const city='vesper-events-v1'
function records(items){
 if(!Array.isArray(items))return []
 return items.slice(0,36).map(r=>{
   if(!Number.isFinite(r?.value)||r.value<0||![1,2,3].includes(r.medal))return null
   const replay=Array.isArray(r.replay)&&r.replay.length<=960&&r.replay.length%3===0&&r.replay.every(Number.isSafeInteger)?r.replay:null
   return {value:r.value,medal:r.medal,replay}
 })
}
function snapshot(store){
 let events=[]
 try{events=records(JSON.parse(localStorage.getItem(city)))}catch{}
 return {version:1,garage:readProfile(),race:store,events}
}
function restore(save,store,code){
 if(save?.version!==1||!save.race||!save.race.settings||typeof save.race.settings!=='object')throw Error('Unsupported save version.')
 const before=JSON.stringify(snapshot(store))
 const clean={settings:{}}
 for(const [k,v] of Object.entries(save.race)){
  if(k==='settings'){
   for(const [name,value] of Object.entries(v)){
     if(!/^[a-zA-Z][a-zA-Z0-9]{0,29}$/.test(name)||name==='constructor')continue
     if(typeof value==='boolean'||typeof value==='number'&&isFinite(value)||typeof value==='string'&&/^[\w-]{1,32}$/.test(value))clean.settings[name]=value
     if(name==='bindings'&&value&&typeof value==='object')clean.settings.bindings=Object.fromEntries(Object.entries(value).filter(([k,v])=>/^Key[A-Z]$/.test(k)&&/^Key[A-Z]$/.test(v)))
   }
  }else if(k==='rushBest'&&Number.isInteger(v?.score)&&v.score>=0&&v.score<=8000&&
      Number.isFinite(v.time)&&v.time>0&&Array.isArray(v.splits)&&v.splits.length===10&&
      v.splits.every(n=>Number.isSafeInteger(n)&&n>=0)){
    clean.rushBest={score:v.score,time:v.time,splits:v.splits}
    if(typeof v.line==='string'&&/^[A-Za-z0-9_-]{612}$/.test(v.line))clean.rushBest.line=v.line
  }else if(/^[a-zA-Z0-9._:-]{1,100}$/.test(k)&&k!=='__proto__'&&k!=='constructor'&&(typeof v==='number'||typeof v==='string'&&/^[a-zA-Z0-9_.=-]+$/.test(v)))clean[k]=v
 }
 localStorage.setItem(rollback,before)
 try{
   if(!writeProfile(save.garage))throw Error('Cannot store garage on this device.')
   localStorage.setItem(city,JSON.stringify(records(save.events)))
   localStorage.setItem(racing,JSON.stringify(clean))
   if(code)localStorage.setItem(localCode,code)
 }catch(error){
   const old=JSON.parse(before);writeProfile(old.garage)
   localStorage.setItem(city,JSON.stringify(old.events))
   localStorage.setItem(racing,JSON.stringify(old.race))
   throw error
 }
 location.reload()
}
export function syncPanel(root,store){
 const input=root.querySelector('input'),status=root.querySelector('p'),buttons=root.querySelectorAll('button')
 try{input.value=localStorage.getItem(localCode)||''}catch{}
 let saved=null,loadedCode=''
 const cancel=()=>{saved=null;loadedCode='';root.querySelector('[data-cloud=apply]').hidden=true}
 input.oninput=cancel
 root.onclick=async e=>{
   const action=e.target.dataset.cloud
   if(!action)return
   e.stopPropagation()
   for(const btn of buttons)btn.disabled=true
   try{
     const token=input.value.trim()
     if(action==='copy'){await navigator.clipboard.writeText(token);status.textContent='Code copied. Keep it private.';return}
     if(action==='undo'){
       const prior=localStorage.getItem(rollback)
       if(!prior)throw Error('There is no earlier restore on this device.')
       cancel();saved=JSON.parse(prior)
     }else if(action==='apply'){
       if(saved)restore(saved,store,loadedCode)
       return
     }else{
       cancel()
       if(action==='delete'&&!confirm('Delete this cloud copy? The local save will stay on this device.'))return
       if((location.protocol==='file:'))throw Error('Cloud saves require the Afterglow server.')
       if(action==='put'&&!token)input.value=createCode()
       const code=input.value.trim()
       if(action==='put'&&token&&token!==localStorage.getItem(localCode))throw Error('Restore this code first or clear it to create a new backup.')
       status.textContent='Connecting…'
       const result=await vault(code,action,snapshot(store))
       if(action==='put'){
         localStorage.setItem(localCode,code);status.textContent='Cloud copy updated. Save the code somewhere private.'
         return
       }
       if(action==='delete'){
         if(localStorage.getItem(localCode)===code)localStorage.removeItem(localCode);input.value='';saved=null;status.textContent='Cloud copy deleted. Local save retained.'
         root.querySelector('[data-cloud=apply]').hidden=true;return
       }
       loadedCode=code;saved=result
     }
     status.textContent='Backup found. Restore all garage bays, settings and race progress? This device keeps a rollback copy.'
     root.querySelector('[data-cloud=apply]').hidden=false
   }catch(e){status.textContent=e.message}
   finally{for(const btn of buttons)btn.disabled=false}
 }
}

// Driver cards are declarative presets for the shared rig. Files contain no
// embedded code, external models, texture URLs or identifying account data.
export function driverCard(data){
 const validHex=n=>Number.isSafeInteger(n)&&n>=0&&n<=0xffffff
 if(data?.rig!=='vesper-1'||typeof data.alias!=='string'||!/^[\p{L}\p{N}][\p{L}\p{N} _-]{0,7}$/u.test(data.alias)||
    ![0,1].includes(data.build)||!Number.isInteger(data.outfit)||data.outfit<0||data.outfit>4||
    typeof data.hat!=='boolean'||!validHex(data.skin)||!validHex(data.hair))throw Error('Unsupported driver card. Export a template to see the format.')
 return {rig:'vesper-1',alias:data.alias,name:data.alias,build:data.build,outfit:data.outfit,hat:data.hat,haircut:[0,1,2,3].includes(data.haircut)?data.haircut:data.build,style:[0,1,2].includes(data.style)?data.style:0,skin:data.skin,hair:data.hair}
}
export function template(d,index){
 return driverCard({rig:'vesper-1',alias:d.alias||d.name,build:d.build,outfit:d.outfit,hat:d.hat,haircut:d.haircut??index,style:d.style||0,skin:d.skin??(index?0x986147:0xc98b66),hair:d.hair??(index?0x311c1e:0x18121a)})
}
export function downloadDriver(d,index){
 const a=document.createElement('a')
 a.download='Vesper-driver-'+(index+1)+'.json'
 a.href=URL.createObjectURL(new Blob([JSON.stringify(template(d,index),null,2)],{type:'application/json'}))
 a.click()
 setTimeout(()=>URL.revokeObjectURL(a.href),2500)
}

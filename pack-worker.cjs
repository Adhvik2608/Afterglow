const fs=require('fs')
const path=require('path')
const dir=process.argv[2]||'../afterglow-sites'
const get=p=>fs.readFileSync(p,'utf8')
let game=get('Afterglow.html')
// Stream the selected radio cut on demand. The main page no longer transfers
// three entire music tracks before a driver can open the lobby.
const music=[1,2,3].map(i=>{
 const b=fs.readFileSync('radio'+i+'.mp3').toString('base64')
 if(!game.includes(b))throw Error('Radio asset missing from offline version')
 game=game.replace('data:audio/mpeg;base64,'+b,'/radio/'+i+'.mp3')
 return b
})
const handler=get('worker-handler.js')
fs.mkdirSync(path.join(dir,'worker'),{recursive:true})
fs.writeFileSync(path.join(dir,'worker/index.js'),get('room-worker.js').replace("import {turnAvailable,issueTurn} from './turn-issuer.js'",()=>get('turn-issuer.js').replace('export {turnAvailable,issueTurn}','')).replace("import {conePose} from './cone-flight.js'",get('cone-flight.js').replace('export function conePose','function conePose')).replace('export async function roomAPI','async function roomAPI')+'\nconst html='+JSON.stringify(game)+'\nconst cuts='+JSON.stringify(music)+'\n'+handler)
console.log('Initial page',game.length,'characters')

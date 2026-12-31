// Isolated local preview. Usage: node wire-preview.mjs 9112 ./Afterglow.html
import http from 'node:http'
import {readFileSync} from 'node:fs'
import {DatabaseSync} from 'node:sqlite'
import {roomAPI} from './room-worker.js'
const database=new DatabaseSync(':memory:')
database.exec(readFileSync(new URL('./0000_rooms.sql',import.meta.url),'utf8'))
database.exec(readFileSync(new URL('./site/drizzle/0001_chemical_wasp.sql',import.meta.url),'utf8'))
const DB={
  prepare(q){
    return {bind(...args){
      let stmt=database.prepare(q)
      return {first(){return stmt.get(...args)},run(){return stmt.run(...args)}}
    }}
  },
  batch(items){database.exec('BEGIN');try{for(const x of items)x.run();database.exec('COMMIT')}catch(e){database.exec('ROLLBACK');throw e}}
}
const {TURN_SHARED_SECRET,TURN_URLS,TURN_KEY_ID,TURN_KEY_API_TOKEN}=process.env
const env={DB,TURN_SHARED_SECRET,TURN_URLS,TURN_KEY_ID,TURN_KEY_API_TOKEN}
const port=Number(process.argv[2]||9112)
const home=process.argv[3]
const server=http.createServer(async(req,res)=>{
 try{
  const url=new URL(req.url,'http://127.0.0.1:'+port)
  if(url.pathname.startsWith('/api/')){
    const body=[]
    for await(const chunk of req)body.push(chunk)
    const request=new Request(url,{method:req.method,body:req.method==='POST'?Buffer.concat(body):undefined,headers:req.headers})
    const response=await roomAPI(request,env)
    res.writeHead(response.status,Object.fromEntries(response.headers))
    res.end(Buffer.from(await response.arrayBuffer()));return
  }
  if(url.pathname==='/netcode.json'){
    res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'no-store'})
    res.end(readFileSync(new URL('./netcode.json',import.meta.url)));return
  }
  const script=['/live-wire.js','/ice-path.js','/relay.js'].includes(url.pathname)
  res.writeHead(200,{'Content-Type':script?'text/javascript':'text/html','Cache-Control':'no-store'})
  if(script)res.end(readFileSync(new URL('.'+url.pathname,import.meta.url)))
  else if(home&&url.pathname==='/')res.end(readFileSync(home))
  else res.end('<!doctype html><body>Test interface<script type="module">import {openRoom} from "/live-wire.js";window.openRoom=openRoom</script>')
 }catch(e){console.error(e.message);res.writeHead(500);res.end()}
})
server.listen(port,'127.0.0.1',()=>console.log('http://127.0.0.1:'+port+'/'))

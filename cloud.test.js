import test from 'node:test'
import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import {readFileSync} from 'node:fs'
import {roomAPI} from './room-worker.js'
import {createCode,vault} from './cloud.js'
test('Encrypted cloud round trip, key isolation and deletion',async t=>{
 const db=new DatabaseSync(':memory:')
 db.exec(readFileSync('./site/drizzle/0001_chemical_wasp.sql','utf8'))
 const orig=globalThis.fetch
 t.after(()=>{db.close();globalThis.fetch=orig})
 const DB={prepare(q){return{bind(...args){const op=db.prepare(q);return {first:()=>op.get(...args),run:()=>op.run(...args)}}}}}
 const code=createCode()
 globalThis.fetch=(url,opts)=>{
   assert.ok(!opts.body.includes(code)&&!opts.body.includes('Afterglow'))
   return roomAPI(new Request('http://localhost'+url,opts),{DB})
 }
 const data={name:'Afterglow',slots:[1,2,3]}
 await vault(code,'put',data);assert.deepEqual(await vault(code,'get'),data)
 await assert.rejects(vault(code.slice(0,32)+createCode().slice(32),'get'))
 await vault(code,'delete');await assert.rejects(vault(code,'get'))
})

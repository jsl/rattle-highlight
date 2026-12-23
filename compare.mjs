// A generated standalone corpus. Compare the WASM checker against native AnTT.
import {check} from './checker/site/check.mjs'
import assert from 'node:assert/strict'
import {spawnSync} from 'node:child_process'
import {mkdtempSync,writeFileSync,mkdirSync,rmSync} from 'node:fs'
import os from 'node:os'
import path from 'node:path'
const dir=mkdtempSync(path.join(os.tmpdir(),'antt-test-'))
const out=path.join(dir,'src')
mkdirSync(out)
writeFileSync(path.join(dir,'antt-project.json'),'{"name":"Probe"}')
const totals={accepted:0,rejected:0,open:0}
try{
 for(const ending of ['\n','\r\n']) for(const name of ['select','pick']) for(const type of ['A','B']){
  for(const rhs of ['a','b','?goal','unknown']){
   const src=['-- λ 🐝',name+' : (A B : Type 0) → A → B → '+type,name+' A B a b = '+rhs,''].join(ending)
   const want=ending.length>1?'rejected':rhs==='?goal'?'open':rhs===type.toLowerCase()?'accepted':'rejected'
   const reply=await check({source:src})
   assert.equal(reply.status,want,JSON.stringify({src,reply}))
   if(want==='open'){
     const g=reply.goals[0]
     assert.equal(g.expected,type)
     assert.equal(g.location.line,3)
     assert.equal(Buffer.from(src).subarray(g.location.start,g.location.end).toString(),rhs)
   }
   if(want==='rejected')assert.ok(reply.errors.length)
   writeFileSync(path.join(out,'Lib.antt'),src)
   const native=spawnSync('antt',['check','--no-cache','--goals',out],{encoding:'utf8',timeout:15000})
   if(native.error||native.signal||![0,1].includes(native.status))throw Error(native.error||native.signal||native.stderr)
   const got=native.status===0?'accepted':(native.stdout+native.stderr).includes('goal ?goal')?'open':'rejected'
   assert.equal(got,want,JSON.stringify({src,got,stderr:native.stderr}))
   totals[want]++
  }
 }
 console.log(totals)
}finally{rmSync(dir,{recursive:true,force:true})}

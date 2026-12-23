// A small proof repair loop using only structured feedback from AnTT.
import { check } from './checker/site/check.mjs'
import assert from 'node:assert/strict'
import {spawnSync} from 'node:child_process'
import {writeFileSync} from 'node:fs'
const initial='choose : (A B : Type 0) → A → B → A\nchoose A B first second = ?goal\n'
const open=await check({source:initial})
console.log(JSON.stringify(open))
assert.equal(open.status,'open')
assert.equal(open.goals.length,1)
const {location:{start,end},expected,context}=open.goals[0]
const bytes=Buffer.from(initial)
assert.equal(bytes.subarray(start,end).toString(),'?goal')
const fill=term=>bytes.subarray(0,start).toString()+term+bytes.subarray(end).toString()
const candidates=context.filter(v=>v.type===expected)
assert.equal(candidates.length,1)
const solved=fill(candidates[0].name)
for(const [source,wanted] of [[initial,'open'],[fill('second'),'rejected'],[solved,'accepted'],[solved+initial,'rejected']]){
 const data=await check({source})
 console.log(JSON.stringify(data))
 assert.equal(data.status,wanted)
 const cli=spawnSync(process.execPath,['checker/cli.mjs'],{input:JSON.stringify({source}),encoding:'utf8',timeout:10000})
 assert.equal(cli.status,wanted==='accepted'?0:1,cli.stderr)
 assert.deepEqual(JSON.parse(cli.stdout),data)
 writeFileSync('fixture/src/Lib.antt',source)
 const native=spawnSync('antt',['check','--no-cache','fixture/src'],{encoding:'utf8',timeout:20000})
 assert.equal(native.status===0,wanted==='accepted',native.stderr)
}
for(const request of [{source:solved,extra:1},null,[],{source:42},{source:'λ'.repeat(32769)}]){
 const data=await check(request)
 assert.equal(data.status,'failed')
 assert.equal(data.verdict,null)
}
assert.equal((await check({source:solved})).status,'accepted')
writeFileSync('fixture/src/Lib.antt',solved)
console.log('PASS: unchanged statement, wrong term refused, hole solved from typed context, native replay agreed')

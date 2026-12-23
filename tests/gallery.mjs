import {lessons} from "../playground/examples.mjs"
import {check} from "../build/package/checker/site/check.mjs"
import {spawnSync} from "node:child_process"
import {mkdtempSync,writeFileSync,mkdirSync,rmSync} from "node:fs"
import assert from "node:assert/strict"
const dir=mkdtempSync("build/probe")
try{
  mkdirSync(dir+"/src")
  writeFileSync(dir+"/antt-project.json",'{"name":"Probe"}')
  for(const [i,[label,,,source,answer]] of lessons.entries()){
    if(!source) continue
    for(const [src,expected] of [[source,answer?"open":i===2?"rejected":"accepted"],...(answer?[[source.replace("?goal",answer),"accepted"]]:[])]){
      const result=await check({source:src})
      assert.equal(result.status,expected,JSON.stringify({label,result}))
      writeFileSync(dir+"/src/Lib.antt",src)
      const native=spawnSync("antt",["check","--no-cache","--goals",dir+"/src"],{encoding:"utf8",timeout:15000})
      if(![0,1].includes(native.status)||native.signal)throw Error(native.stderr)
      const status=native.status===0?"accepted":(native.stderr+native.stdout).includes("goal ?goal")?"open":"rejected"
      assert.equal(status,expected,JSON.stringify({label,native}))
      console.log(label,status)
    }
  }
}finally{rmSync(dir,{recursive:true,force:true})}

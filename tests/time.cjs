const {chromium}=require("playwright-core")
const assert=require("node:assert/strict")
;(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROME})
 try {
 const p=await b.newPage()
 for(const stage of ["cold","cached"]){
  if(stage==="cold")await p.goto(process.argv[2]+"/playground/")
  else await p.reload()
  const mods=[]
  const watch=r=>{if(r.url().endsWith(".wasm"))mods.push(r)}
  p.on("response",watch)
  const perf=await p.evaluate(async()=>{
    const run=document.querySelector("#run")
    const reply=document.querySelector("#reply")
    const samples=[]
    for(let i=0;i<6;i++){
      const t=performance.now()
      await new Promise(resolve=>{
       const observer=new MutationObserver(()=>{
        if(reply.dataset.state!=="running"){observer.disconnect();resolve()}
       })
       observer.observe(reply,{attributes:true})
       run.click()
      })
      if(reply.dataset.state!=="accepted")throw Error(reply.textContent)
      samples.push(Math.round(performance.now()-t))
    }
    return samples
  })
  p.off("response",watch)
  console.log(stage,mods.length,"module requests",perf)
  assert.equal(mods.length,stage==="cold"?1:0)
 }
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})

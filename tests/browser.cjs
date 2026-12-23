const {chromium,webkit}=require("playwright-core")
const assert=require("node:assert/strict")
const target=process.argv[2]||"http://127.0.0.1:18745"
;(async()=>{
for(const [engine,path,w] of [[chromium,process.env.CHROME,1360],[webkit,process.env.WK,390]]){
 const browser=await engine.launch({executablePath:path})
 try{
 const p=await browser.newPage({viewport:{width:w,height:940},hasTouch:w<500})
 const errors=[],mods=[]
 await p.addInitScript(()=>Object.defineProperty(navigator,"clipboard",{value:{writeText:async text=>{window.copied=text}}}))
 p.on("request",r=>{
   if (r.method()!=="GET"|| !r.url().startsWith(target+"/")) errors.push("unexpected "+r.url())
 })
 await p.addInitScript(()=>document.addEventListener("securitypolicyviolation",e=>console.error("CSP",e.documentURI,e.blockedURI,e.sourceFile,e.lineNumber)))
 p.on("pageerror",err=>errors.push(err.message))
 p.on("console",m=>{if(m.type()==="error")console.log(p.url(),m.location(),m.text().slice(0,220))})
 p.on("response",r=>{if(r.url().endsWith(".wasm"))mods.push(r.headers())})
 await p.goto(target+"/")
 await p.click("a[href='/playground/']")
 await p.waitForSelector("#title:not(:empty)")
 await p.evaluate(()=>document.fonts.ready)
 if(!process.argv[2])await p.screenshot({path:"build/"+w+".png",fullPage:true,caret:"initial"})
 assert.equal(mods.length,0)
 const layout=async()=>assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
 await layout()
 if(!process.argv[2])continue
 const chapter="lesson07.html#induction"
 const shared="-- <img src=x>\nplus zero m = ?goal\n"
 const url=target+"/playground/#proof="+encodeURIComponent(shared)+"&lesson="+encodeURIComponent(chapter)
 await p.goto(url)
 for(const reload of [false,true]){
   if(reload) await p.reload()
   await p.waitForSelector("#paint .rh-hole")
   assert.equal(await p.inputValue("#source"),shared)
   assert.equal(await p.textContent("#title"),"Shared proof")
   assert.equal(await p.textContent("#paint .rh-hole"),"?goal")
   assert.equal(await p.locator("#paint img").count(),0)
   assert.equal(await p.locator("#guide a").getAttribute("href"),(process.env.BOOK_ORIGIN||"https://proofsallthewaydown.com")+"/"+chapter)
   assert.equal(p.url(),url)
   assert.equal(mods.length,0)
   await layout()
 }
 await p.fill("#source","edited")
 assert.equal(p.url(),url)
 await p.click("#restore")
 assert.equal(await p.inputValue("#source"),shared)
 await p.fill("#source",("x".repeat(150)+"\n").repeat(40))
 await p.evaluate(()=>{ const e=document.querySelector("#source"); e.scrollTop=e.scrollLeft=9999 })
 await p.waitForFunction(()=>{
   const e=document.querySelector("#source"), layer=document.querySelector("#paint")
   return e.scrollTop>0 && e.scrollLeft>0 && e.scrollTop===layer.scrollTop && e.scrollLeft===layer.scrollLeft
 })
 const long="1 ".repeat(1970)+"OK"
 await p.goto(target+"/playground/#proof="+encodeURIComponent(long))
 await p.waitForFunction(v=>document.querySelector("#source").value===v,long)
 assert.equal(await p.isVisible("#paint"),false)
 await p.fill("#source",("1 ".repeat(120)+"\n").repeat(40))
 assert.equal(await p.isVisible("#paint"),false)
 await p.goto(target+"/playground/#proof=abc&lesson=https%3A%2F%2Fevil.invalid")
 await p.waitForFunction(()=>document.querySelector("#source").value==="abc")
 assert.equal(await p.locator("#guide a").count(),0)
 await p.goto(target+"/playground/#proof=%ZZ")
 await p.waitForFunction(()=>document.querySelector("#notice").textContent==="Invalid shared link.")
 await p.goto(target+"/playground/")
 await p.reload()
 await p.waitForSelector("#title:not(:empty)")
 assert.equal(mods.length,0)
 const check=async expected=>{
  await p.click("#run")
  await p.waitForSelector("#reply:not([data-state=running])")
  assert.equal(await p.getAttribute("#reply","data-state"),expected,await p.textContent("#reply"))
 }
 const choose=async i=>w<500?p.selectOption("#mobile",String(i)):p.locator("#gallery button").nth(i).click()
 const start=Date.now()
 await check("accepted")
 console.log(engine.name(),Date.now()-start,mods[0]["content-encoding"],mods[0]["content-length"])
 for(const [i,state] of ["accepted","accepted","rejected","open","open","open","rejected"].entries()){
   await choose(i)
   await check(state)
   await layout()
   if(state==="open"){
     await p.click("#detail button")
     await p.keyboard.insertText(["b","g (f x)","(p, r)"][i-3])
     await check("accepted")
   }
 }
 assert.equal(mods.length,1)
 await p.fill("#source","id : (A : Type 0) → A → A\nid A x = x")
 await p.click("#run")
 await p.fill("#source","invalid")
 await p.waitForTimeout(300)
 assert.equal(await p.getAttribute("#reply","data-state"),"ready")
 const draft="id : (A : Type 0) → A → A\nid A x = x"
 await p.fill("#source",draft)
 await p.click("#share")
 await p.waitForFunction(()=>window.copied)
 const link=await p.evaluate(()=>window.copied)
 assert.equal(link,target+"/playground/#proof="+encodeURIComponent(draft))
 await p.goto(link)
 await p.waitForSelector("#notice:not(:empty)")
 assert.equal(await p.inputValue("#source"),draft)
 assert.equal(await p.getAttribute("#reply","data-state"),"ready")
 await p.evaluate(()=>{document.querySelector("#run").click(); document.querySelector("#run").click()})
 assert.equal(await p.textContent("#status"),"Check stopped")
 await check("accepted")
 const data=await p.evaluate(async()=>{
   const api=await (await fetch("./api.json")).json()
   const lib=await import(api.module)
   return lib[api.function](api.example)
 })
 assert.equal(data.status,"open")
 assert.equal(data.goals[0].expected,"A")
 for(const width of [320,375,740,975,1440]){
   await p.setViewportSize({width,height:850})
   await layout()
 }
 assert.deepEqual(errors,[])
 console.log(engine.name(),"passed")
 }finally{await browser.close()}
}
})().catch(e=>{console.error(e);process.exitCode=1})

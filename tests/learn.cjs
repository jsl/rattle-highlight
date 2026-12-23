const {chromium,webkit}=require("playwright-core")
const assert=require("node:assert/strict")
const target=process.argv[2]
;(async()=>{
for(const [engine,path,w] of [[chromium,process.env.CHROME,1360],[webkit,process.env.WK,390]]){
 const b=await engine.launch({executablePath:path})
 try{
 const p=await b.newPage({viewport:{width:w,height:940},hasTouch:w<500})
 const errors=[]
 p.on("pageerror",err=>errors.push(err.message))
 await p.goto(target+"/")
 await p.click("nav a[href='/learn/']")
 await p.evaluate(()=>document.fonts.ready)
 assert.equal(await p.locator("nav [aria-current]").textContent(),"Learn")
 const zip=await p.locator("#rattle-highlight a[download]").getAttribute("href")
 assert.equal(zip,"/playground/rattle-highlight.zip")
 assert.equal((await p.request.get(target+zip)).status(),200)
 assert.equal(await p.locator("#rattle-highlight a:last-child").getAttribute("href"),"https://github.com/jsl/rattle-highlight")
 const links=await p.locator(".reading a").evaluateAll(items=>items.map(a=>a.href))
 for(const link of links) assert.equal((await p.request.get(link)).status(),200)
 await p.screenshot({path:"build/learn"+w+".png",fullPage:true})
 for(const width of [320,375,740,975,1440]){
   await p.setViewportSize({width,height:850})
   assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),String(width))
 }
 await p.click(".go")
 await p.waitForSelector("#title:not(:empty)")
 await p.click("nav a[href='/learn/']")
 await p.click("a.brand")
 assert.equal(p.url(),target+"/")
 assert.deepEqual(errors,[])
 console.log(engine.name(),"passed")
 }finally{await b.close()}
}
})().catch(e=>{console.error(e);process.exitCode=1})

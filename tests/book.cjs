// Runs against a built mdBook chapter in memory. No book files are modified.
const {chromium,webkit}=require("playwright-core")
const assert=require("node:assert/strict")
const target=process.argv[2]||"http://127.0.0.1:18745"
const book=process.env.BOOK_ORIGIN
const dir="build/public/playground/"
;(async()=>{
for(const [engine,path,width] of [[chromium,process.env.CHROME,1360],[webkit,process.env.WK,390]]){
 const browser=await engine.launch({executablePath:path})
 try{
   const p=await browser.newPage({viewport:{width,height:860}})
   const errors=[]
   p.on("pageerror",e=>errors.push(e.message))
   await p.setContent('<pre><code class="language-antt">data Nat : Type 0 where\nx = ?goal</code></pre>'+
     '<pre><code class="language-rattle">fn add(x: u8) requires { x ≤ 10 } { x }</code></pre>'+
     '<pre><code class="language-antt">data <input type=button><br><span id="anchor">let</span></code></pre>'+
     '<pre><code class="language-rust">fn main() {}</code></pre>')
   const apply=async()=>{
     const code=p.locator("pre code")
     const before=await code.allTextContents()
     await p.addStyleTag({path:dir+"rattle-highlight.css"})
     await p.addScriptTag({path:dir+"rattle-highlight.js"})
     assert.deepEqual(await code.allTextContents(),before)
     assert(await p.locator(".language-antt .rh-keyword").count())
     assert.equal(await p.locator(".language-rust.rh-code").count(),0)
   }
   await apply()
   assert.equal(await p.locator("code input + br + #anchor").count(),1)
   assert.equal(await p.textContent(".rh-clause"),"requires")
   assert.equal(await p.textContent(".rh-hole"),"?goal")
   if(book){
     for(const page of ["levelupa.html","lesson07.html"]){
       await p.goto(book+"/"+page)
       await apply()
       const links=await p.locator("p.try a").evaluateAll(nodes=>nodes.map(a=>a.hash))
       assert(links.length)
       for(const hash of links){
         const proof=decodeURIComponent(hash.slice(7).split("&lesson=")[0])
         await p.goto(target+"/playground/#proof="+encodeURIComponent(proof)+"&lesson="+page)
         await p.waitForFunction(v=>document.querySelector("#source")?.value===v,proof)
         assert.equal(await p.textContent("#paint"),proof+"\n")
         assert.equal(await p.locator("#guide a").getAttribute("href"),book+"/"+page)
       }
       await p.click("#guide a")
       assert.equal(p.url(),book+"/"+page)
       console.log(engine.name(),page,links.length,"round trips")
     }
   }
   assert.deepEqual(errors,[])
   console.log(engine.name(),"book passed")
 }finally{await browser.close()}
}
})()

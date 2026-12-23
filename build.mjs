import {readFileSync as read,writeFileSync as write,cpSync as cp,existsSync,mkdirSync,readdirSync,rmSync} from 'node:fs'
import {brotliCompressSync,gzipSync,constants} from 'node:zlib'
import {createHash} from 'node:crypto'
import {execFileSync} from 'node:child_process'
const text = file=>read(file,"utf8")
if (process.env.STAGE && process.env.STAGE!=="build/next") throw Error("Unknown stage")
const book = process.env.BOOK_ORIGIN || "https://proofsallthewaydown.com"
if (!/^https:\/\/[a-zA-Z0-9.-]+(:\d+)?$/.test(book)) throw Error("Invalid book origin")
const base=existsSync("build/base")?"build/base":"standalone",out=process.env.STAGE||"build/public",site=out+"/playground",tool="build/package"
const blob=read("build/antt.wasm")
if (!WebAssembly.validate(blob)) throw Error("Expected a valid WebAssembly module")
const hash=createHash("sha256").update(blob).digest("hex").slice(0,16)
const name="antt-"+hash+".wasm"
const pack=data=>brotliCompressSync(data,{params:{[constants.BROTLI_PARAM_QUALITY]:9}})
const cache="build/"+name
if (!existsSync(cache+".br")) write(cache+".br",pack(blob))
if (!existsSync(cache+".gz")) write(cache+".gz",gzipSync(blob,{level:9}))
const br=read(cache+".br"),gz=read(cache+".gz")
const size=(br.length/1e6).toFixed(1)+" MB"
console.log({name,raw:blob.length,br:br.length,gzip:gz.length})
cp(base,out,{recursive:true})
mkdirSync(site,{recursive:true})
execFileSync(process.execPath,["highlight/bundle.mjs",site],{stdio:"inherit"})
// Also provide the reusable highlighter without the checker or the rest of Shed.
const bundle="build/highlight-package"
mkdirSync(bundle,{recursive:true})
for(const ext of ["js","mjs","css"])cp(site+"/rattle-highlight."+ext,bundle+"/rattle-highlight."+ext)
cp("LICENSE",bundle+"/LICENSE")
cp("highlight/README.md",bundle+"/README.md")
const notice=text("NOTICE")
const start=notice.indexOf("Rattle Highlight uses adapted vocabulary")
if(start<0) throw Error("Missing highlighter notice")
write(bundle+"/NOTICE",notice.slice(start))
const files=["rattle-highlight.css","rattle-highlight.js","rattle-highlight.mjs","LICENSE","NOTICE","README.md"]
write(bundle+"/SHA256SUMS",files.map(f=>createHash("sha256").update(read(bundle+"/"+f)).digest("hex")+"  "+f+"\n").join(""))
execFileSync("python3",["-m","zipfile","-c","../../"+site+"/rattle-highlight.zip",...files,"SHA256SUMS"],{cwd:bundle})
const home=text(base+"/index.html")
const header=home.match(/<header>.*?<\/header>/s)[0].replace('aria-current="page"','')
const footer=home.match(/<footer>.*?<\/footer>/s)[0]
if(!home.includes("</form>"))throw Error("Check homepage integration")
write(out+"/index.html",home.replace("</form>",'</form><p class="play-link"><a href="/playground/">Try a proof →</a> <small>in your browser</small></p>'))
write(out+"/assets/site.css",text(base+"/assets/site.css")+'\n.hero .play-link{margin:16px 0 0;font-size:16px}.play-link a{font-weight:650}.play-link small{margin-left:6px}\n')
write(out+"/llms.txt",(existsSync(base+"/llms.txt")?text(base+"/llms.txt"):"")+
'\n# Rattle Shed proof playground\n\n- [AnTT checker](/playground/api.json) ESM interface, examples and verdicts.\n- [Local agent kit](/playground/agents.zip) Node CLI and stdio MCP check_antt. Proofs stay local. No remote execution endpoint.\n')
cp("highlight/playground-card.png",site+"/playground-card.png")
write(site+"/index.html",`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Proof playground | Rattle Shed</title><meta name="description" content="Learn AnTT by checking short proofs and solving puzzles in your browser.">
<meta property="og:title" content="Proof playground | Rattle Shed">
<meta property="og:description" content="Learn AnTT by checking short proofs and solving puzzles in your browser.">
<meta property="og:type" content="website">
<meta property="og:image" content="https://rattleshed.dev/playground/playground-card.png">
<meta property="og:image:type" content="image/png">
<meta property="og:image:width" content="800">
<meta property="og:image:height" content="800">
<meta property="og:image:alt" content="Rattle Shed’s green shed emblem">
<meta name="twitter:card" content="summary">
<meta name="twitter:image" content="https://rattleshed.dev/playground/playground-card.png">
<meta name="twitter:image:alt" content="Rattle Shed’s green shed emblem">
<link rel="icon" href="/assets/icon.svg"><link rel="stylesheet" href="/assets/site.css"><link rel="stylesheet" href="./play.css"><link rel="stylesheet" href="./rattle-highlight.css"></head>
<body>${header}${text("playground/body.html")}${footer}</body></html>`)
for(const file of ["NOTICE","LICENSE"])cp(file,site+"/"+file)
for(const file of readdirSync("playground").filter(f=>f!=="body.html"))write(site+"/"+file,text("playground/"+file).replace("DOWNLOAD_SIZE",size).replace("https://proofsallthewaydown.com/",book+"/").replaceAll("./antt.wasm","./"+name))
rmSync(tool,{recursive:true,force:true})
mkdirSync(tool+"/checker/site",{recursive:true})
for(const f of ["cli.mjs","test.mjs"])cp(f,tool+"/checker/"+f)
for(const f of ["api.json","check.mjs","wasi.mjs","worker.mjs","examples.mjs","play.css"])cp("playground/"+f,tool+"/checker/site/"+f)
for(const ext of ["mjs","css"])cp(site+"/rattle-highlight."+ext,tool+"/checker/site/rattle-highlight."+ext)
write(tool+"/checker/site/page.mjs",text("playground/page.mjs").replace("DOWNLOAD_SIZE","local"))
write(tool+"/checker/site/index.html",'<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Proof playground</title><link rel="stylesheet" href="./site.css"><link rel="stylesheet" href="./play.css"><link rel="stylesheet" href="./rattle-highlight.css">'+text("playground/body.html").replace(/<a href="\.\/agents.zip".*?<\/a>/,""))
for(const f of ["site.css",...readdirSync(base+"/assets").filter(f=>f.endsWith(".woff2")||f.endsWith("-LICENSE"))])cp(base+"/assets/"+f,tool+"/checker/site/"+f)
for(const f of ["NOTICE","LICENSE"])cp(f,tool+"/checker/site/"+f)
for(const f of ["NOTICE","LICENSE","proof_server.py","test_server.py","AGENT-GUIDE.md","agent.py","antt-check.tool.json","compare.mjs","repair.mjs","fixture"])cp(f,tool+"/"+f,{recursive:true})
write(tool+"/checker/site/antt.wasm",blob)
execFileSync("python3",["-m","zipfile","-c","../../"+site+"/agents.zip",...readdirSync(tool)],{cwd:tool})
for(const f of readdirSync(site)){
 if(f.endsWith(".wasm")||/\.wasm\.(br|gz)$/.test(f))rmSync(site+"/"+f)
 if(/\.(html|css|mjs|js|json)$/.test(f)){
   const data=read(site+"/"+f)
   write(site+"/"+f+".br",pack(data))
   write(site+"/"+f+".gz",gzipSync(data))
 }
}
write(site+"/"+name,blob)
write(site+"/"+name+".br",br)
write(site+"/"+name+".gz",gz)

// The logo already links home. Keep five navigation items on narrow screens.
mkdirSync(out+"/learn",{recursive:true})
cp("learn/learn.css",out+"/learn/learn.css")
write(out+"/learn/index.html",`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Learn Rattle | Rattle Shed</title><meta name="description" content="Try AnTT proofs, read Proofs All the Way Down or build a Rattle web app with Cascabel.">
<link rel="icon" href="/assets/icon.svg"><link rel="stylesheet" href="/assets/site.css"><link rel="stylesheet" href="./learn.css"></head>
<body>${header}${text("learn/body.html").replaceAll("BOOK/",book+"/")}${footer}</body></html>`)
for(const file of readdirSync(out,{recursive:true}).filter(f=>f.endsWith(".html"))){
  const dest=out+"/"+file
  const active=file.startsWith("learn/")?' aria-current="page"':file.startsWith("playground/")?' aria-current="true"':''
  const html=text(dest).replace(/<nav><a href="\/"[^>]*>Home<\/a>/,'<nav>').replace('<a href="/blog/"', '<a href="/learn/"'+active+'>Learn</a><a href="/blog/"')
  write(dest,html)
  if(file.startsWith("playground/")||file.startsWith("learn/")){
    write(dest+".br",pack(html))
    write(dest+".gz",gzipSync(html))
  }
}
write(out+"/llms.txt",text(out+"/llms.txt")+'\n- [Learn Rattle](/learn/)\n- [Proofs All the Way Down]('+book+'/)\n')
write(out+"/llms.txt",text(out+"/llms.txt")+'- [Rattle Highlight](/learn/#rattle-highlight) AnTT and Rattle syntax highlighting. [Browser bundle](/playground/rattle-highlight.zip) · [Source](https://github.com/jsl/rattle-highlight)\n')

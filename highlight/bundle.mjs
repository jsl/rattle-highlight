import {readFileSync,writeFileSync,copyFileSync} from "node:fs"
import {brotliCompressSync} from "node:zlib"
import {Script} from "node:vm"
const dir=process.argv[2]
const read=name=>readFileSync("highlight/"+name,"utf8")
const lib=read("vocabulary.mjs")+read("highlight.mjs").replace(/^import .*$/m,"")
const script="(()=>{\n"+lib.replace(/^export /gm,"")+read("book.js")+"\n})();\n"
new Script(script)
writeFileSync(dir+"/rattle-highlight.js",script)
writeFileSync(dir+"/rattle-highlight.mjs",lib)
copyFileSync("highlight/highlight.css",dir+"/rattle-highlight.css")
const size=brotliCompressSync(script).length+brotliCompressSync(read("highlight.css")).length
console.log("Book JS + CSS Brotli bytes",size)
if(size>=10000) throw Error("Highlighter size budget exceeded")

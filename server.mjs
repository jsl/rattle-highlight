// Serve only staged assets. Public deployment needs equivalent CDN behaviors.
import {createServer} from "node:http"
import {statSync,createReadStream} from "node:fs"
import {extname} from "node:path"
const base = new URL("./build/public/",import.meta.url)
const types={".html":"text/html; charset=utf-8",".js":"text/javascript",".mjs":"text/javascript",".json":"application/json",".css":"text/css",".wasm":"application/wasm",".webp":"image/webp",".png":"image/png",".svg":"image/svg+xml",".woff2":"font/woff2",".xml":"application/xml",".zip":"application/zip"}
const exists = path => statSync(path,{throwIfNoEntry:false})?.isFile()
createServer((req,res)=>{
 const deny = code=>{res.writeHead(code);res.end()}
 if (!["HEAD","GET"].includes(req.method)) return deny(405)
 const path=req.url.split("?")[0]
 if (!/^\/[a-zA-Z0-9_./-]*$/.test(path)||path.includes("..")||path.includes("//")||/\.(gz|br)$/.test(path))return deny(404)
 const file = path.endsWith("/")? path+"index.html":path
 let url=new URL(file.slice(1),base)
 if (!exists(url)) {
   if (exists(new URL(file.slice(1)+"/index.html",base))) {res.writeHead(308,{Location:file+"/"});return res.end()}
   return deny(404)
 }
 const play = path.startsWith("/playground/")
 const policy = "default-src 'none'; style-src 'self'; script-src 'self'"+(play?" 'wasm-unsafe-eval'; worker-src 'self'; connect-src 'self'":"")+"; img-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'; font-src 'self'"
 const headers={"Content-Type":types[extname(file)]||"text/plain; charset=utf-8","X-Content-Type-Options":"nosniff","Cache-Control":/\/antt-[a-f0-9]{16}\.wasm$/.test(file)?"public,max-age=31536000,immutable":"no-cache","Content-Security-Policy":policy,"Referrer-Policy":"no-referrer","X-Robots-Tag":"noindex","Vary":"Accept-Encoding"}
 const enc = (req.headers['accept-encoding']||"").split(",").map(t=>t.trim().split(/\s*;\s*/)).filter(([,q])=>!q||Number(q.slice(2))>0).map(([name])=>name)
 for (const [name,suffix] of [["br",".br"],["gzip",".gz"]]){
   const candidate=new URL(url.href+suffix)
   if(enc.includes(name)&&exists(candidate)){headers["Content-Encoding"]=name;url=candidate;break}
 }
 headers["Content-Length"]=statSync(url).size
 res.writeHead(200,headers)
 if(req.method==="HEAD")return res.end()
 const stream=createReadStream(url)
 stream.on("error",()=>res.destroy()).pipe(res)
 res.on("close",()=>stream.destroy())
}).listen(Number(process.env.PORT || 18745),"127.0.0.1")

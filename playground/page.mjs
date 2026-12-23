import { highlight } from "./rattle-highlight.mjs"
import { lessons } from "./examples.mjs"
const el = id => document.getElementById(id)
const source = el("source"), run = el("run"), reply = el("reply")
const drafts = lessons.map(x => x[3])
const encoder = new TextEncoder()
let current, worker, timer, loaded = false, revision = 0
function display(state, label, message = "") {
  reply.dataset.state = state
  el("status").textContent = label
  el("detail").textContent = message
}
function finish(discard) {
  clearTimeout(timer)
  if (discard) {
    worker?.terminate()
    worker = undefined
  }
  timer = undefined
  run.innerHTML = '<span aria-hidden="true">▶</span> Check proof'
}
const paint=el("paint")
function syncScroll(){
  el("lines").scrollTop=paint.scrollTop=source.scrollTop
  paint.scrollLeft=source.scrollLeft
}
function sizePaint(){
  // Account for non-overlay scrollbars and manual textarea resizing.
  paint.style.width=source.clientWidth+"px"
  paint.style.height=source.clientHeight+"px"
  // Font rounding can accumulate across styled spans. Keep every character visible.
  if(paint.clientWidth && (paint.scrollWidth!==source.scrollWidth || paint.scrollHeight!==source.scrollHeight)){
    source.parentElement.classList.remove("colored")
  }
  syncScroll()
}
new ResizeObserver(sizePaint).observe(source)
function changed() {
  revision++
  if (timer) finish(true)
  el("notice").replaceChildren()
  drafts[current] = source.value
  const lines=source.value.length<=65536 ? source.value.split("\n") : []
  el("lines").textContent = lines.length<=4096 ? lines.map((_,i)=>i+1).join("\n") : ""
  // Large pastes stay editable without creating an unbounded DOM.
  const color=lines.length>0 && lines.length<=4096 && lines.every(line=>line.length<=512) &&
    highlight(paint,source.value+"\n","antt",4096)
  if(!color) paint.replaceChildren()
  source.parentElement.classList.toggle("colored",color)
  sizePaint()
  el("cost").textContent = loaded ? "Runs on this device" : "First check · DOWNLOAD_SIZE download"
  display("ready", "Ready to check", "Use Check proof to test the code above.")
}
const scratch=lessons.length-1
let incoming
function select(i) {
  if(current===scratch && i!==scratch && location.hash.startsWith("#proof=")){
    history.replaceState(null,"",location.pathname+location.search)
  }
  current = i
  const [name,title,guide,,solution] = lessons[i]
  el("title").textContent = title
  el("guide").textContent = guide
  source.classList.toggle("incoming",Boolean(i===scratch && incoming))
  if(i===scratch && incoming){
    el("title").textContent="Shared proof"
    el("guide").textContent="Review the statement before checking."
    if(incoming.lesson){
      const back=document.createElement("a")
      back.href="https://proofsallthewaydown.com/"+incoming.lesson
      back.textContent="Return to lesson ↗"
      back.title="Proofs All the Way Down"
      el("guide").append(" ",back)
    }
  }
  if (name === "HTTP framing") {
    const a = document.createElement("a")
    a.href = "https://github.com/rattle-foundation/rattle/blob/369fe0d6fa0ca1d858adbf821e4839b42611d758/stack/http/chunked/proofs/Unique.antt#L23"
    a.textContent = "Read split-at ↗"
    el("guide").append(" ", a)
  }
  el("mobile").value = i
  Array.from(el("gallery").children).forEach((b,n)=>b.setAttribute("aria-pressed",n===i))
  source.value = drafts[i]
  source.scrollTop = source.scrollLeft = 0
  el("solution").hidden = !solution
  changed()
}
lessons.forEach(([name],i)=>{
  const number = String(i+1).padStart(2,"0")
  const button = document.createElement("button")
  const n = document.createElement("span")
  n.textContent = number
  button.append(n,name)
  button.onclick = ()=>select(i)
  el("gallery").append(button)
  el("mobile").add(new Option(number+" · "+name,i))
})
el("mobile").onchange = e=>select(Number(e.target.value))
source.oninput = changed
source.onscroll = syncScroll
source.onkeydown = e=>{
  if ((e.ctrlKey || e.metaKey) && e.key==="Enter") { e.preventDefault(); run.click() }
}
el("arrow").onclick = ()=>{
  source.setRangeText("→",source.selectionStart,source.selectionEnd,"end")
  source.focus()
  changed()
}
el("restore").onclick = ()=>{
  drafts[current] = current===scratch && incoming ? incoming.proof : lessons[current][3]
  select(current)
}
el("solution").onclick = ()=>{
  const solution = lessons[current][3].replace("?goal",lessons[current][4])
  el("notice").textContent = solution.split("\n").at(-1)
}
function result({status,errors,goals}) {
  finish(status==="failed")
  if (status!=="failed") {
    loaded = true
    el("cost").textContent = "Runs on this device"
  }
  const labels = {accepted:"✓ Proof accepted",open:"Open goal",rejected:"Proof rejected",failed:"No verdict"}
  display(status,labels[status],status==="accepted"?"AnTT checked every declaration in the editor.":"")
  const bytes = encoder.encode(source.value)
  const decoder = new TextDecoder("utf-8",{ignoreBOM:true})
  for (const item of [...errors,...goals].slice(0,12)) {
    if (item.location) {
      const {start,end,line,column} = item.location
      const b = document.createElement("button")
      b.textContent = "Line "+line+", column "+column
      b.onclick = ()=>{
        const offset = n=>decoder.decode(bytes.subarray(0,n)).length
        source.focus()
        source.setSelectionRange(offset(start), offset(end))
      }
      el("detail").append(b)
    }
    const text = document.createElement("pre")
    text.textContent = item.message ?? [...item.context.map(x=>x.name+" : "+(x.type??"…")), "⊢ "+item.expected].join("\n")
    el("detail").append(text)
  }
}
run.onclick = ()=>{
  if (timer) {
    finish(true)
    return display("failed","Check stopped","No verdict.")
  }
  if (encoder.encode(source.value).length>65536) return display("failed","File too large","Use at most 65,536 UTF-8 bytes.")
  const fail = ()=>{finish(true); display("failed","No verdict","The checker could not finish. Retry or use native AnTT.")}
  try {
    worker ??= new Worker("./worker.mjs",{type:"module"})
    const active = worker, before = revision
    worker.onmessage = e=>{if (worker===active && before===revision) result(e.data)}
    worker.onerror = ()=>{if(worker===active) fail()}
    timer = setTimeout(fail,30000)
    run.textContent = "■ Stop"
    display("running",loaded?"Checking…":"Loading AnTT…","Your proof stays in this browser.")
    worker.postMessage({source:source.value})
  } catch { fail() }
}
el("share").onclick = async ()=>{
  const url = new URL(location.pathname,location.origin)
  url.hash = "proof="+encodeURIComponent(source.value)
  const notice = el("notice")
  if (url.href.length>8000) {
    notice.textContent = "Too long for a share link. Copy the source directly."
    return
  }
  const version = revision
  try {
    await navigator.clipboard.writeText(url.href)
    if (version===revision) notice.textContent = "Link copied. Anyone with it can read this proof."
  } catch {
    if (version!==revision) return
    const input = document.createElement("input")
    input.readOnly = true
    input.value = url.href
    notice.replaceChildren("Copy this link manually",input)
    input.select()
  }
}
function shared() {
  const hash=location.hash
  if (!hash.startsWith("#proof=")) return select(0)
  let proof,lesson
  try {
    if (hash.length>8000) throw Error()
    const parts=hash.slice(7).split("&lesson=")
    proof=decodeURIComponent(parts[0])
    if(parts.length===2){
      const chapter=decodeURIComponent(parts[1])
      if(/^[A-Za-z0-9_-]+\.html(?:#[A-Za-z0-9_-]+)?$/.test(chapter)) lesson=chapter
    }
  } catch {
    select(0)
    el("notice").textContent = "Invalid shared link."
    return
  }
  // Keep the original URL for reload and history. Edits stay local.
  incoming={proof,lesson}
  drafts[scratch]=proof
  select(scratch)
  el("notice").textContent = "Reset restores the original shared proof."
}
window.onhashchange = shared
shared()

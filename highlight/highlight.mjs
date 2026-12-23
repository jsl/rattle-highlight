// SPDX-License-Identifier: Apache-2.0
import {words} from "./vocabulary.mjs"
const keywords = new Set(words.keywords), rattle = new Set(words.rattle)
const clauses = new Set(["requires","ensures","ghost","invariant"])
const delimiter = /[\s"(),.;@{}«»⦃⦄]/
const number = /^(?:0x[\da-f]+(?:_[\da-f]+)*|0o[0-7]+(?:_[0-7]+)*|0b[01]+(?:_[01]+)*|\d+(?:_\d+)*)$/i
const byte = /b'(?:\\x[0-9a-fA-F]{2}|\\[\\"'nrt0]|[ -&(-\[\]-~])'(?=$|[\s"(),.;@{}«»⦃⦄])/y
const quoted = /"(?:[^"\\\n]|\\[^\n])*"?/y
const rtString = /b?"(?:[^"\\]|\\[\s\S])*"?/y
const character = /b?'(?:\\(?:x[\da-fA-F]{2}|u\{[\da-fA-F_]+\}|.)|[^'\\\n])'/uy
const raw = /b?r(#{0,255})"/y
const rtWord = /[\p{L}_][\p{L}\p{N}_]*|\d[\w]*/uy
const ident = /[^\s"(),.;@{}«»⦃⦄]+/uy
const space = /\s+/y
function at(re,source,i) {
  re.lastIndex = i
  return re.exec(source)?.[0]
}
function commentEnd(s,i,open,close) {
  let depth=1
  i+=2
  while(i<s.length && depth) {
    if(s.startsWith(open,i)){depth++;i+=2}
    else if(s.startsWith(close,i)){depth--;i+=2}
    else i++
  }
  return i
}
function anttKind(s,start,end,word,previous) {
  if(s[start-1]===".") return "plain"
  if(word==="package") return "keyword"
  if(s[end]==="." && s[end+1] && !delimiter.test(s[end+1])) return "plain"
  if(keywords.has(word)) return "keyword"
  if(words.sorts.includes(word)) return "sort"
  if(word==="[" || word==="]") return "operator"
  if(words.signs.includes(word)) return "sign"
  if(number.test(word)) return "numeral"
  if(word.startsWith("?")) return "hole"
  if(word==="instance" || word==="instances" || word==="pattern" || word==="from"){
    const rest=s.slice(end,end+512).split("\n",1)[0]
    if(word==="pattern" && /^\s+(?:unfoldable\s+)?abbrev\s/.test(rest)) return "keyword"
    if(word==="instance" && (previous==="let" || !previous) && /^\s+[^\s:=]/.test(rest)) return "keyword"
    if(word==="instances" && (!previous || previous==="pub") && /^\s+[^\s"(),.;@{}«»⦃⦄]+\s+=\s/.test(rest)) return "keyword"
    if(word==="from" && (!previous || previous==="pub") && /^\s+[^"]*?\suse\b/.test(rest) && !/\sopen\s/.test(rest)) return "keyword"
  }
  if(/^[A-Zℕℤℚℝ]/u.test(word)) return "type"
  if((!previous || previous==="abbrev") && /^[\p{L}_]/u.test(word) && at(/[ \t]+:(?=\s|$)/y,s,end)) return "function"
  if(/^[\p{Sm}]+$/u.test(word)) return "operator"
  return "plain"
}

// Emit a lossless stream. A Rattle contract switches to AnTT until its
// matching brace. Braces inside nested comments or strings never count.
export function tokens(source,language="antt") {
  if(language!=="antt" && language!=="rattle") throw Error("Unknown language")
  const result=[]
  let i=0, depth=0, pending=false, previous=""
  while(i<source.length) {
    const antt=language==="antt" || depth>0
    const c=source[i], start=i
    const match=re=>at(re,source,start)
    let kind="plain", text=match(space)
    if(text) {
      if(text.includes("\n")) previous=""
    } else if(source.startsWith(antt?"--":"//",i)){
      const end=source.indexOf("\n",i)
      text=source.slice(i,end<0?source.length:end)
      kind="comment"
    } else if(source.startsWith(antt?"{-":"/*",i)){
      text=source.slice(i,commentEnd(source,i,antt?"{-":"/*",antt?"-}":"*/"))
      kind="comment"
    } else if((text=match(antt?quoted:rtString))) kind="text"
    else if(antt && source[i-1]!=="." && (text=match(byte))) kind="numeral"
    else if(!antt && (text=match(character))) kind="text"
    else if(!antt && (text=match(raw))){
      const close='"'+text.slice(text.indexOf("r")+1,-1)
      const end=source.indexOf(close,i+text.length)
      text=source.slice(i,end<0?source.length:end+close.length)
      kind="text"
    } else if(antt && c==="«"){
      const name=at(ident,source,i+1)
      text=name && source[i+1+name.length]==="»" ? "«"+name+"»" : c
    } else if(antt && source[i-1]!=="." && (source.startsWith("{!",i) || (source.startsWith("!}",i) && (i===0 || /[\s)}!]/.test(source[i-1]))))){
      text=source.slice(i,i+2)
      kind="hole"
    } else if(c==="{" || c==="}"){
      text=c
      if(c==="{" && (pending || depth)) depth++
      if(c==="}" && depth) depth--
      pending=false
    } else if(antt){
      text=match(ident) || c
      if(text==="." && source[i+1]===".") text=".."
      kind=anttKind(source,i,i+text.length,text,previous)
    } else {
      text=match(rtWord) || c
      if(clauses.has(text)){kind="clause";pending=true}
      else if(rattle.has(text)) kind="keyword"
      else if(/^\d/.test(text)) kind="numeral"
      else if(/^(?:[A-Z]|[ui](?:8|16|32|64|128|size)$|bool$|str$|char$)/.test(text)) kind="type"
      else if(previous==="fn") kind="function"
      else if(/[=<>:+*!&|%-]/.test(c)) kind="operator"
      if(c===";") pending=false
    }
    // Only a keyword can introduce a clause. The last segment of M.let is a name.
    if(kind!=="comment" && !/^\s/.test(text)) previous=kind==="keyword" ? text : true
    i+=text.length
    result.push([kind,text])
  }
  return result
}

export function highlight(element,source,language="antt",limit=Infinity) {
  const pieces=tokens(source,language)
  if(pieces.length>limit) return false
  const out=document.createDocumentFragment()
  let plain=""
  for(const [kind,text] of pieces){
    if(kind==="plain"){plain+=text;continue}
    if(plain){out.append(plain);plain=""}
    const span=document.createElement("span")
    span.className="rh-"+kind
    span.textContent=text
    out.append(span)
  }
  if(plain) out.append(plain)
  element.replaceChildren(out)
  return true
}

import assert from "node:assert/strict"
import {readFileSync} from "node:fs"
import {tokens} from "../highlight/highlight.mjs"
const cases=JSON.parse(readFileSync("tests/antt-words.json"))
for(const [source,want] of cases) {
  const got=tokens(source)
  assert.equal(got.map(t=>t[1]).join(""),source)
  assert.deepEqual(got.filter(([k])=>!["plain","type","operator","function"].includes(k)),want,source)
}
console.log(cases.length,"upstream fixtures passed")
const example=`/* outer /* ghost */ ok */
fn add(x: u32) -> u32
  requires { x ≤ 4 }
  ensures small { {- } {- nested -} -} result ≡ ?goal }
{ let s = r#"ghost {"#; x }`
const parts=tokens(example,"rattle")
assert.equal(parts.map(t=>t[1]).join(""),example)
for(const [k,v] of [["function","add"],["clause","requires"],["clause","ensures"],["hole","?goal"],["keyword","let"],["text",'r#"ghost {"#']]){
  assert(parts.some(([kind,text])=>kind===k && text===v),v)
}
assert.deepEqual(tokens('{- {- ?x -} -}'),[["comment","{- {- ?x -} -}"]])
for(const lang of ["antt","rattle"]){
  for(const input of ['"\\', "??", '«what','𐐷{! x !}', "/* unfinished", 'a <script>\r\n', '\t😀', '🧩'.repeat(80)]){
    assert.equal(tokens(input,lang).map(t=>t[1]).join(""),input)
  }
}
const multiline='fn test() { let s = "a\nghost {\n"; let x = 1; }'
assert.equal(tokens(multiline,"rattle").filter(([kind])=>kind==="keyword" ).length,3)
assert.equal(tokens(multiline,"rattle").some(([kind])=>kind==="clause"),false)

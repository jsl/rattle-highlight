// SPDX-License-Identifier: Apache-2.0
// Flatten only decorative highlight.js spans. Preserve arbitrary book markup.
function decorative(node){
  return node.tagName==="SPAN" && node.attributes.length===1 &&
    node.classList.length>0 && Array.from(node.classList).every(name=>name.startsWith("hljs-"))
}
function paintBook(){
  for(const code of document.querySelectorAll("pre code:is(.language-antt,.language-rattle,[data-rattle])")){
    if(code.closest(".editable,[contenteditable]") || code.classList.contains("rh-code")) continue
    if(!Array.from(code.querySelectorAll("*")).every(decorative)) continue
    code.classList.add("rh-code","hljs")
    highlight(code,code.textContent,code.classList.contains("language-antt")?"antt":"rattle")
  }
}
if(document.readyState==="loading") document.addEventListener("DOMContentLoaded",paintBook)
else paintBook()

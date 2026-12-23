// SPDX-License-Identifier: Apache-2.0
// Optional integration test. The browser bundle has no TextMate dependency.
import assert from "node:assert/strict"
import {readFileSync} from "node:fs"
import {createRequire} from "node:module"
import {tokens} from "../highlight/highlight.mjs"

const require = createRequire(import.meta.url)
const tm = require("vscode-textmate")
const onig = require("vscode-oniguruma")
const [root] = process.argv.slice(2)
if (!root) throw Error("Pass the path to a Rattle checkout")
const read = path => JSON.parse(readFileSync(root + "/antt/" + path, "utf8"))
const {samples, signs} = read("tools/words/words.json")
const raw = read("editors/antt.tmLanguage.json")
assert.equal(raw.scopeName, "source.antt")
assert.deepEqual(samples, JSON.parse(readFileSync(new URL("./antt-words.json", import.meta.url))))
await onig.loadWASM(readFileSync(require.resolve("vscode-oniguruma/release/onig.wasm")))
const registry = new tm.Registry({
  onigLib: Promise.resolve(onig),
  loadGrammar: async scope => scope === raw.scopeName ? raw : null
})
const grammar = await registry.loadGrammar(raw.scopeName)
const kinds = new Map([
  ["comment.line.double-dash.antt", "comment"],
  ["comment.block.antt", "comment"],
  ["constant.language.antt", "sort"],
  ["constant.numeric.antt", "numeral"],
  ["invalid.hole.antt", "hole"],
  ["keyword.control.antt", "keyword"],
  ["string.quoted.double.antt", "text"]
])
for (const [line, expected] of samples) {
  const actual = []
  for (const token of grammar.tokenizeLine(line).tokens) {
    const scope = token.scopes.at(-1)
    const text = line.slice(token.startIndex, token.endIndex)
    const kind = scope === "keyword.operator.antt" && signs.includes(text) ? "sign" : kinds.get(scope)
    if (kind) actual.push([kind, text])
  }
  assert.deepEqual(actual, expected, "TextMate: " + line)
  const shed = tokens(line)
  assert.equal(shed.map(([,text]) => text).join(""), line)
  assert.deepEqual(shed.filter(([kind]) => !["plain","type","operator","function"].includes(kind)),
    expected, "Shed: " + line)
}
console.log(samples.length, "lexer samples matched in TextMate and Shed")

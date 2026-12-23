# Rattle Highlight

Color AnTT proofs and Rattle programs in documentation or an editor. This is the dependency-free JavaScript highlighter behind [Rattle Shed’s proof playground](https://rattleshed.dev/playground/). The editor and the WebAssembly checker are included here as a working integration. Highlighting alone needs neither WebAssembly nor a server.

[Download the browser bundle](https://github.com/jsl/rattle-highlight/releases/latest/download/rattle-highlight.zip) · [Source](highlight/) · [Book integration](highlight/README.md) · [Playground build](PLAYGROUND.md)

## Highlight a proof

Extract the release archive next to an HTML page. The classic script colors existing blocks on load. It leaves ordinary Rust and interactive code samples alone.

```html
<link rel="stylesheet" href="./rattle-highlight.css">
<pre><code class="language-antt">id : (A : Type 0) → A → A
id A x = ?goal</code></pre>
<pre><code class="language-rattle">fn five() -> u8
    ensures { result ≡ 5 }
{ 5 }</code></pre>
<script defer src="./rattle-highlight.js"></script>
```

## Use the module in an editor

Load the CSS above. Keep a native input for editing and use a separate, noninteractive element for display.

```js
import {highlight, tokens} from "./rattle-highlight.mjs"

const proof = "id : (A : Type 0) → A → A\nid A x = ?goal"
const pre = document.createElement("pre")
pre.className = "rh-code"
document.body.append(pre)
highlight(pre, proof, "antt")
console.log(tokens(proof, "antt")) // [kind, original text] pairs
```

Use the language name `rattle` for Rattle. Add `rh-dark` to dark editors. The renderer writes text nodes. Avoid inserting untrusted code as HTML. For large pastes, the optional fourth argument to `highlight` caps the token count. A false result leaves the element untouched. See [the editor](playground/page.mjs) for fallback to native text.

## Build and test

Run from the repository root with Node 22. The highlighter needs no package install.

```sh
node tests/highlight.mjs
mkdir -p build/highlight
node highlight/bundle.mjs build/highlight
```

The tokenizer uses the [Foundation AnTT vocabulary](https://github.com/rattle-foundation/rattle/blob/d541d488bbc262fb8c889ad6f1bf316c173cfd70/antt/tools/words/words.json) and [Rattle keywords](https://github.com/rattle-foundation/rattle/blob/d541d488bbc262fb8c889ad6f1bf316c173cfd70/rattle/compiler/syntax/src/keyword.rt). The [sync script](highlight/sync.mjs) updates the tables and test corpus from a checkout. Include a small regression example with syntax fixes.

This is lexical coloring. Name resolution, macros and imported notation can differ from the compiler. The checker and the vocabulary are pinned independently. See [the agent guide](AGENT-GUIDE.md) for checking proofs locally.

Apache-2.0. Keep [LICENSE](LICENSE) and [NOTICE](NOTICE) with redistributions.

# Rattle Highlight

A dependency-free browser highlighter for AnTT and Rattle, licensed under Apache-2.0. The scanner colors source and never executes it. It does not resolve names or import custom syntax. Rattle contracts are recognized by keywords and brace nesting. Incomplete code, macros, custom notation and ambiguous declarations can get approximate colors. Keep using the checker for verdicts.

## Book integration

Copy rattle-highlight.js and rattle-highlight.css into the book's theme directory and include them via the existing mdBook output.html additional-js and additional-css lists. Retain the license and notice in the distribution. Load after mdBook's own syntax script. Use language-antt and language-rattle on pre > code. When the source fences must stay Rust for existing tooling, set data-rattle on the rendered code element only for Rattle. Actual Rust stays unchanged. The adapter skips interactive examples and blocks with markup it cannot safely replace. The standalone script works without importing the checker.

Use the light and dark mdBook themes to check contrast. In the ESM build, import highlight and call highlight(element, source, "antt") or highlight(element, source, "rattle"). Include the stylesheet and add rh-code to the element, plus rh-dark on a dark editor.

## Linking to Shed

Build URLs as playgroundBase + "#proof=" + encodeURIComponent(fullSource) + "&lesson=" + encodeURIComponent("lesson07.html#section-id"). Use a root-level file name and an optional ASCII section id. Limit the entire URL to 8,000 characters. Copy the complete example, including dependencies and newlines. A fragment can be shared or stored in history. Use public examples only. A generic Copy link from the playground omits the book metadata. Reset and reload restore the original example. Edited drafts are local until copied.

Production uses https://rattleshed.dev/playground/ and returns to https://proofsallthewaydown.com/. Only the configured book origin can receive a return link. Coordinate the two releases before enabling lesson metadata.

## Maintenance

From the Shed playground repository root, run the following commands against jsl/rattle-foundation at 685e5bdad09aff3a85e7ab6df40bfff31596276f (draft). The fixtures come from the same upstream snapshot.

    node highlight/sync.mjs "$RATTLE/antt/tools/words/words.json" "$RATTLE/rattle/compiler/syntax/src/keyword.rt"
    node tests/highlight.mjs
    mkdir -p build/highlight
    node highlight/bundle.mjs build/highlight

The normal node build.mjs includes the bundle in build/public/playground. tests/book.cjs accepts the staged Shed origin as its first argument. Set BOOK_ORIGIN at build and test time for the optional live book round trips.

## Comparing Shed and GitHub highlighting

GitHub uses Linguist and TextMate grammars. The browser bundle stays independent of both.
The optional test runs Rattle's own TextMate grammar in Oniguruma and compares the resulting
keywords, signs, sorts, numbers, strings, holes and line comments with the lexer samples.
It also checks that the Shed scanner preserves the source. Identifiers and user-defined
operators have no expected color in these samples. Passing them is evidence about examples,
not a proof of parser equivalence.

Point RATTLE at a checkout with the six new instance samples. Run from the repository root.

    mkdir -p build/textmate
    npm install --prefix build/textmate --no-save --ignore-scripts vscode-textmate@9.4.1 vscode-oniguruma@2.0.1
    NODE_PATH="$PWD/build/textmate/node_modules" node tests/textmate.mjs "$RATTLE"

The [pending Rattle grammar submission](https://github.com/github-linguist/linguist/pull/8421)
includes a grammar with scope `source.antt`. Standalone `.antt` files need a separate AnTT
entry in Linguist. This test runs the grammar in the supplied checkout and does not change
GitHub's language detection.

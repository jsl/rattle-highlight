# Rattle Shed playground

The playground builds using a minimal standalone theme or an existing Shed site. No cloud credentials or proof submission service are needed. The JSON adapter uses the unmodified elaborator and main kernel from Foundation at 369fe0d6fa0ca1d858adbf821e4839b42611d758. The build registers a new workspace member in a scratch checkout. It uses the upstream WASI target and unwind configuration, optimizing for size and stripping symbols. This does not run the CLI's separate proved kernel or load any projects or standard library from disk.

## Build

Have Node 22.22.3 or newer, Python 3.11+, uv and the pinned AnTT Rust nightly with rust-src and wasm32-wasip1. From a clean, disposable checkout of that revision run rustup component add rust-src and rustup target add wasm32-wasip1 under antt/. From here run the following.

```sh
bash adapter/build.sh /path/to/foundation-scratch-worktree
# Optional: place generated Shed assets in build/base to replace the standalone theme.
node build.mjs
node server.mjs
```

The server is bound to loopback port 18745. It serves only build/public with the playground's own content security policy. The build inserts a homepage link below search, adds discovery to /llms.txt, and writes /playground/. Test with a matching native antt on PATH via bash tests/check.sh. For browser tests provide playwright-core, CHROME and WK or its installed browsers and run node tests/browser.cjs http://127.0.0.1:18745 from this directory. WebKit and Chromium must support standardized WASM exception handling.

## Shipping considerations

Build from the current generated site before publishing, integrate the build as a postprocess, and keep the previous fingerprinted module available for existing tabs. Never sync the preview snapshot over the whole public site. Verify that /playground/ maps to index.html. Cache only content-addressed assets immutably. Send the original application/wasm type, negotiate Brotli, gzip or raw before cache lookup, vary on Accept-Encoding and send correct Content-Encoding. The preview server is the reference for this behavior. Only the playground document and worker need script-src 'self' 'wasm-unsafe-eval', worker-src 'self' and connect-src 'self'. Keep Shed's existing restrictions for other routes. Preserve nosniff. Remove the preview noindex header for public sites. Do not expose build/package or any working files. Test on a physical iPhone before a mobile launch claim.

The page never runs shared text until the visitor clicks Check proof. A fragment can be read by the recipient, clipboard and browser history. Never share private material that way. Agent requests run locally and may fail without a verdict. Keep an independent native check for review.

## Reproducing the preview

Use the optional second argument fast to adapter/build.sh for opt-level 1 and 32 codegen units. The default size profile uses opt-level s and upstream fat LTO. Both use the same Rust sources and stack setting. The WASI adapter sets ANTT_STACK_KIB to 900 to match this revision of antt-terms. The allowed WASI host operations are clock, randomness and a synthetic stack-budget setting. File descriptors and path access are denied.

For an isolated draft build use STAGE=build/next node build.mjs. Do not rebuild in place while serving a release. On the preview host the stable path is a symlink to a staged release, with previous fingerprinted files retained. The browser uses the Cache API for fingerprinted WASM when available. If the browser disallows storage the checker still works. Run python3 tests/delivery.py ORIGIN to verify content negotiation and node tests/time.cjs ORIGIN to test reloads. Use the origin without a trailing slash.

The gallery includes a projection of the concluding pairing step of stack/http/chunked/proofs/Unique.antt. It does not verify the parser in the browser. Library-dependent checks still belong in a native project.

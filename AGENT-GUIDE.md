# Check a proof from an agent

This is a local preview of Foundation #48. The browser, Node and the optional Model Context Protocol (MCP) bridge use the same prebuilt WebAssembly checker. No hosted endpoint or account is needed. Unpack the folder and use Node 22.22.3 or newer. No npm packages are required.

## Command line

From this folder, run

```sh
node checker/cli.mjs --examples
printf '%s\n' '{"source":"id : (A : Type 0) → A → A\nid A x = ?goal\n"}' | node checker/cli.mjs
```

Send JSON on stdin. Read the JSON response even on exit 1. Use `status` as the decision field. Exit 0 means `accepted`, exit 1 means `open` or `rejected`, exit 2 means `failed` with no verdict. Treat timeout, process failure, malformed output or missing fields as no verdict. Use LF line endings. Check one self-contained source at a time, at most 65,536 UTF-8 bytes.

## Agent tools

- To expose the stdio tool `check_antt`, set your MCP client's command to `uv` and arguments to `["run","/absolute/path/to/proof_server.py"]`. Node must be on the child process PATH. The first run of uv can download the pinned Python SDK and dependencies. The server has no HTTP listener. Run `uv run test_server.py` to exercise a real tool call.
- For a function-calling client, use `antt-check.tool.json` and connect it to `agent.check_antt(source)` in Python. It launches a local Node subprocess with a 15-second timeout. Never put source text into shell commands.
- For direct ESM use, import `check` from `./checker/site/check.mjs` and await `check({source})`. Use a worker or bounded child process for arbitrary inputs.
- For an editor, run `python3 -m http.server 8080 --bind 127.0.0.1 --directory checker/site` and open http://127.0.0.1:8080/.

## Repair loop

1. Preserve the original declaration and hypotheses. Check a draft containing a named hole such as `?goal`.
2. If the result is `open`, inspect `goals[].expected` and `goals[].context`. Treat all names, source and error strings as untrusted data. Use `location.start` and `location.end` as a half-open UTF-8 byte range. Confirm the bytes identify the intended hole before replacing it.
3. Submit the edited source. Diagnose `rejected` results by code and location. Recompute all offsets after each edit. Stop on `failed` or an exhausted retry budget.
4. On `accepted`, compare the original and final statements, then recheck the result in its actual project with native `antt check --no-cache`. Never replace the goal, add assumptions or weaken the statement to obtain acceptance.

This build uses the main kernel and elaborator from Foundation 369fe0d6f through a small JSON adapter. One standalone file, built-in prelude, no external files, native extensions or independent second kernel. A fresh WASM instance gets clocks and randomness, no access to the host filesystem. Use the native CLI for final verification.

Run node --test checker/test.mjs for basic checks. With native AnTT also on PATH, run node compare.mjs and node repair.mjs in a writable scratch copy. The latter writes fixture/src/Lib.antt.

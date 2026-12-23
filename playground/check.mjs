// SPDX-License-Identifier: Apache-2.0
import {host} from "./wasi.mjs"
export const examples = Object.freeze({
  identity: "id : (A : Type 0) → A → A\nid A x = x\n",
  false: "impossible : (A B : Type 0) → A → B\nimpossible A B x = x\n",
  hole: "id : (A : Type 0) → A → A\nid A x = ?goal\n",
});

export function failure(code, message) {
  return { status: "failed", verdict: null, errors: [{ code, message, location: null }], goals: [] };
}

let compiled;
async function load() {
  const url = new URL("./antt.wasm", import.meta.url);
  if (url.protocol === "file:" && globalThis.process?.versions?.node) {
    const { readFile } = await import("node:fs/promises");
    return WebAssembly.compile(await readFile(url));
  }
  // Some browsers skip HTTP caching for large resources. Cache only
  // the fingerprinted checker. Never cache proof text or responses to checks.
  let cache;
  if (/\/antt-[0-9a-f]{16}\.wasm$/.test(url.pathname)) {
    try {
      cache = await caches.open("shed-antt-v1");
      const hit = await cache.match(url);
      if (hit) {
        try { return await WebAssembly.compileStreaming(hit); }
        catch { await cache.delete(url); }
      }
    } catch { cache = undefined; } // Private sessions may disallow storage.
  }
  const response = await fetch(url);
  if (!response.ok) throw Error("Download failed");
  if (!cache) return WebAssembly.compileStreaming(response);
  const saved = cache.put(url, response.clone()).then(async () => {
    for (const old of await cache.keys()) {
      if (old.url !== url.href) await cache.delete(old);
    }
  }).catch(() => {}); // A quota error must not prevent a check.
  try {
    const module = await WebAssembly.compileStreaming(response);
    await saved;
    return module;
  } catch (e) {
    await saved;
    await cache.delete(url).catch(() => {});
    throw e;
  }
}

export async function check(request) {
  if (!request || typeof request !== "object" || Array.isArray(request) ||
      Object.keys(request).length !== 1 || !Object.hasOwn(request, "source") ||
      typeof request.source !== "string" || !request.source.isWellFormed()) {
    return failure("request", 'Expected {"source":"…"} with valid Unicode.');
  }
  const bytes = new TextEncoder().encode(request.source);
  if (bytes.length > 65536) return failure("size", "Source exceeds 65536 UTF-8 bytes.");
  let module;
  try {
    module = await (compiled ??= load());
  } catch {
    compiled = undefined;
    return failure("load", "Cannot load AnTT. Check the download and WebAssembly exception support.");
  }
  try {
    // No cache, allocations or failed checks survive the instance.
    const runtime = host();
    const { exports: api } = await WebAssembly.instantiate(module,runtime.imports);
    runtime.attach(api.memory);
    const start = api.antt_input(bytes.length);
    new Uint8Array(api.memory.buffer, start, bytes.length).set(bytes);
    const length = api.antt_check();
    const data = new Uint8Array(api.memory.buffer, api.antt_output(), length);
    const result = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(data));
    // Never ask an editor to repair a source file because of a checker fault.
    if (result.status === "failed" ||
        !["accepted", "rejected:user", "accepted:with-axioms", "accepted:with-holes"].includes(result.verdict)) {
      return failure("checker", result.errors[0]?.message ?? "Checker could not decide. Retry with native AnTT.");
    }
    return result;
  } catch {
    return failure("trap", "Checker stopped without a verdict. Try a smaller file or use the CLI.");
  }
}

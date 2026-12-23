// SPDX-License-Identifier: Apache-2.0
import assert from "node:assert/strict";
import { test } from "node:test";
import { readFile } from "node:fs/promises";
import { check, examples } from "./site/check.mjs";

import {host} from "./site/wasi.mjs";

test("only the bounded WASI adapter is imported", async () => {
  const bytes = await readFile(new URL("./site/antt.wasm", import.meta.url));
  const api = host().imports.wasi_snapshot_preview1;
  for (const {module,name,kind} of WebAssembly.Module.imports(await WebAssembly.compile(bytes))) {
    assert.equal(module, "wasi_snapshot_preview1");
    assert.equal(kind, "function");
    assert.ok(Object.hasOwn(api, name), name);
  }
  assert.equal(api.path_open(), 8);
  assert.equal(api.fd_read(), 8);
});

test("the main kernel accepts identity", async () => {
  const result = await check({ source: examples.identity });
  assert.deepEqual(result, { status: "accepted", verdict: "accepted", errors: [], goals: [] });
});

test("a term of A does not prove arbitrary B", async () => {
  const result = await check({ source: examples.false });
  assert.equal(result.status, "rejected");
  assert.equal(result.errors[0].location.line, 2);
  assert.ok(result.errors[0].code && result.errors[0].message);
});

test("a client can repair the named hole using the UTF-8 range and context", async () => {
  const source = "-- λ 🐝\n" + examples.hole;
  const result = await check({ source });
  assert.equal(result.status, "open");
  assert.deepEqual(await check({ source }), result);
  const [goal] = result.goals;
  assert.equal(goal.name, "goal");
  assert.equal(goal.expected, "A");
  const { start, end, line, column } = goal.location;
  assert.deepEqual([line, column], [3, 10]);
  const bytes = Buffer.from(source);
  assert.equal(bytes.subarray(start, end).toString(), "?goal");
  const replacement = goal.context.find(entry => entry.type === goal.expected).name;
  const repaired = bytes.subarray(0, start).toString() + replacement + bytes.subarray(end).toString();
  assert.equal((await check({ source: repaired })).status, "accepted");
});

test("empty, invalid, incomplete and unsupported input cannot pass", async () => {
  for (const source of ["", "-- comment", "id : (", "from missing use x", "axiom postulate : Type 0"]) {
    assert.equal((await check({ source })).status, "rejected", source);
  }
  for (const request of [null, 0, {}, { source: 1 }, { source: "\ud800" },
    { source: examples.identity, allowHoles: true }, { source: "λ".repeat(32769) }]) {
    assert.equal((await check(request)).status, "failed");
  }
});

test("the API description points to a runnable repair example", async () => {
  const api = JSON.parse(await readFile(new URL("./site/api.json", import.meta.url)));
  assert.deepEqual(api.example, { source: examples.hole });
  const mod = await import(new URL(api.module, new URL("./site/", import.meta.url)));
  assert.equal((await mod[api.function](api.example)).status, "open");
});

test("a runtime trap never yields acceptance or poisons the next check", async t => {
  const wasm = t.mock.method(WebAssembly, "instantiate", function () {
    throw new WebAssembly.RuntimeError("test trap");
  });
  const request = { source: examples.identity };
  assert.equal((await check(request)).status, "failed");
  wasm.mock.restore();
  assert.equal((await check(request)).status, "accepted");
});

test("a prelude failure is not a rejection of the user's proof", async t => {
  const memory = new WebAssembly.Memory({ initial: 1 });
  const bytes = new TextEncoder().encode(JSON.stringify({
    status: "rejected", verdict: "rejected:elaborator-bug",
    errors: [{code: "Internal", message: "prelude failed"}], goals: []
  }));
  t.mock.method(WebAssembly, "instantiate", async () => ({exports: {
    memory, antt_input: () => 0, antt_output: () => 0,
    antt_check() {
      new Uint8Array(memory.buffer).set(bytes);
      return bytes.length;
    }
  }}));
  const result = await check({ source: examples.identity });
  assert.equal(result.status, "failed");
  assert.equal(result.verdict, null);
  assert.equal(result.errors[0].message, "prelude failed");
});

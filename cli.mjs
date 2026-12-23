// SPDX-License-Identifier: Apache-2.0
import { check, examples, failure } from "./site/check.mjs";
if (process.argv[2] === "--examples") {
  console.log(JSON.stringify(examples));
} else {
  let result;
  try {
    const decoder = new TextDecoder("utf-8", { fatal: true });
    let input = "";
    for await (const chunk of process.stdin) input += decoder.decode(chunk, { stream: true });
    result = await check(JSON.parse(input + decoder.decode()));
  } catch {
    result = failure("json", "Expected one JSON request.");
  }
  console.log(JSON.stringify(result));
  process.exitCode = result.status === "accepted" ? 0 : result.status === "failed" ? 2 : 1;
}

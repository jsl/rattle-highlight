// SPDX-License-Identifier: Apache-2.0
import { check } from "./check.mjs";
self.onmessage = async ({ data }) => self.postMessage(await check(data));

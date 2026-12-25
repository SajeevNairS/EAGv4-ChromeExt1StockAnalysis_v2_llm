import { test } from "node:test";
import assert from "node:assert/strict";
import { setCached, getCached, CACHE_TTL } from "../src/sources/cache.js";

function fakeStorage() {
  const map = new Map();
  let fullScans = 0;
  return {
    get fullScans() { return fullScans; },
    async get(keys) {
      if (keys === null || keys === undefined) {
        fullScans += 1;
        return Object.fromEntries(map);
      }
      if (Array.isArray(keys)) return Object.fromEntries(keys.filter((k) => map.has(k)).map((k) => [k, map.get(k)]));
      return map.has(keys) ? { [keys]: map.get(keys) } : {};
    },
    async set(obj) { for (const [k, v] of Object.entries(obj)) map.set(k, v); },
    async remove(keys) { for (const k of Array.isArray(keys) ? keys : [keys]) map.delete(k); },
    async clear() { map.clear(); },
  };
}

test("setCached only runs the full-storage cap check periodically, not on every write", async () => {
  const storage = fakeStorage();
  for (let i = 0; i < 24; i += 1) {
    await setCached(`el:px:T${i}`, [i], CACHE_TTL.prices, { storage });
  }
  assert.equal(storage.fullScans, 0, "24 writes must not trigger a full storage scan");
  await setCached("el:px:T24", [24], CACHE_TTL.prices, { storage });
  assert.equal(storage.fullScans, 1, "the 25th write runs the cap check");
  assert.deepEqual(await getCached("el:px:T0", { storage }), [0]);
  assert.deepEqual(await getCached("el:px:T24", { storage }), [24]);
});

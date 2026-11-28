import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

test("the compact pool data matches every file in src/content/pools (run scripts/data/build-pool-data.ts if not)", async () => {
  const { poolIds, poolEntries } = await import("@/domain/players/poolData");
  const dir = join(__dirname, "../src/content/pools");
  const files = readdirSync(dir)
    .filter((f) => f.endsWith(".json"))
    .map((f) => f.slice(0, -5));
  assert.deepEqual([...poolIds()].sort(), files.sort(), "a pool file was added or removed");
  for (const id of files) {
    assert.deepEqual(poolEntries(id), JSON.parse(readFileSync(join(dir, `${id}.json`), "utf8")), `${id} changed`);
  }
});

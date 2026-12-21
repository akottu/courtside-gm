/** Configuration: the generated compact pool data matches every file in src/content/pools (plus seasonAwards.json). */
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { poolEntries, poolIds } from "@/domain/players/poolData";
import { POOL_DATA_JSON } from "@/domain/players/poolData.generated";
import { POOL_DATA_URL, POOL_SIZES } from "@/domain/players/poolIndex.generated";
import { getPool } from "@/domain/players/pools";
import { poolFile } from "../helpers/poolFiles";

const DIR = join(process.cwd(), "src/content/pools");

test("config: the generated pool data has exactly the pools in src/content/pools (run scripts/data/build-pool-data.ts if not)", () => {
  const files = readdirSync(DIR)
    .filter((f) => f.endsWith(".json"))
    .map((f) => f.slice(0, -5));
  assert.deepEqual([...poolIds()].sort(), files.sort(), "a pool file was added or removed");
});

test("config: every pool's generated entries equal its content file (run scripts/data/build-pool-data.ts if not)", () => {
  for (const id of poolIds()) {
    assert.deepEqual(poolEntries(id), poolFile(id), `${id} changed`);
  }
});

test("config: the pool index's sizes are each pool's unique players, Legends included (run scripts/data/build-pool-data.ts if not)", () => {
  for (const id of [...poolIds(), "legends"]) assert.equal(POOL_SIZES[id], getPool(id).length, id);
});

test("config: the file browsers fetch is the same pool data the server reads", () => {
  const file = join(process.cwd(), "public", POOL_DATA_URL);
  assert.ok(existsSync(file), `${POOL_DATA_URL} is missing from public/`);
  assert.equal(readFileSync(file, "utf8"), POOL_DATA_JSON);
});

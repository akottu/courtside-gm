/** Configuration: the generated locker jerseys match the pools (run scripts/data/build-pool-data.ts if not). */
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import playersData from "@/content/players.json";
import { jerseyCatalog } from "@/domain/players/jerseyCatalog";
import { JERSEYS } from "@/domain/players/jerseyIndex.generated";
import type { Player, PoolEntry } from "@/domain/types";

const DIR = join(process.cwd(), "src/content/pools");

test("config: the locker's jerseys are every 90+ team and number in the pools (run scripts/data/build-pool-data.ts if not)", () => {
  const entries = readdirSync(DIR)
    .filter((f) => f.endsWith(".json"))
    .flatMap((f) => JSON.parse(readFileSync(join(DIR, f), "utf8")) as PoolEntry[]);
  assert.deepEqual(JERSEYS, jerseyCatalog(entries, playersData as Player[]));
});

test("config: every locker jersey key is unique", () => {
  assert.equal(new Set(JERSEYS.map((j) => j.key)).size, JERSEYS.length);
});

/** Configuration: the generated locker jerseys match the pools (run scripts/data/build-pool-data.ts if not). */
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import playersData from "@/content/players.json";
import { FICTIONAL_ID, JERSEY_MIN_RATING, jerseyCatalog, jerseyPlayers } from "@/domain/players/jerseyCatalog";
import { AVATAR_JERSEYS } from "@/domain/players/jerseyAvatar";
import { JERSEY_PLAYERS, JERSEYS } from "@/domain/players/jerseyIndex.generated";
import { TEAM_KITS } from "@/domain/players/jerseyEras";
import type { Player, PoolEntry } from "@/domain/types";

const DIR = join(process.cwd(), "src/content/pools");

test("config: the locker's jerseys are every 90+ team and number in the pools (run scripts/data/build-pool-data.ts if not)", () => {
  const entries = readdirSync(DIR)
    .filter((f) => f.endsWith(".json"))
    .flatMap((f) => JSON.parse(readFileSync(join(DIR, f), "utf8")) as PoolEntry[]);
  const poolOnly = jerseyPlayers(entries, playersData as Player[]);
  assert.deepEqual(JERSEY_PLAYERS, poolOnly);
  assert.deepEqual(JERSEYS, jerseyCatalog(entries, [...(playersData as Player[]), ...poolOnly]));
});

test("config: every locker jersey key is unique", () => {
  assert.equal(new Set(JERSEYS.map((j) => j.key)).size, JERSEYS.length);
});

test("config: every pool version rated 90+ has its jersey in the locker, named as in its pool", () => {
  const entries = readdirSync(DIR)
    .filter((f) => f.endsWith(".json"))
    .flatMap((f) => JSON.parse(readFileSync(join(DIR, f), "utf8")) as PoolEntry[]);
  const lockerIds = new Set(AVATAR_JERSEYS.map((j) => j.player.id));
  const names = new Map(AVATAR_JERSEYS.map((j) => [j.player.id, j.player.name]));
  // The movie teams' players (the Monstars, the Goon Squad) have no Legends jerseys.
  const real = entries.filter((e) => e.playerId < FICTIONAL_ID);
  const missing = real.filter((e) => e.rating >= JERSEY_MIN_RATING && !lockerIds.has(e.playerId));
  assert.deepEqual(
    missing.map((e) => e.name),
    [],
  );
  const renamed = real.filter((e) => e.rating >= JERSEY_MIN_RATING && names.get(e.playerId) !== e.name);
  assert.deepEqual(
    renamed.map((e) => `${e.name} is "${names.get(e.playerId)}"`),
    [],
  );
});

test("config: every team a pool card wears has jerseys by era (src/domain/players/jerseyEras.ts)", () => {
  const entries = readdirSync(DIR)
    .filter((f) => f.endsWith(".json"))
    .flatMap((f) => JSON.parse(readFileSync(join(DIR, f), "utf8")) as PoolEntry[]);
  const missing = new Set(
    entries.map((e) => e.teams[0]?.split("/")[0].trim()).filter((t): t is string => !!t && !TEAM_KITS[t]),
  );
  assert.deepEqual(Array.from(missing), []);
});

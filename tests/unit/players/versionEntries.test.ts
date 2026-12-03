/**
 * Action: every distinct player version across every pool (versionEntries,
 * src/domain/players/poolData.ts; Franchise lists its players from it). Each
 * season version ("2009 Kobe Bryant") is its own, at its highest-rated entry;
 * a player with no season version anywhere is there once as himself; a player
 * who has season versions is never also listed without one.
 *
 * Sad path: none today, and not reachable with the shipped data (the function
 * can't be given other data): no pool lists a player who has season versions
 * without a season, so the rule that would drop his plain entry drops nothing;
 * and every pool rates a version the same, so "highest-rated" never beats
 * "earliest pool".
 * Invalid input: none, it takes no arguments (it reads the generated pool data).
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { poolEntries, poolIds, versionEntries } from "@/domain/players/poolData";
import type { PoolEntry } from "@/domain/types";

// Every entry of every pool, in pool order then file order: the oracle.
const ALL: PoolEntry[] = poolIds().flatMap((id) => poolEntries(id));
const keyOf = (e: PoolEntry) => (e.season ? `${e.playerId}@${e.season}` : String(e.playerId));
const SEASONED = new Set(ALL.filter((e) => e.season).map((e) => e.playerId));
const VERSIONS = versionEntries();
/** Every entry of each version, in pool order. */
const BY_KEY = new Map<string, PoolEntry[]>();
for (const e of ALL) BY_KEY.set(keyOf(e), [...(BY_KEY.get(keyOf(e)) ?? []), e]);

// ── Happy path ────────────────────────────────────────────────────────────────

test("every season version, and every player who has none, is listed exactly once", () => {
  const expected = new Set(ALL.filter((e) => e.season || !SEASONED.has(e.playerId)).map(keyOf));
  const keys = VERSIONS.map(keyOf);

  assert.equal(new Set(keys).size, keys.length, "a version is listed twice");
  assert.deepEqual([...keys].sort(), Array.from(expected).sort());
});

test("each version is its entry from the earliest pool that has it", () => {
  // Every pool rates a version the same today (the tie rule decides every pick).
  let inLaterPools = 0;
  for (const v of VERSIONS) {
    const same = BY_KEY.get(keyOf(v)) ?? [];
    if (same.length > 1) inLaterPools++;
    assert.deepEqual(v, same[0], keyOf(v));
  }
  assert.ok(inLaterPools > 0, "the content has a version in two pools");
});

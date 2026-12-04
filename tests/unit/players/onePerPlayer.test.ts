// One version per player (onePerPlayer, drawFromPool; src/domain/players/categories.ts):
// the Daily Draft deals from a pool's raw entries, where a player can be listed for
// several seasons (Dunk Contest: 2010 and 2011 Dwight Howard). A draft never deals
// the same person twice; a pool with no repeats is dealt exactly as before.
import assert from "node:assert/strict";
import { test } from "node:test";
import { drawFromPool, onePerPlayer } from "@/domain/players/categories";
import { getPoolEntries } from "@/domain/players/pools";
import { withSeed } from "@/domain/rng";
import { poolEntryToPlayer } from "@/domain/types";

const raw = (pool: string) => getPoolEntries(pool).map(poolEntryToPlayer);
const dupes = (ids: number[]) => ids.filter((id, i) => ids.indexOf(id) !== i);
const DUNKS = raw("dunk-contest");

// ── Happy ────────────────────────────────────────────────────────────

test("the Dunk Contest's raw entries never deal one player twice, in 60 seeded deals", () => {
  assert.ok(dupes(DUNKS.map((p) => p.id)).length > 0, "fixture: the raw entries repeat players");
  for (let k = 0; k < 60; k++) {
    const dealt = withSeed(`one-per-${k}`, () => drawFromPool(DUNKS));
    assert.equal(dealt.length, 10);
    assert.deepEqual(dupes(dealt.map((p) => p.id)), [], `deal ${k}`);
  }
});

test("each repeated player keeps one of his versions, and every player stays", () => {
  const kept = withSeed("one-per-keep", () => onePerPlayer(DUNKS));
  assert.deepEqual(dupes(kept.map((p) => p.id)), []);
  assert.equal(kept.length, new Set(DUNKS.map((p) => p.id)).size);
  for (const p of kept) assert.ok(DUNKS.includes(p));
});

// ── Sad ──────────────────────────────────────────────────────────────

test("a pool with no repeats is left exactly as it was (seeded draws don't change)", () => {
  const plain = raw("lakers-legends").filter((p, i, all) => all.findIndex((q) => q.id === p.id) === i);
  assert.equal(onePerPlayer(plain), plain);
  assert.deepEqual(
    withSeed("same-deal", () => drawFromPool(plain)),
    withSeed("same-deal", () => drawFromPool([...plain])),
  );
});

// ── Invalid ──────────────────────────────────────────────────────────

test("an empty pool stays empty", () => {
  assert.deepEqual(onePerPlayer([]), []);
});

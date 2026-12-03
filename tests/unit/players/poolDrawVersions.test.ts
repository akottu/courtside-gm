// Dealing a pool that holds several season versions of one player (getPool and
// drawPool, src/domain/players/pools.ts): a draft never deals two versions of
// the same player. The draw's general rules are in tests/unit/players/poolDraw
// and getPool.
// Invalid input: n/a, the pool id is a real pool.
import assert from "node:assert/strict";
import { test } from "node:test";
import { drawPool, getPool, getPoolEntries } from "@/domain/players/pools";
import { withSeed } from "@/domain/rng";

const POOL = "lakers-legends";
const KOBE = 12;
const dupes = (ids: number[]) => ids.filter((id, i) => ids.indexOf(id) !== i);

// ── Happy ────────────────────────────────────────────────────────────

test("a pool with two Kobe seasons deals at most one Kobe, in 40 seeded deals of each kind", () => {
  const seasons = new Set(
    getPoolEntries(POOL)
      .filter((e) => e.playerId === KOBE)
      .map((e) => e.season),
  );
  assert.ok(seasons.size >= 2, "fixture: Lakers Legends has two Kobe seasons");
  for (let k = 0; k < 40; k++) {
    assert.deepEqual(dupes(withSeed(`pv-get-${k}`, () => getPool(POOL)).map((p) => p.id)), [], `getPool ${k}`);
    assert.deepEqual(dupes(withSeed(`pv-draw-${k}`, () => drawPool(POOL)).map((p) => p.id)), [], `drawPool ${k}`);
  }
});

// ── Sad ──────────────────────────────────────────────────────────────

test("across deals, each of the player's seasons gets dealt", () => {
  const dealt = new Set<number | undefined>();
  for (let k = 0; k < 40; k++)
    for (const p of withSeed(`pv-seasons-${k}`, () => getPool(POOL))) if (p.id === KOBE) dealt.add(p.season);
  assert.ok(dealt.size >= 2, `seasons dealt: ${Array.from(dealt).join(", ")}`);
});

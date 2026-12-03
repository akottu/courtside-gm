/** drawPool: draws a standard draft's ten players from a pool, balanced by position. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { drawFromPool } from "@/domain/players/categories";
import { allPoolIds, drawPool, getPool } from "@/domain/players/pools";
import { withSeed } from "@/domain/rng";
import { DEFAULT_POOL, type Player } from "@/domain/types";
import { madeUpPlayer, seeds } from "../../helpers/draft";

const many = (pos: string, n: number): Player[] => Array.from({ length: n }, () => madeUpPlayer(80, [pos]));
const byPosition = (players: Player[]) => {
  const counts = new Map<string, number>();
  for (const p of players) counts.set(p.positions[0], (counts.get(p.positions[0]) ?? 0) + 1);
  return counts;
};

test("every pool with at least ten players draws ten distinct players from that pool", () => {
  for (const id of [...allPoolIds(), "legends"]) {
    const pool = getPool(id);
    if (pool.length < 10) continue;
    const ids = new Set(pool.map((p) => p.id));
    const drawn = withSeed(`draw-${id}`, () => drawPool(id));
    assert.equal(drawn.length, 10, id);
    assert.equal(new Set(drawn.map((p) => p.id)).size, 10, `${id}: no player twice`);
    assert.ok(
      drawn.every((p) => ids.has(p.id)),
      `${id}: only its own players`,
    );
  }
});

test("no position takes more than three of the ten spots in a pool with every position", () => {
  for (let i = 0; i < 30; i++) {
    const drawn = withSeed(`balance-${i}`, () => drawPool(DEFAULT_POOL));
    const counts = new Map<string, number>();
    for (const p of drawn) counts.set(p.positions[0], (counts.get(p.positions[0]) ?? 0) + 1);
    assert.ok(Math.max(...Array.from(counts.values())) <= 3, JSON.stringify(Object.fromEntries(counts)));
  }
});

test("a pool short of big men fills the gap without any position taking more than three spots", () => {
  // drawPool's draw step, on a pool that real content never produces: one C, one PF.
  const pool = [...many("PG", 6), ...many("SG", 6), ...many("SF", 6), ...many("PF", 1), ...many("C", 1)];
  for (const s of seeds("short-bigs", 20)) {
    const drawn = withSeed(s, () => drawFromPool(pool));
    assert.equal(drawn.length, 10, s);
    assert.ok(
      Math.max(...Array.from(byPosition(drawn).values())) <= 3,
      `${s}: ${JSON.stringify(Object.fromEntries(byPosition(drawn)))}`,
    );
  }
});

test("a pool of only six point guards draws all six, past the three-per-position cap", () => {
  const pool = many("PG", 6);
  for (const s of seeds("only-guards", 10)) assert.equal(withSeed(s, () => drawFromPool(pool)).length, 6, s);
});

test("the same seed draws the same ten", () => {
  assert.deepEqual(
    withSeed("same-draw", () => drawPool(DEFAULT_POOL)),
    withSeed("same-draw", () => drawPool(DEFAULT_POOL)),
  );
});

test("a pool with fewer than ten players draws all of them", () => {
  const small = allPoolIds().find((id) => getPool(id).length < 10)!;
  const drawn = withSeed("small", () => drawPool(small));
  assert.equal(drawn.length, getPool(small).length, small);
});

test("an unknown pool id draws nobody", () => {
  assert.deepEqual(
    withSeed("unknown", () => drawPool("no-such-pool")),
    [],
  );
});

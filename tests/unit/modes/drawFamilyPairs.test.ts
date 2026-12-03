// Drawing a family pool for Package Deal (drawPairs on nba-brothers and
// nba-dads-and-sons, src/domain/modes/packageDeal.ts): six real family pairs,
// each person once, never two strangers. Other pools' pairing is in
// tests/unit/modes/drawPairs.
// Invalid input: n/a, the pool id is a real pool.
import assert from "node:assert/strict";
import { test } from "node:test";
import { PACKAGE_PAIRS, drawPairs } from "@/domain/modes/packageDeal";
import { familyPairs } from "@/domain/players/families";
import { withSeed } from "@/domain/rng";

const FAMILY_POOLS = ["nba-brothers", "nba-dads-and-sons"];
const isFamily = (pool: string, a: number, b: number) =>
  familyPairs(pool).some(([x, y]) => (x === a && y === b) || (x === b && y === a));

// ── Happy ────────────────────────────────────────────────────────────

test("every pair drawn from a family pool is a real family pair, in 20 seeded draws of each", () => {
  for (const pool of FAMILY_POOLS)
    for (let k = 0; k < 20; k++)
      for (const {
        players: [a, b],
      } of withSeed(`fam-${pool}-${k}`, () => drawPairs(pool)))
        assert.ok(isFamily(pool, a.id, b.id), `${pool} ${k}: ${a.name} and ${b.name}`);
});

test("a family draw is six pairs with nobody in two of them", () => {
  for (const pool of FAMILY_POOLS)
    for (let k = 0; k < 20; k++) {
      const pairs = withSeed(`fam-once-${pool}-${k}`, () => drawPairs(pool));
      assert.equal(pairs.length, PACKAGE_PAIRS, `${pool} ${k}`);
      const ids = pairs.flatMap((p) => p.players.map((x) => x.id));
      assert.equal(new Set(ids).size, ids.length, `${pool} ${k}: someone twice`);
    }
});

test("the same seed draws the same family pairs, and other seeds other ones", () => {
  const ids = (seed: string) =>
    withSeed(seed, () => drawPairs("nba-brothers")).map((p) => p.players.map((x) => x.id).join("+"));
  assert.deepEqual(ids("fam-same"), ids("fam-same"));
  assert.notDeepEqual(ids("fam-same"), ids("fam-other"));
});

// Drawing a group draft's shared pool (drawGroupPool, src/domain/pvp/groupDraft.ts;
// its only caller is createGroupDraft): five players per GM, with primary
// positions as even as the game type allows, all from that game type.
import assert from "node:assert/strict";
import { test } from "node:test";
import { drawGroupPool } from "@/domain/pvp/groupDraft";
import { getPool } from "@/domain/players/pools";
import { withSeed } from "@/domain/rng";
import type { Player } from "@/domain/types";
import { PLAYERS } from "../../helpers/pvp";

const draw = (seed: string, category: string, seats: number) =>
  withSeed(seed, () => drawGroupPool(category, PLAYERS, seats));
const byPosition = (pool: Player[]) => {
  const n: Record<string, number> = {};
  for (const p of pool) n[p.positions[0]] = (n[p.positions[0]] ?? 0) + 1;
  return n;
};

// ── Happy ───────────────────────────────────────────────────────────

test("8 GMs in All-Decades get 40 different players from the game type, exactly 8 at each primary position", () => {
  for (const seed of ["pool-a", "pool-b", "pool-c"]) {
    const pool = draw(seed, "all-decades", 8);

    assert.equal(pool.length, 40, seed);
    assert.equal(new Set(pool.map((p) => p.id)).size, 40, `${seed}: no player twice`);
    const ids = new Set(getPool("all-decades").map((p) => p.id));
    assert.ok(
      pool.every((p) => ids.has(p.id)),
      `${seed}: all from All-Decades`,
    );
    assert.deepEqual(byPosition(pool), { PG: 8, SG: 8, SF: 8, PF: 8, C: 8 }, seed);
  }
});

test("the same seed draws the same pool in the same order; another seed draws a different one", () => {
  const ids = (seed: string) => draw(seed, "modern-day", 4).map((p) => p.id);

  assert.deepEqual(ids("pool-same"), ids("pool-same"));
  assert.notDeepEqual(ids("pool-same"), ids("pool-other"));
});

test("the pool isn't served by position: the first five aren't always PG, SG, SF, PF, C in order", () => {
  const firstFive = ["pool-o1", "pool-o2", "pool-o3", "pool-o4"].map((s) =>
    draw(s, "all-decades", 4)
      .slice(0, 5)
      .map((p) => p.positions[0])
      .join(),
  );

  assert.ok(firstFive.some((f) => f !== "PG,SG,SF,PF,C"));
  assert.ok(new Set(firstFive).size > 1, "the order changes with the seed");
});

// ── Sad: a game type that can't balance positions ───────────────────

test("Clutch has one center: 3 GMs get him plus 14 others, at least 3 at every other position", () => {
  const pool = draw("pool-clutch", "clutch", 3);
  const n = byPosition(pool);

  assert.equal(pool.length, 15);
  assert.equal(new Set(pool.map((p) => p.id)).size, 15);
  assert.equal(n.C, 1);
  for (const pos of ["PG", "SG", "SF", "PF"]) assert.ok(n[pos] >= 3, `${pos}: ${n[pos]}`);
});

test("the spots the missing centers leave go to drawn positions, not always the first listed (PG)", () => {
  const extras = ["x1", "x2", "x3", "x4", "x5", "x6"].map((s) =>
    JSON.stringify(Object.entries(byPosition(draw(`pool-extra-${s}`, "clutch", 3))).sort()),
  );

  assert.ok(new Set(extras).size > 1, extras.join(" "));
});

test("a game type of only point guards still fills the pool, with point guards", () => {
  const pool = draw("pool-pg", "under-six-feet", 2);

  assert.equal(pool.length, 10);
  assert.deepEqual(byPosition(pool), { PG: 10 });
});

// ── Invalid input ───────────────────────────────────────────────────

test("more GMs than the game type has players for is refused: not enough players", () => {
  // Space Jam: A New Legacy has 6 players; 2 GMs need 10.
  assert.throws(() => draw("pool-small", "space-jam-2", 2), {
    message: "Not enough players in this game type for 2 GMs.",
  });
});

test("an unknown game type has no players and is refused", () => {
  assert.throws(() => draw("pool-unknown", "no-such-pool", 3), /Not enough players/);
});

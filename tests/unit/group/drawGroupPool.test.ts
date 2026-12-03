// Drawing a group draft's shared pool (drawGroupPool, src/domain/pvp/groupDraft.ts;
// its only caller is createGroupDraft): five players per GM, with primary
// positions as even as the game type allows, all from that game type.
import assert from "node:assert/strict";
import { test } from "node:test";
import { drawGroupPool } from "@/domain/pvp/groupDraft";
import { getPool } from "@/domain/players/pools";
import { withSeed } from "@/domain/rng";
import { PLAYERS, byPrimaryPosition, poolTooSmall, poolWhere } from "../../helpers/pvp";

const draw = (seed: string, category: string, seats: number) =>
  withSeed(seed, () => drawGroupPool(category, PLAYERS, seats));
const byPosition = byPrimaryPosition;
const OTHERS = ["PG", "SG", "SF", "PF"];
/** 3 GMs, and a game type with fewer centers than that (but some), and at least 3 at every other position. */
const SHORT_OF_CENTERS = poolWhere("short of centers", (players) => {
  const n = byPosition(players);
  return n.C >= 1 && n.C < 3 && OTHERS.every((pos) => n[pos] >= 3) && players.length >= 15;
});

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

test("a game type with fewer centers than GMs: 3 GMs get every center, at least 3 at every other position, 15 in all", () => {
  const centers = byPosition(getPool(SHORT_OF_CENTERS)).C;
  for (const seed of ["pool-short-c1", "pool-short-c2", "pool-short-c3", "pool-short-c4", "pool-short-c5"]) {
    const pool = draw(seed, SHORT_OF_CENTERS, 3);
    const n = byPosition(pool);

    assert.equal(pool.length, 15, seed);
    assert.equal(new Set(pool.map((p) => p.id)).size, 15, seed);
    assert.equal(n.C, centers, `${seed}: every center in ${SHORT_OF_CENTERS}`);
    for (const pos of OTHERS) assert.ok(n[pos] >= 3, `${seed}: ${pos}: ${n[pos]}`);
  }
});

test("the spots the missing centers leave go to drawn positions, not always the first listed (PG)", () => {
  const extras = ["x1", "x2", "x3", "x4", "x5", "x6"].map((s) =>
    JSON.stringify(Object.entries(byPosition(draw(`pool-extra-${s}`, SHORT_OF_CENTERS, 3))).sort()),
  );

  assert.ok(new Set(extras).size > 1, extras.join(" "));
});

test("a game type of a single position still fills the pool, with that position", () => {
  const single = poolWhere("of one position", (players) => Object.keys(byPosition(players)).length === 1);
  const [pos] = Object.keys(byPosition(getPool(single)));

  const pool = draw("pool-one-pos", single, 2);

  assert.equal(pool.length, 10);
  assert.deepEqual(byPosition(pool), { [pos]: 10 });
});

// ── Invalid input ───────────────────────────────────────────────────

test("more GMs than the game type has players for is refused: not enough players", () => {
  const { pool, seats } = poolTooSmall();
  assert.throws(() => draw("pool-small", pool, seats), {
    message: `Not enough players in this game type for ${seats} GMs.`,
  });
});

test("an unknown game type has no players and is refused", () => {
  assert.throws(() => draw("pool-unknown", "no-such-pool", 3), /Not enough players/);
});

// Starting a standard CPU game from a pool: createDraftFromPool
// (src/domain/draft/draft.ts). GameContext starts the standard game and daily
// themes with it (a random, position-balanced draw of 10: the balancing is
// tested in tests/unit/players/poolDraw.test.ts), and challenge links
// with preserveOrder (the pool exactly as given); the bots' daily games too.
import assert from "node:assert/strict";
import { test } from "node:test";
import { createDraftFromPool, type DraftState } from "@/domain/draft/draft";
import { getPool } from "@/domain/players/pools";
import { withSeed } from "@/domain/rng";
import { ROSTER_SIZE, STARTING_BUDGET } from "@/domain/types";
import { POOL_ID } from "../../helpers/coreCpu";

const POOL = getPool(POOL_ID);
const ids = (s: DraftState) => s.pool.map((p) => p.id);

function assertFresh(s: DraftState) {
  assert.equal(s.phase, "bidding");
  assert.equal(s.currentPlayer?.id, s.pool[0]?.id, "the first player is up");
  assert.deepEqual(
    s.queue.map((p) => p.id),
    ids(s).slice(1),
    "the rest wait in order",
  );
  assert.deepEqual([s.userBudget, s.cpuBudget], [STARTING_BUDGET, STARTING_BUDGET]);
  assert.deepEqual([s.userRoster, s.cpuRoster], [Array(ROSTER_SIZE).fill(null), Array(ROSTER_SIZE).fill(null)]);
  assert.deepEqual([s.history, s.tieCounts, s.reveal, s.autoAward], [[], {}, null, null]);
}

// ── Happy ───────────────────────────────────────────────────────────

test("a new game draws 10 different players from the pool and is ready to bid", () => {
  const s = withSeed("cdp-draw", () => createDraftFromPool(POOL_ID, POOL));
  assert.equal(s.pool.length, 10);
  assert.equal(new Set(ids(s)).size, 10);
  const inPool = new Set(POOL.map((p) => p.id));
  assert.ok(
    ids(s).every((id) => inPool.has(id)),
    "every player is from the pool",
  );
  assertFresh(s);
  assert.deepEqual([s.category, s.humans, s.difficulty], [POOL_ID, ["user"], "medium"]);
});

test("the draw is seeded: the same seed gives the same players in the same order, another seed doesn't", () => {
  const draw = (seed: string) => withSeed(seed, () => ids(createDraftFromPool(POOL_ID, POOL)));
  assert.deepEqual(draw("cdp-a"), draw("cdp-a"));
  assert.notDeepEqual(draw("cdp-a"), draw("cdp-b"));
});

test("a challenge link (preserveOrder) plays the first 10 players exactly as given, at the level given", () => {
  const given = POOL.slice(5, 17); // 12 players: only the first 10 are used
  const s = withSeed("cdp-order", () => createDraftFromPool(POOL_ID, given, ["user"], true, "legend"));
  assert.deepEqual(
    ids(s),
    given.slice(0, 10).map((p) => p.id),
  );
  assertFresh(s);
  assert.equal(s.difficulty, "legend");
});

test("head-to-head: both sides are people when both are given", () => {
  const s = withSeed("cdp-h2h", () => createDraftFromPool(POOL_ID, POOL, ["user", "cpu"]));
  assert.deepEqual(s.humans, ["user", "cpu"]);
});

// ── Sad ─────────────────────────────────────────────────────────────

test("a pool of fewer than 10 players starts a draft with every one of them", () => {
  const short = POOL.slice(0, 6);
  const s = withSeed("cdp-short", () => createDraftFromPool(POOL_ID, short));
  assert.deepEqual([...ids(s)].sort(), short.map((p) => p.id).sort());
  assertFresh(s);
});

// ── Invalid input ───────────────────────────────────────────────────

test("an empty pool starts a draft with nobody up and nobody waiting", () => {
  for (const preserveOrder of [false, true]) {
    const s = withSeed("cdp-empty", () => createDraftFromPool(POOL_ID, [], ["user"], preserveOrder));
    assert.deepEqual([s.currentPlayer, s.queue, s.pool], [null, [], []], `preserveOrder ${preserveOrder}`);
  }
});

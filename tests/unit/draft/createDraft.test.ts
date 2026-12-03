// Starting a CPU game from a list of players: createDraft (src/domain/draft/draft.ts).
// GameContext and the bots start games with it: a random, position-balanced
// draw of 10 from the list, $25 a side, five open slots each.
// Sad path: n/a, it builds a draft from any list and refuses nothing (a short
// or empty list is the invalid-input case below).
import assert from "node:assert/strict";
import { test } from "node:test";
import { createDraft } from "@/domain/draft/draft";
import { getPool } from "@/domain/players/pools";
import { withSeed } from "@/domain/rng";
import { ROSTER_SIZE, STARTING_BUDGET } from "@/domain/types";
import { POOL_ID } from "../../helpers/coreCpu";

const POOL = getPool(POOL_ID);

// ── Happy ───────────────────────────────────────────────────────────

test("a new game: 10 players drawn from the list, the first one up, $25 and five open slots a side", () => {
  const s = withSeed("cd-new", () => createDraft(POOL_ID, POOL));
  assert.equal(new Set(s.pool.map((p) => p.id)).size, 10);
  const inList = new Set(POOL.map((p) => p.id));
  assert.ok(s.pool.every((p) => inList.has(p.id)));
  assert.equal(s.currentPlayer?.id, s.pool[0].id);
  assert.deepEqual(
    s.queue.map((p) => p.id),
    s.pool.slice(1).map((p) => p.id),
  );
  assert.deepEqual(
    { phase: s.phase, user: s.userBudget, cpu: s.cpuBudget, humans: s.humans, difficulty: s.difficulty },
    { phase: "bidding", user: STARTING_BUDGET, cpu: STARTING_BUDGET, humans: ["user"], difficulty: "medium" },
  );
  assert.deepEqual([s.userRoster, s.cpuRoster], [Array(ROSTER_SIZE).fill(null), Array(ROSTER_SIZE).fill(null)]);
  assert.deepEqual([s.history, s.tieCounts], [[], {}]);
});

test("the draw is seeded: the same seed gives the same ten in the same order", () => {
  const draw = (seed: string) => withSeed(seed, () => createDraft(POOL_ID, POOL).pool.map((p) => p.id));
  assert.deepEqual(draw("cd-a"), draw("cd-a"));
  assert.notDeepEqual(draw("cd-a"), draw("cd-b"));
});

// ── Invalid input ───────────────────────────────────────────────────

test("a list of 3 starts a draft with those 3; an empty list, with nobody up", () => {
  const three = withSeed("cd-3", () => createDraft(POOL_ID, POOL.slice(0, 3)));
  assert.deepEqual(
    three.pool.map((p) => p.id).sort(),
    POOL.slice(0, 3)
      .map((p) => p.id)
      .sort(),
  );
  const none = withSeed("cd-0", () => createDraft(POOL_ID, []));
  assert.deepEqual([none.currentPlayer, none.queue], [null, []]);
});

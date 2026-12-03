// Which pools have chemistry switched off (isSingleFranchisePool;
// src/domain/draft/chemistry.ts): a team's legends pool, where nearly every
// player is from one franchise, so every roster would be a full stack.
import assert from "node:assert/strict";
import { test } from "node:test";
import { chemistryBonuses, isSingleFranchisePool } from "@/domain/draft/chemistry";
import { getPool } from "@/domain/players/pools";

// ── Happy ────────────────────────────────────────────────────────────

test("a team's legends pool is one franchise, and its teammates get no chemistry", () => {
  assert.equal(isSingleFranchisePool("mavs-legends"), true);
  const mavs = getPool("mavs-legends")
    .slice(0, 3)
    .map((player) => ({ player, paid: 1, userBid: 1, cpuBid: 0 }));
  assert.deepEqual(chemistryBonuses([...mavs, null, null], "mavs-legends"), [0, 0, 0, 0, 0]);
});

// ── Sad ──────────────────────────────────────────────────────────────

test("mixed pools keep chemistry, rivalries included", () => {
  for (const pool of ["all-stars", "modern-day", "lakers-vs-celtics"])
    assert.equal(isSingleFranchisePool(pool), false, pool);
});

// ── Invalid ──────────────────────────────────────────────────────────

test("no pool, or one that doesn't exist, isn't single-franchise", () => {
  assert.equal(isSingleFranchisePool(undefined), false);
  assert.equal(isSingleFranchisePool("no-such-pool"), false);
});

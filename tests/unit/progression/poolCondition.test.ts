/**
 * Action: how a pool is unlocked, as the play page, PoolPlayersSheet and the
 * pool pages show it (getPoolCondition): the pool's condition, or null for an
 * id outside the unlock system.
 *
 * Sad path: none, a lookup with no refusal, and every pool in the game (Legends
 * included) has a condition today; an id with none is the invalid path.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { getPoolCondition, isPoolTierUnlocked, POOL_CONDITIONS } from "@/domain/progression/poolUnlocks";
import { DEFAULT_POOL } from "@/domain/types";

// ── Happy path ────────────────────────────────────────────────────────────────

test("a pool in the unlock system gets its own condition", () => {
  for (const c of POOL_CONDITIONS) assert.equal(getPoolCondition(c.poolId), c, c.poolId);
});

test("a win-count pool's condition is the wins that unlock it", () => {
  const c = getPoolCondition("roty");
  assert.equal(c?.poolId, "roty");
  assert.ok(c?.winsRequired && c.winsRequired > 0);
  assert.equal(isPoolTierUnlocked("roty", c.winsRequired - 1), false);
  assert.equal(isPoolTierUnlocked("roty", c.winsRequired), true);
});

test("the pool every new player has is free", () => {
  assert.equal(getPoolCondition(DEFAULT_POOL)?.cost, 0);
});

// ── Invalid input ─────────────────────────────────────────────────────────────

test("an unknown, empty, wrong-case or Object built-in id has no condition", () => {
  for (const id of ["no-such-pool", "", "ROTY", "toString", "constructor", "__proto__"]) {
    assert.equal(getPoolCondition(id), null, JSON.stringify(id));
  }
});

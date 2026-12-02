// A pool's price in coins (getPoolCost), as the pool picker shows it and /api/purchase charges it.
import { test } from "node:test";
import assert from "node:assert/strict";
import { POOL_CONDITIONS, getPoolCost } from "@/domain/progression/poolUnlocks";
import { DEFAULT_POOL } from "@/domain/types";

test("every pool in the unlock system costs its listed price", () => {
  for (const c of POOL_CONDITIONS) assert.equal(getPoolCost(c.poolId), c.cost, c.poolId);
});

test("the default pool costs nothing", () => {
  assert.equal(getPoolCost(DEFAULT_POOL), 0);
});

test("a pool outside the unlock system (a daily theme, an unknown id) costs nothing", () => {
  for (const id of ["not-in-the-unlock-system", "", "MODERN-DAY"]) assert.equal(getPoolCost(id), 0, id);
});

// Sad path doesn't apply: every id gets a price (0 when not for sale); whether the player may buy it
// is isPoolTierUnlocked (poolTierUnlock.test.ts).

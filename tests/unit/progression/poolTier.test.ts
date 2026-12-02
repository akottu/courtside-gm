// The tier label a pool shows on the profile's unlock progress (getPoolTier), named after its price band.
// That the bands agree with POOL_COST is a configuration check (tests/config/poolUnlocks.test.ts).
import { test } from "node:test";
import assert from "node:assert/strict";
import { POOL_CONDITIONS, getPoolTier } from "@/domain/progression/poolUnlocks";
import { DEFAULT_POOL } from "@/domain/types";

test("the free default pool is in the Starter tier", () => {
  assert.deepEqual(getPoolTier(DEFAULT_POOL), { wins: 0, label: "Starter", pools: [DEFAULT_POOL] });
});

test("the most expensive pool is in the Legend tier", () => {
  const priciest = POOL_CONDITIONS.reduce((a, b) => (b.cost > a.cost ? b : a));
  assert.equal(getPoolTier(priciest.poolId)?.label, "Legend");
});

test("each pool's tier lists that pool alone", () => {
  for (const c of POOL_CONDITIONS) assert.deepEqual(getPoolTier(c.poolId)?.pools, [c.poolId], c.poolId);
});

test("a pool outside the unlock system has no tier", () => {
  for (const id of ["not-in-the-unlock-system", ""]) assert.equal(getPoolTier(id), null, id);
});

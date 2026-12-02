// Configuration: the pool unlock list agrees with the pools, prices, names and starting coins defined elsewhere.
import { test } from "node:test";
import assert from "node:assert/strict";
import { CATEGORIES } from "@/domain/players/categories";
import { isValidPoolId } from "@/domain/players/pools";
import { COINS, POOL_COST } from "@/domain/progression/coins";
import { THEMES } from "@/domain/progression/dailyThemes";
import { POOL_CONDITIONS, POOL_DISPLAY, getPoolTier } from "@/domain/progression/poolUnlocks";

test("every pool in the unlock list is a pool the app knows", () => {
  for (const c of POOL_CONDITIONS) assert.ok(isValidPoolId(c.poolId), c.poolId);
});

test("no pool appears twice in the unlock list", () => {
  const ids = POOL_CONDITIONS.map((c) => c.poolId);
  assert.deepEqual(
    ids.filter((id, i) => ids.indexOf(id) !== i),
    [],
  );
});

test("no pool has both a win count and a roster condition", () => {
  for (const c of POOL_CONDITIONS) {
    assert.ok(!(c.winsRequired !== undefined && c.checkWin), `${c.poolId} has a win count and a roster check`);
  }
});

test("every pool's tier label (getPoolTier) is the POOL_COST tier its price falls in", () => {
  const tiers = Object.entries(POOL_COST).sort(([, a], [, b]) => a - b);
  for (const c of POOL_CONDITIONS) {
    // The POOL_COST tier: the cheapest whose price is at least this pool's, else the top one.
    const expected = (tiers.find(([, ceiling]) => c.cost <= ceiling) ?? tiers[tiers.length - 1])[0];
    assert.equal(getPoolTier(c.poolId)?.label, expected, `${c.poolId} costs ${c.cost}`);
  }
});

test("every pool in the unlock list has a display name from categories, themes or POOL_DISPLAY", () => {
  for (const c of POOL_CONDITIONS) {
    const named =
      CATEGORIES.some((x) => x.id === c.poolId) || THEMES.some((t) => t.id === c.poolId) || c.poolId in POOL_DISPLAY;
    assert.ok(named, c.poolId);
  }
});

test("a new player's starting coins can buy at least one coin-only pool", () => {
  const coinOnly = POOL_CONDITIONS.filter((c) => !c.winsRequired && !c.checkWin && c.cost > 0);
  assert.ok(coinOnly.some((c) => c.cost <= COINS.STARTING_BALANCE));
});

test(
  "a pool that costs coins doesn't describe itself as free",
  { todo: "violations.md: Pool unlock details (starter pools say Free to unlock but cost 100)" },
  () => {
    const saysFree = POOL_CONDITIONS.filter((c) => c.cost > 0 && /free/i.test(c.description)).map((c) => c.poolId);
    assert.deepEqual(saysFree, []);
  },
);

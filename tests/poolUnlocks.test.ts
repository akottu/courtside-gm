import { test } from "node:test";
import assert from "node:assert/strict";
import playersData from "@/content/players.json";
import {
  POOL_CONDITIONS,
  POOL_DISPLAY,
  checkPoolUnlocks,
  getPoolCondition,
  getPoolCost,
  getPoolTier,
  isPoolTierUnlocked,
  isPoolUnlocked,
  poolDisplayInfo,
} from "@/domain/progression/poolUnlocks";
import { COINS, POOL_COST } from "@/domain/progression/coins";
import { isValidPoolId } from "@/domain/players/pools";
import { poolEntries } from "@/domain/players/poolData";
import { CATEGORIES } from "@/domain/players/categories";
import { THEMES } from "@/domain/progression/dailyThemes";
import { DEFAULT_POOL, type Player } from "@/domain/types";

const P = playersData as Player[];

// ── Fixtures ──────────────────────────────────────────────────────────

/** First `n` player ids matching `pred`, failing loudly if the data has too few. */
function pick(n: number, pred: (p: Player) => boolean, exclude: number[] = []): number[] {
  const ids = P.filter((p) => pred(p) && !exclude.includes(p.id))
    .slice(0, n)
    .map((p) => p.id);
  assert.equal(ids.length, n, "not enough players in players.json for this fixture");
  return ids;
}

const winCountPools = POOL_CONDITIONS.filter((c) => c.winsRequired !== undefined);
const rosterPools = POOL_CONDITIONS.filter((c) => c.checkWin !== undefined);
const coinOnlyPools = POOL_CONDITIONS.filter((c) => !c.winsRequired && !c.checkWin && c.cost > 0);
const MANY_WINS = 1_000_000;

// ── Who may play what ────────────────────────────────────────────────

test("a brand-new player can play only the default pool", () => {
  const playable = POOL_CONDITIONS.filter((c) => isPoolUnlocked(c.poolId, 0)).map((c) => c.poolId);
  assert.deepEqual(playable, [DEFAULT_POOL]);
});

test("the default pool is free and needs no wins or purchase", () => {
  assert.equal(getPoolCost(DEFAULT_POOL), POOL_COST.Starter);
  assert.equal(isPoolTierUnlocked(DEFAULT_POOL, 0), true);
  assert.equal(isPoolUnlocked(DEFAULT_POOL, 0, [], []), true);
});

test("a win-count pool is locked one win short and open at exactly the required wins", () => {
  assert.ok(winCountPools.length > 0);
  for (const c of winCountPools) {
    const need = c.winsRequired!;
    assert.equal(isPoolTierUnlocked(c.poolId, need - 1), false, `${c.poolId} at ${need - 1} wins`);
    assert.equal(isPoolTierUnlocked(c.poolId, need), true, `${c.poolId} at ${need} wins`);
    assert.equal(isPoolTierUnlocked(c.poolId, need + 1), true, `${c.poolId} at ${need + 1} wins`);
  }
});

test("a pool whose tier is open still has to be bought before it can be played", () => {
  for (const c of winCountPools) {
    assert.ok(c.cost > 0, `${c.poolId} has a price`);
    assert.equal(isPoolUnlocked(c.poolId, c.winsRequired!, [], []), false, c.poolId);
    assert.equal(isPoolUnlocked(c.poolId, c.winsRequired!, [c.poolId], []), true, c.poolId);
  }
});

test("buying a pool does not make it playable before its tier is reached", () => {
  for (const c of winCountPools) {
    assert.equal(isPoolUnlocked(c.poolId, c.winsRequired! - 1, [c.poolId], []), false, c.poolId);
  }
  for (const c of rosterPools) {
    assert.equal(isPoolUnlocked(c.poolId, MANY_WINS, [c.poolId], []), false, c.poolId);
  }
});

test("buying one pool does not open a different pool", () => {
  const [a, b] = winCountPools;
  assert.equal(isPoolUnlocked(b.poolId, MANY_WINS, [a.poolId], []), false);
});

test("coin-only pools are open to buy from the start and playable once bought", () => {
  assert.ok(coinOnlyPools.length > 0);
  for (const c of coinOnlyPools) {
    assert.equal(isPoolTierUnlocked(c.poolId, 0), true, c.poolId);
    assert.equal(isPoolUnlocked(c.poolId, 0, [], []), false, c.poolId);
    assert.equal(isPoolUnlocked(c.poolId, 0, [c.poolId], []), true, c.poolId);
  }
});

test("roster-condition pools open only once earned, however many games were won", () => {
  assert.ok(rosterPools.length > 0);
  for (const c of rosterPools) {
    assert.equal(isPoolTierUnlocked(c.poolId, MANY_WINS, []), false, c.poolId);
    assert.equal(isPoolTierUnlocked(c.poolId, 0, [c.poolId]), true, c.poolId);
    assert.equal(isPoolUnlocked(c.poolId, 0, [], [c.poolId]), false, `${c.poolId} not bought`);
    assert.equal(isPoolUnlocked(c.poolId, 0, [c.poolId], [c.poolId]), true, `${c.poolId} earned and bought`);
  }
});

test("earning a roster condition for one pool does not open another", () => {
  assert.equal(isPoolTierUnlocked("left-handed", 0, ["lakers-legends"]), false);
});

test("pools outside the unlock system are open to everyone", () => {
  const id = "not-in-the-unlock-system";
  assert.equal(getPoolCondition(id), null);
  assert.equal(isPoolTierUnlocked(id, 0), true);
  assert.equal(isPoolUnlocked(id, 0, [], []), true);
});

// ── Costs and tiers ──────────────────────────────────────────────────

test("getPoolCost returns each pool's listed price, and 0 for pools that are not for sale", () => {
  for (const c of POOL_CONDITIONS) assert.equal(getPoolCost(c.poolId), c.cost, c.poolId);
  assert.equal(getPoolCost("not-in-the-unlock-system"), 0);
});

test("every pool's tier label is a POOL_COST tier, and its price falls inside that tier", () => {
  const tiers = Object.entries(POOL_COST).sort(([, a], [, b]) => a - b);
  for (const c of POOL_CONDITIONS) {
    const tier = getPoolTier(c.poolId);
    assert.ok(tier, c.poolId);
    const i = tiers.findIndex(([label]) => label === tier.label);
    assert.ok(i >= 0, `${c.poolId}: tier ${tier.label} is in POOL_COST`);
    const [, ceiling] = tiers[i];
    const floor = i === 0 ? -1 : tiers[i - 1][1];
    if (i === tiers.length - 1) assert.ok(c.cost > floor, `${c.poolId} above ${floor}`);
    else assert.ok(c.cost > floor && c.cost <= ceiling, `${c.poolId} cost ${c.cost} in (${floor}, ${ceiling}]`);
    assert.deepEqual(tier.pools, [c.poolId]);
  }
});

test("free pools are in the Starter tier and the priciest tier is Legend", () => {
  assert.equal(getPoolTier(DEFAULT_POOL)?.label, "Starter");
  const priciest = POOL_CONDITIONS.reduce((a, b) => (b.cost > a.cost ? b : a));
  assert.equal(priciest.cost, POOL_COST.Legend);
  assert.equal(getPoolTier(priciest.poolId)?.label, "Legend");
});

test("getPoolTier has no tier for a pool outside the unlock system", () => {
  assert.equal(getPoolTier("not-in-the-unlock-system"), null);
});

test("a new player's starting coins can buy at least one coin-only pool", () => {
  assert.ok(coinOnlyPools.some((c) => c.cost <= COINS.STARTING_BALANCE));
});

// ── Roster conditions ────────────────────────────────────────────────

test("winning with 2 lefties unlocks Left-Handed; 1 lefty does not", () => {
  const lefties = new Set(poolEntries("left-handed").map((e) => e.playerId));
  const two = pick(2, (p) => lefties.has(p.id));
  const others = pick(4, (p) => !lefties.has(p.id));
  assert.ok(checkPoolUnlocks([...two, ...others.slice(0, 3)], []).includes("left-handed"));
  assert.ok(!checkPoolUnlocks([two[0], ...others], []).includes("left-handed"));
});

test("winning with 3 Lakers unlocks Lakers Legends; 2 Lakers do not", () => {
  const lakers = pick(3, (p) => p.teams.includes("Lakers"));
  const others = pick(3, (p) => !p.teams.includes("Lakers"));
  assert.ok(checkPoolUnlocks([...lakers, ...others.slice(0, 2)], []).includes("lakers-legends"));
  assert.ok(!checkPoolUnlocks([...lakers.slice(0, 2), ...others], []).includes("lakers-legends"));
});

test("winning with a Laker and a Celtic unlocks the rivalry pool; two Lakers do not", () => {
  const lakers = pick(2, (p) => p.teams.includes("Lakers") && !p.teams.includes("Celtics"));
  const [celtic] = pick(1, (p) => p.teams.includes("Celtics") && !p.teams.includes("Lakers"));
  const neutral = pick(3, (p) => !p.teams.includes("Lakers") && !p.teams.includes("Celtics"));
  assert.ok(checkPoolUnlocks([lakers[0], celtic, ...neutral], []).includes("lakers-vs-celtics"));
  assert.ok(!checkPoolUnlocks([...lakers, ...neutral], []).includes("lakers-vs-celtics"));
});

test("winning with a #23 unlocks Jersey #23; a roster without one does not", () => {
  const [wears23] = pick(1, (p) => p.number === 23);
  const others = pick(5, (p) => p.number !== 23);
  assert.ok(checkPoolUnlocks([wears23, ...others.slice(0, 4)], []).includes("jersey-23"));
  assert.ok(!checkPoolUnlocks(others, []).includes("jersey-23"));
});

test("winning with 3 centers unlocks C Only; 2 centers do not", () => {
  const centers = pick(3, (p) => p.positions[0] === "C");
  const others = pick(3, (p) => p.positions[0] !== "C");
  assert.ok(checkPoolUnlocks([...centers, ...others.slice(0, 2)], []).includes("c-only"));
  assert.ok(!checkPoolUnlocks([...centers.slice(0, 2), ...others], []).includes("c-only"));
});

test("winning with no champions unlocks No Rings; one champion on the roster blocks it", () => {
  const ringless = pick(5, (p) => !p.accolades.some((a) => a.includes("Champion")));
  const [champ] = pick(1, (p) => p.accolades.some((a) => /\bChampion\b/.test(a)));
  assert.ok(checkPoolUnlocks(ringless, []).includes("no-rings"));
  assert.ok(!checkPoolUnlocks([champ, ...ringless.slice(0, 4)], []).includes("no-rings"));
});

test("checkPoolUnlocks never returns a pool the player already earned", () => {
  const lefties = new Set(poolEntries("left-handed").map((e) => e.playerId));
  const roster = pick(5, (p) => lefties.has(p.id));
  const fresh = checkPoolUnlocks(roster, []);
  assert.ok(fresh.includes("left-handed"));
  const again = checkPoolUnlocks(roster, ["left-handed"]);
  assert.ok(!again.includes("left-handed"));
  assert.deepEqual(
    again,
    fresh.filter((id) => id !== "left-handed"),
  );
  assert.deepEqual(checkPoolUnlocks(roster, fresh), []);
});

test("checkPoolUnlocks returns only roster-condition pools, each once", () => {
  const rosterIds = new Set(rosterPools.map((c) => c.poolId));
  for (let start = 0; start + 5 <= 50; start += 5) {
    const found = checkPoolUnlocks(
      P.slice(start, start + 5).map((p) => p.id),
      [],
    );
    assert.equal(new Set(found).size, found.length);
    for (const id of found) assert.ok(rosterIds.has(id), `${id} is a roster-condition pool`);
  }
});

test("win-count pools are never unlocked by a roster check, even an all-star roster", () => {
  const found = checkPoolUnlocks(
    P.slice(0, 5).map((p) => p.id),
    [],
  );
  for (const c of winCountPools) assert.ok(!found.includes(c.poolId), c.poolId);
});

// ── Data integrity ───────────────────────────────────────────────────

test("every pool in the unlock system is a pool the app knows", () => {
  for (const c of POOL_CONDITIONS) assert.ok(isValidPoolId(c.poolId), c.poolId);
});

test("no pool appears twice in the unlock conditions", () => {
  const ids = POOL_CONDITIONS.map((c) => c.poolId);
  assert.equal(new Set(ids).size, ids.length);
});

test("every price is a non-negative whole number of coins", () => {
  for (const c of POOL_CONDITIONS) assert.ok(Number.isInteger(c.cost) && c.cost >= 0, `${c.poolId}: ${c.cost}`);
});

test("every win requirement is a positive whole number and no pool has two kinds of condition", () => {
  for (const c of POOL_CONDITIONS) {
    if (c.winsRequired !== undefined) assert.ok(Number.isInteger(c.winsRequired) && c.winsRequired > 0, c.poolId);
    assert.ok(!(c.winsRequired !== undefined && c.checkWin), `${c.poolId} has both a win count and a roster check`);
    assert.ok(c.description.trim().length > 0, c.poolId);
  }
});

test("only the default pool is free", () => {
  assert.deepEqual(
    POOL_CONDITIONS.filter((c) => c.cost === 0).map((c) => c.poolId),
    [DEFAULT_POOL],
  );
});

test("getPoolCondition finds every pool's condition", () => {
  for (const c of POOL_CONDITIONS) assert.equal(getPoolCondition(c.poolId), c);
});

test("every pool in the unlock system has a display name from categories, themes or POOL_DISPLAY", () => {
  for (const c of POOL_CONDITIONS) {
    const known =
      CATEGORIES.some((x) => x.id === c.poolId) || THEMES.some((t) => t.id === c.poolId) || c.poolId in POOL_DISPLAY;
    assert.ok(known, c.poolId);
    assert.ok(poolDisplayInfo(c.poolId).name.length > 0, c.poolId);
  }
});

test("poolDisplayInfo prefers a category's name, then a theme's, then POOL_DISPLAY, then a title-cased id", () => {
  const cat = CATEGORIES[0];
  assert.equal(poolDisplayInfo(cat.id).name, cat.name);
  const theme = THEMES.find((t) => !CATEGORIES.some((c) => c.id === t.id))!;
  assert.deepEqual(poolDisplayInfo(theme.id), { name: theme.name, emoji: theme.emoji, description: theme.description });
  assert.equal(poolDisplayInfo("legends").name, POOL_DISPLAY.legends.name);
  assert.deepEqual(poolDisplayInfo("some-new-pool"), { name: "Some New Pool" });
});

test("Pool unlocks: Dynasties and Team USA unlock from their own pools' players (they never could)", () => {
  const ids = (pool: string, n: number) => Array.from(new Set(poolEntries(pool).map((e) => e.playerId))).slice(0, n);
  for (const pool of ["dynasty", "team-usa"]) {
    const cond = getPoolCondition(pool)!;
    assert.ok(cond.checkWin!(ids(pool, 3)), `${pool}: three of its players unlock it`);
    assert.ok(!cond.checkWin!(ids("rappers", 5)), `${pool}: five rappers don't`);
  }
});

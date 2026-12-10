/**
 * Action: the Shop works out where every pool stands for a player (poolShop:
 * theirs, for sale, or still to earn) and what their coins can open right now
 * (affordableUnlocks, the line under a game's results). src/domain/progression/shop.ts
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { affordableUnlocks, isShopTab, poolShop, shopHref, SHOP_TABS, type ShopPool } from "@/domain/progression/shop";
import { getPoolCondition, getPoolCost, isPoolUnlocked, POOL_CONDITIONS } from "@/domain/progression/poolUnlocks";
import type { ModeStatus } from "@/domain/progression/modeUnlocks";
import { DEFAULT_POOL } from "@/domain/types";

/** For sale from the start for coins (no wins needed). */
const COIN_ONLY = POOL_CONDITIONS.find((c) => c.cost > 0 && !c.winsRequired && !c.checkWin)!.poolId;
/** On sale after 10 wins. */
const TEN_WINS = POOL_CONDITIONS.find((c) => c.winsRequired === 10)!.poolId;
/** On sale after a win with certain players (tracked in unlocked_pools). */
const ROSTER = POOL_CONDITIONS.find((c) => c.checkWin && c.cost > 0)!.poolId;

const mode = (over: Partial<ModeStatus>): ModeStatus =>
  ({
    id: "blacktop",
    name: "Blacktop",
    unlocked: false,
    forSale: true,
    cost: 500,
    played: 0,
    progress: 0,
    ...over,
  }) as ModeStatus;
const pool = (poolId: string, cost: number, name = poolId): ShopPool => ({
  poolId,
  name,
  cost,
  condition: null,
  progress: null,
});

// ── Happy path ────────────────────────────────────────────────────────────────

test("a new player owns the free pool, can buy the coin-only pools, and must earn the rest, every pool in one place", () => {
  const s = poolShop(0, [], []);
  assert.equal(s.owned, POOL_CONDITIONS.filter((c) => isPoolUnlocked(c.poolId, 0, [], [])).length);
  assert.ok(isPoolUnlocked(DEFAULT_POOL, 0, [], []));
  assert.ok(s.ready.some((p) => p.poolId === COIN_ONLY));
  assert.ok(!s.ready.some((p) => p.poolId === TEN_WINS));
  const earning = s.earn.flatMap((g) => g.pools.map((p) => p.poolId));
  assert.ok(earning.includes(TEN_WINS) && earning.includes(ROSTER));
  // Nothing is in two places.
  const listed = [...s.ready.map((p) => p.poolId), ...earning];
  assert.equal(new Set(listed).size, listed.length);
});

test("pools for sale are listed cheapest first, each with its price", () => {
  const { ready } = poolShop(100, [], []);
  for (let i = 1; i < ready.length; i++) assert.ok(ready[i - 1].cost <= ready[i].cost, `${ready[i].poolId} after`);
  for (const p of ready) assert.equal(p.cost, getPoolCost(p.poolId));
});

test("a win-count pool shows the wins so far toward it; a pool still to earn says what it takes", () => {
  const s = poolShop(4, [], []);
  const ten = s.earn.flatMap((g) => g.pools).find((p) => p.poolId === TEN_WINS)!;
  assert.deepEqual(ten.progress, { have: 4, need: 10 });
  assert.equal(ten.condition, getPoolCondition(TEN_WINS)!.description);
  const roster = s.earn.flatMap((g) => g.pools).find((p) => p.poolId === ROSTER)!;
  assert.equal(roster.progress, null);
});

test("wins put a pool on sale, buying makes it the player's, and a roster win (unlocked_pools) puts one on sale", () => {
  assert.ok(poolShop(10, [], []).ready.some((p) => p.poolId === TEN_WINS));
  const bought = poolShop(10, [TEN_WINS], []);
  assert.ok(!bought.ready.some((p) => p.poolId === TEN_WINS));
  assert.equal(bought.owned, poolShop(10, [], []).owned + 1);
  assert.ok(poolShop(0, [], [ROSTER]).ready.some((p) => p.poolId === ROSTER));
});

test("affordableUnlocks lists the pools for sale and the locked modes the coins cover, cheapest first", () => {
  const ready = [pool("a", 1000, "A"), pool("b", 100, "B"), pool("c", 5000, "C")];
  const modes = [
    mode({ id: "blacktop", name: "Blacktop", cost: 500 }),
    mode({ id: "deficit", name: "Deficit", cost: 900 }),
  ];
  assert.deepEqual(
    affordableUnlocks(1000, ready, modes).map((a) => [a.kind, a.id, a.cost]),
    [
      ["pool", "b", 100],
      ["mode", "blacktop", 500],
      ["mode", "deficit", 900],
      ["pool", "a", 1000],
    ],
  );
});

test("the Shop's tabs have addresses, and only those names are tabs", () => {
  assert.equal(shopHref(), "/shop?tab=style");
  assert.equal(shopHref("pools"), "/shop?tab=pools");
  for (const t of ["style", "pools", "modes"]) assert.ok(isShopTab(t), t);
  assert.deepEqual([...SHOP_TABS], ["style", "pools", "modes"]);
});

// ── Sad path ──────────────────────────────────────────────────────────────────

test("too few coins, an open mode, a mode not on sale yet, or a free pool is never offered as something to unlock", () => {
  const ready = [pool("free", 0), pool("dear", 2000)];
  const modes = [
    mode({ unlocked: true, cost: 100 }),
    mode({ id: "x", cost: 3000 }),
    mode({ id: "y", forSale: false, cost: 50 }),
  ];
  assert.deepEqual(affordableUnlocks(1500, ready, modes), []);
  assert.deepEqual(affordableUnlocks(0, poolShop(0, [], []).ready, null), []);
});

test("a player who owns every pool has nothing for sale and nothing to earn", () => {
  const all = POOL_CONDITIONS.map((c) => c.poolId);
  const s = poolShop(10_000, all, all);
  assert.deepEqual([s.owned, s.ready, s.earn], [s.total, [], []]);
});

// ── Invalid input ─────────────────────────────────────────────────────────────

test("unknown pool ids in the purchases change nothing, negative coins open nothing, and other tab names aren't tabs", () => {
  assert.deepEqual(poolShop(0, ["no-such-pool"], ["nope"]), poolShop(0, [], []));
  assert.deepEqual(affordableUnlocks(-50, poolShop(100, [], []).ready, [mode({})]), []);
  for (const t of ["", "Modes", "shop", null, undefined]) assert.equal(isShopTab(t), false, String(t));
});

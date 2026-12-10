/**
 * The Shop (/shop): every pool and mode a player can open, and where each
 * stands for them. A pool is opened in two steps: its condition (wins, or a
 * win with certain players) makes it for sale, then coins buy it. A mode the
 * same: games in the one before it put it on sale, then coins buy it
 * (src/domain/progression/modeUnlocks).
 */
import { POOL_GROUPS } from "@/domain/players/poolGroups";
import {
  getPoolCondition,
  getPoolCost,
  isPoolTierUnlocked,
  isPoolUnlocked,
  poolDisplayInfo,
  POOL_CONDITIONS,
} from "./poolUnlocks";
import type { ModeStatus } from "./modeUnlocks";

export interface ShopPool {
  poolId: string;
  name: string;
  /** Coins to buy it once it's for sale (0: free once earned). */
  cost: number;
  /** What makes it for sale ("Win 20 games"), when something does. */
  condition: string | null;
  /** Wins toward a win-count condition, when it's one. */
  progress: { have: number; need: number } | null;
}

export interface PoolShop {
  /** Pools the player can play. */
  owned: number;
  /** Every pool in the shop. */
  total: number;
  /** For sale now: cheapest first. */
  ready: ShopPool[];
  /** Still to earn, by the pool browser's groups; closest first within a group. */
  earn: { group: string; pools: ShopPool[] }[];
}

const item = (poolId: string, wins: number): ShopPool => {
  const cond = getPoolCondition(poolId);
  return {
    poolId,
    name: poolDisplayInfo(poolId).name,
    cost: getPoolCost(poolId),
    condition: cond?.description ?? null,
    progress: cond?.winsRequired ? { have: Math.min(wins, cond.winsRequired), need: cond.winsRequired } : null,
  };
};

/** Where every pool stands for a player with these wins, purchases and earned pools. */
export function poolShop(wins: number, purchased: string[], unlocked: string[]): PoolShop {
  const all = POOL_CONDITIONS.map((c) => c.poolId);
  const owned = all.filter((id) => isPoolUnlocked(id, wins, purchased, unlocked));
  const ownedSet = new Set(owned);
  const ready = all
    .filter((id) => !ownedSet.has(id) && isPoolTierUnlocked(id, wins, unlocked))
    .map((id) => item(id, wins))
    .sort((a, b) => a.cost - b.cost || a.name.localeCompare(b.name));
  const readySet = new Set(ready.map((p) => p.poolId));
  const toEarn = (id: string) => all.includes(id) && !ownedSet.has(id) && !readySet.has(id);
  // Win-count pools nearest first, then the roster challenges.
  const closeness = (p: ShopPool) => (p.progress ? p.progress.need - p.progress.have : Number.MAX_SAFE_INTEGER);
  const earn = POOL_GROUPS.map((g) => ({
    group: g.label,
    pools: g.pools
      .filter(toEarn)
      .map((id) => item(id, wins))
      .sort((a, b) => closeness(a) - closeness(b) || a.name.localeCompare(b.name)),
  })).filter((g) => g.pools.length > 0);
  return { owned: owned.length, total: all.length, ready, earn };
}

/** Something the player can open with the coins they have right now. */
export interface Affordable {
  kind: "pool" | "mode";
  id: string;
  name: string;
  cost: number;
}

/**
 * Everything the player could open now with `coins`: pools and locked modes on
 * sale to them whose price they have. Cheapest first; free pools (cost 0) aren't
 * listed, since nothing stands between the player and them but a tap.
 */
export function affordableUnlocks(coins: number, ready: ShopPool[], modes: ModeStatus[] | null): Affordable[] {
  const pools: Affordable[] = ready
    .filter((p) => p.cost > 0 && p.cost <= coins)
    .map((p) => ({ kind: "pool", id: p.poolId, name: p.name, cost: p.cost }));
  const locked: Affordable[] = (modes ?? [])
    .filter((m) => !m.unlocked && m.forSale && m.cost > 0 && m.cost <= coins)
    .map((m) => ({ kind: "mode", id: m.id, name: m.name, cost: m.cost }));
  return [...pools, ...locked].sort((a, b) => a.cost - b.cost || a.name.localeCompare(b.name));
}

/** The Shop's tabs, and the address of each. */
export const SHOP_TABS = ["modes", "pools", "style"] as const;
export type ShopTab = (typeof SHOP_TABS)[number];
export const isShopTab = (v: string | null | undefined): v is ShopTab => SHOP_TABS.includes(v as ShopTab);
export const shopHref = (tab: ShopTab = "modes") => `/shop?tab=${tab}`;

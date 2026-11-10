/**
 * Pool unlock progression system.
 *
 * Two layers:
 * 1. Win tiers gate which pools BECOME available to purchase.
 * 2. Coins must be spent to actually unlock individual pools.
 *
 * Starter pools (Modern Day) are free. The weekly challenge is always open.
 */

import { CATEGORIES } from "./categories";
import { THEMES } from "./dailyThemes";
import { POOL_COST } from "./coins";

export interface UnlockTier {
  /** Number of wins required to unlock this tier. */
  wins: number;
  /** Human-readable label for the tier. */
  label: string;
  /** Pool IDs in this tier. */
  pools: string[];
}

export const UNLOCK_TIERS: UnlockTier[] = [
  {
    wins: 0,
    label: "Starter",
    pools: ["modern-day"],
  },
  {
    wins: 1,
    label: "Rookie",
    pools: ["all-stars", "hall-of-fame"],
  },
  {
    wins: 3,
    label: "Veteran",
    pools: [
      "2020s-stars", "2010s-stars", "2000s-stars", "1990s-stars",
      "1980s-stars", "1970s-stars", "1960s-stars", "pre-merger",
    ],
  },
  {
    wins: 5,
    label: "All-Star",
    pools: [
      "lakers-legends", "celtics-legends", "bulls-legends", "warriors-legends",
      "knicks-legends", "heat-legends", "sixers-legends", "rockets-legends",
      "suns-legends", "mavs-legends", "spurs-legends", "bucks-legends",
    ],
  },
  {
    wins: 10,
    label: "Superstar",
    pools: [
      "champions", "nba-75", "international", "retired-jerseys",
      "no-rings", "dynasty", "big-men", "guards-only", "wings",
      "one-team", "journeymen",
      "jersey-0-1", "jersey-23", "jersey-3", "jersey-33", "jersey-24",
    ],
  },
  {
    wins: 15,
    label: "Legend",
    pools: ["all-decades", "legends"],
  },
];

/** All pool IDs that are part of the unlock system. */
const ALL_UNLOCK_POOL_IDS = new Set(UNLOCK_TIERS.flatMap((t) => t.pools));

/** Get pool display info (name, emoji, description) from categories or themes. */
export function poolDisplayInfo(poolId: string): { name: string; emoji?: string; description?: string } {
  const cat = CATEGORIES.find((c) => c.id === poolId);
  if (cat) return { name: cat.name, description: cat.description };
  const theme = THEMES.find((t) => t.id === poolId);
  if (theme) return { name: theme.name, emoji: theme.emoji, description: theme.description };
  if (poolId === "legends") return { name: "All Legends", description: "Every legends pool combined — the biggest talent pool" };
  return { name: poolId.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()) };
}

/** Given a win count, return the set of unlocked pool IDs. */
export function getUnlockedPools(wins: number): Set<string> {
  const unlocked = new Set<string>();
  for (const tier of UNLOCK_TIERS) {
    if (wins >= tier.wins) {
      for (const id of tier.pools) unlocked.add(id);
    }
  }
  return unlocked;
}

/** Check if a specific pool is unlocked for a given win count (tier-only, ignores purchase). */
export function isPoolTierUnlocked(poolId: string, wins: number): boolean {
  // Pools not in the unlock system are always available (e.g. daily themes)
  if (!ALL_UNLOCK_POOL_IDS.has(poolId)) return true;
  return getUnlockedPools(wins).has(poolId);
}

/** Check if a pool is fully playable: tier unlocked AND purchased (or free). */
export function isPoolUnlocked(poolId: string, wins: number, purchasedPools: string[] = []): boolean {
  // Pools not in the unlock system are always available
  if (!ALL_UNLOCK_POOL_IDS.has(poolId)) return true;
  // Must be in an unlocked tier
  if (!getUnlockedPools(wins).has(poolId)) return false;
  // Starter pools are free
  const tier = getPoolTier(poolId);
  if (tier && tier.label === "Starter") return true;
  // Must be purchased
  return purchasedPools.includes(poolId);
}

/** Get the coin cost for a pool. */
export function getPoolCost(poolId: string): number {
  const tier = getPoolTier(poolId);
  if (!tier) return 0;
  return POOL_COST[tier.label] ?? 0;
}

/** Get the tier info for a specific pool. */
export function getPoolTier(poolId: string): UnlockTier | null {
  return UNLOCK_TIERS.find((t) => t.pools.includes(poolId)) ?? null;
}

/** Get the next tier to unlock given current wins. Returns null if all unlocked. */
export function getNextTier(wins: number): UnlockTier | null {
  return UNLOCK_TIERS.find((t) => t.wins > wins) ?? null;
}

/** Get unlock progress: how many wins until the next tier. */
export function getUnlockProgress(wins: number): { currentTier: UnlockTier; nextTier: UnlockTier | null; winsToNext: number } {
  let currentTier = UNLOCK_TIERS[0];
  for (const tier of UNLOCK_TIERS) {
    if (wins >= tier.wins) currentTier = tier;
  }
  const nextTier = getNextTier(wins);
  return {
    currentTier,
    nextTier,
    winsToNext: nextTier ? nextTier.wins - wins : 0,
  };
}

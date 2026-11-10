/**
 * Pool unlock progression system.
 *
 * Each pool has its own thematic unlock condition:
 * - Team pools: win with 3 players from that team
 * - Category pools: win with 3 players from that category
 * - Era pools: win a certain number of games
 * - Ultimate pools: high win counts (100, 250)
 *
 * Once unlocked, pools still require coin purchase to play.
 */

import { CATEGORIES } from "./categories";
import { THEMES } from "./dailyThemes";
import playersData from "@/data/players.json";
import type { Player } from "./types";

const ALL_PLAYERS = new Map((playersData as Player[]).map((p) => [p.id, p]));

// ── Unlock condition types ─────────────────────────────────────────

export interface PoolUnlockCondition {
  poolId: string;
  /** Human-readable description of how to unlock. */
  description: string;
  /** Coin cost to purchase after unlocking. */
  cost: number;
  /** Check if condition is met. Takes wins count + roster player IDs from a winning game. */
  checkWin?: (playerIds: number[]) => boolean;
  /** Some conditions are purely win-count based. */
  winsRequired?: number;
}

/** Team name mapping for team-legends pools. */
const TEAM_POOL_MAP: Record<string, string> = {
  "lakers-legends": "Lakers",
  "celtics-legends": "Celtics",
  "bulls-legends": "Bulls",
  "warriors-legends": "Warriors",
  "knicks-legends": "Knicks",
  "heat-legends": "Heat",
  "sixers-legends": "76ers",
  "rockets-legends": "Rockets",
  "suns-legends": "Suns",
  "mavs-legends": "Mavericks",
  "spurs-legends": "Spurs",
  "bucks-legends": "Bucks",
};

/** Category-based pools: unlock by winning with 3 players from that category. */
const CATEGORY_POOL_MAP: Record<string, string> = {
  "all-stars": "all-stars",
  "hall-of-fame": "hall-of-fame",
  "champions": "champions",
  "nba-75": "nba-75",
  "international": "international",
  "retired-jerseys": "retired-jerseys",
  "no-rings": "no-rings",
  "one-team": "one-team",
  "journeymen": "journeymen",
  "big-men": "big-men",
  "guards-only": "guards-only",
  "wings": "wings",
  "dynasty": "dynasty",
};

/** Jersey pools: unlock by winning with a player wearing that number. */
const JERSEY_POOL_MAP: Record<string, number[]> = {
  "jersey-0-1": [0, 1],
  "jersey-23": [23],
  "jersey-3": [3],
  "jersey-33": [33],
  "jersey-24": [24],
};

/** Helper: count how many roster players belong to a team (in their teams array). */
function countFromTeam(playerIds: number[], teamName: string): number {
  return playerIds.filter((id) => {
    const p = ALL_PLAYERS.get(id);
    return p && p.teams.includes(teamName);
  }).length;
}

/** Helper: count how many roster players are in a category. */
function countInCategory(playerIds: number[], category: string): number {
  return playerIds.filter((id) => {
    const p = ALL_PLAYERS.get(id);
    return p && p.categories.includes(category);
  }).length;
}

/** Helper: check if any roster player wears one of the given numbers. */
function hasJerseyNumber(playerIds: number[], numbers: number[]): boolean {
  return playerIds.some((id) => {
    const p = ALL_PLAYERS.get(id);
    return p && numbers.includes(p.number);
  });
}

// ── All pool conditions ────────────────────────────────────────────

export const POOL_CONDITIONS: PoolUnlockCondition[] = [
  // Starter — always free
  { poolId: "modern-day", description: "Free", cost: 0 },

  // Category pools — win with 3 from that category
  ...Object.entries(CATEGORY_POOL_MAP).map(([poolId, cat]) => ({
    poolId,
    description: `Win with 3 ${poolDisplayInfoInner(poolId).name} players on your roster`,
    cost: catCost(poolId),
    checkWin: (ids: number[]) => countInCategory(ids, cat) >= 3,
  })),

  // Team legends — win with 3 players from that franchise
  ...Object.entries(TEAM_POOL_MAP).map(([poolId, team]) => ({
    poolId,
    description: `Win with 3 ${team} players on your roster`,
    cost: 1000,
    checkWin: (ids: number[]) => countFromTeam(ids, team) >= 3,
  })),

  // Era pools — win count based
  { poolId: "2020s-stars", description: "Win 3 games", cost: 500, winsRequired: 3 },
  { poolId: "2010s-stars", description: "Win 5 games", cost: 500, winsRequired: 5 },
  { poolId: "2000s-stars", description: "Win 5 games", cost: 500, winsRequired: 5 },
  { poolId: "1990s-stars", description: "Win 10 games", cost: 500, winsRequired: 10 },
  { poolId: "1980s-stars", description: "Win 10 games", cost: 500, winsRequired: 10 },
  { poolId: "1970s-stars", description: "Win 15 games", cost: 750, winsRequired: 15 },
  { poolId: "1960s-stars", description: "Win 15 games", cost: 750, winsRequired: 15 },
  { poolId: "pre-merger",  description: "Win 20 games", cost: 750, winsRequired: 20 },

  // Jersey pools — win with a player wearing that number
  ...Object.entries(JERSEY_POOL_MAP).map(([poolId, nums]) => ({
    poolId,
    description: `Win with a #${nums.join(" or #")} player on your roster`,
    cost: 500,
    checkWin: (ids: number[]) => hasJerseyNumber(ids, nums),
  })),

  // Ultimate — high win counts
  { poolId: "all-decades", description: "Win 100 games", cost: 5000, winsRequired: 100 },
  { poolId: "legends",     description: "Win 250 games", cost: 5000, winsRequired: 250 },
];

/** Map for quick lookup. */
const CONDITIONS_MAP = new Map(POOL_CONDITIONS.map((c) => [c.poolId, c]));

/** All pool IDs that are part of the unlock system. */
const ALL_UNLOCK_POOL_IDS = new Set(POOL_CONDITIONS.map((c) => c.poolId));

// ── Cost helper (category pools have varied costs) ─────────────────

function catCost(poolId: string): number {
  switch (poolId) {
    case "all-stars":
    case "hall-of-fame":
      return 200;
    case "champions":
    case "international":
    case "retired-jerseys":
      return 500;
    case "nba-75":
      return 1000;
    case "no-rings":
    case "one-team":
    case "journeymen":
    case "dynasty":
      return 750;
    case "big-men":
    case "guards-only":
    case "wings":
      return 500;
    default:
      return 500;
  }
}

// ── Inner helper (avoid circular with poolDisplayInfo) ──────────────

function poolDisplayInfoInner(poolId: string): { name: string } {
  const cat = CATEGORIES.find((c) => c.id === poolId);
  if (cat) return { name: cat.name };
  return { name: poolId.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()) };
}

// ── Public API ──────────────────────────────────────────────────────

/** Get pool display info (name, emoji, description) from categories or themes. */
export function poolDisplayInfo(poolId: string): { name: string; emoji?: string; description?: string } {
  const cat = CATEGORIES.find((c) => c.id === poolId);
  if (cat) return { name: cat.name, description: cat.description };
  const theme = THEMES.find((t) => t.id === poolId);
  if (theme) return { name: theme.name, emoji: theme.emoji, description: theme.description };
  if (poolId === "legends") return { name: "All Legends", description: "Every legends pool combined — the biggest talent pool" };
  return { name: poolId.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()) };
}

/** Get the unlock condition for a pool. */
export function getPoolCondition(poolId: string): PoolUnlockCondition | null {
  return CONDITIONS_MAP.get(poolId) ?? null;
}

/** Check if a pool's unlock condition is met (tier-only, ignores purchase). */
export function isPoolTierUnlocked(poolId: string, wins: number, unlockedPools: string[] = []): boolean {
  if (!ALL_UNLOCK_POOL_IDS.has(poolId)) return true; // not gated (e.g. daily themes)
  const cond = CONDITIONS_MAP.get(poolId);
  if (!cond) return true;
  if (cond.cost === 0 && !cond.winsRequired && !cond.checkWin) return true; // free
  // Win-count conditions check against wins
  if (cond.winsRequired) return wins >= cond.winsRequired;
  // Roster-based conditions are tracked in unlockedPools (checked after each game)
  return unlockedPools.includes(poolId);
}

/** Check if a pool is fully playable: condition met AND purchased (or free). */
export function isPoolUnlocked(poolId: string, wins: number, purchasedPools: string[] = [], unlockedPools: string[] = []): boolean {
  if (!ALL_UNLOCK_POOL_IDS.has(poolId)) return true;
  if (!isPoolTierUnlocked(poolId, wins, unlockedPools)) return false;
  // Free pools
  const cond = CONDITIONS_MAP.get(poolId);
  if (cond && cond.cost === 0) return true;
  return purchasedPools.includes(poolId);
}

/** Get the coin cost for a pool. */
export function getPoolCost(poolId: string): number {
  return CONDITIONS_MAP.get(poolId)?.cost ?? 0;
}

/**
 * Check a winning game's roster against all pool conditions.
 * Returns pool IDs that are newly unlocked by this game.
 * Called after each game save with the winning roster's player IDs.
 */
export function checkPoolUnlocks(playerIds: number[], alreadyUnlocked: string[]): string[] {
  const newlyUnlocked: string[] = [];
  for (const cond of POOL_CONDITIONS) {
    if (alreadyUnlocked.includes(cond.poolId)) continue;
    if (!cond.checkWin) continue; // win-count pools handled separately
    if (cond.checkWin(playerIds)) {
      newlyUnlocked.push(cond.poolId);
    }
  }
  return newlyUnlocked;
}

// ── Legacy compat (used by profile page PoolUnlockProgress) ────────

export interface UnlockTier {
  wins: number;
  label: string;
  pools: string[];
}

/** Get the tier label for a pool (for profile display). */
export function getPoolTier(poolId: string): UnlockTier | null {
  const cond = CONDITIONS_MAP.get(poolId);
  if (!cond) return null;
  // Determine tier label from cost
  if (cond.cost === 0) return { wins: 0, label: "Starter", pools: [poolId] };
  if (cond.cost <= 200) return { wins: 0, label: "Rookie", pools: [poolId] };
  if (cond.cost <= 500) return { wins: 0, label: "Veteran", pools: [poolId] };
  if (cond.cost <= 1000) return { wins: 0, label: "All-Star", pools: [poolId] };
  if (cond.cost <= 2000) return { wins: 0, label: "Superstar", pools: [poolId] };
  return { wins: 0, label: "Legend", pools: [poolId] };
}

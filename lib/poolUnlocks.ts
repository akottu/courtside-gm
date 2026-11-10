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

// (Category-based checks replaced with accolades/property-based checks below)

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

/** Helper: count players whose accolades match a pattern. */
function countByAccolade(playerIds: number[], pattern: RegExp): number {
  return playerIds.filter((id) => {
    const p = ALL_PLAYERS.get(id);
    return p && p.accolades.some((a) => pattern.test(a));
  }).length;
}

/** Helper: count players matching a predicate on the Player object. */
function countByProp(playerIds: number[], test: (p: import("./types").Player) => boolean): number {
  return playerIds.filter((id) => {
    const p = ALL_PLAYERS.get(id);
    return p && test(p);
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

  // Accolades/property-based pools
  { poolId: "all-stars", description: "Win with 3 All-Stars on your roster", cost: 200,
    checkWin: (ids) => countByAccolade(ids, /All-Star/i) >= 3 },
  { poolId: "hall-of-fame", description: "Win with 3 Hall of Famers on your roster", cost: 200,
    checkWin: (ids) => countInCategory(ids, "hall-of-fame") >= 3 },
  { poolId: "champions", description: "Win with 3 champions on your roster", cost: 500,
    checkWin: (ids) => countByAccolade(ids, /\bChampion\b/) >= 3 },
  { poolId: "nba-75", description: "Win with 3 NBA 75 players on your roster", cost: 1000,
    checkWin: (ids) => countInCategory(ids, "nba-75") >= 3 },
  { poolId: "international", description: "Win with 3 international players", cost: 500,
    checkWin: (ids) => countInCategory(ids, "international") >= 3 },
  { poolId: "retired-jerseys", description: "Win with 3 retired jersey players", cost: 500,
    checkWin: (ids) => countInCategory(ids, "retired-jerseys") >= 3 },
  { poolId: "no-rings", description: "Win with 0 champions on your roster", cost: 750,
    checkWin: (ids) => countByAccolade(ids, /\bChampion\b/) === 0 },
  { poolId: "dynasty", description: "Win with 3 dynasty players", cost: 750,
    checkWin: (ids) => countInCategory(ids, "dynasty") >= 3 },
  { poolId: "big-men", description: "Win with 3 centers or power forwards", cost: 500,
    checkWin: (ids) => countByProp(ids, (p) => p.positions[0] === "C" || p.positions[0] === "PF") >= 3 },
  { poolId: "guards-only", description: "Win with 3 guards", cost: 500,
    checkWin: (ids) => countByProp(ids, (p) => p.positions[0] === "PG" || p.positions[0] === "SG") >= 3 },
  { poolId: "wings", description: "Win with 3 wings", cost: 500,
    checkWin: (ids) => countByProp(ids, (p) => p.positions[0] === "SF") >= 3 },
  { poolId: "one-team", description: "Win with 3 one-team players", cost: 750,
    checkWin: (ids) => countByProp(ids, (p) => p.teams.length === 1) >= 3 },
  { poolId: "journeymen", description: "Win with 3 players who played for 4+ teams", cost: 750,
    checkWin: (ids) => countByProp(ids, (p) => p.teams.length >= 4) >= 3 },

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

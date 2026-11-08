/**
 * Unified pool resolution: standard categories + daily themes.
 * This module can import from both categories.ts and dailyThemes.ts
 * without creating circular dependencies.
 */
import playersData from "@/data/players.json";
import { asInPool, CATEGORIES, drawFromPool } from "./categories";
import { THEMES } from "./dailyThemes";
import type { Player } from "./types";

const ALL_PLAYERS = playersData as Player[];

/** The "Legends" meta-pool: all non-modern, non-all-decades standard pools merged. */
const LEGENDS_POOLS = ["hall-of-fame", "all-stars", "champions", "nba-75", "international", "retired-jerseys"];

/** All valid pool IDs: standard categories + daily theme IDs + "legends" meta-pool. */
export function isValidPoolId(id: string): boolean {
  if (id === "legends") return true;
  if (CATEGORIES.some((c) => c.id === id)) return true;
  if (THEMES.some((t) => t.id === id)) return true;
  return false;
}

/** Human-readable name for any pool ID (standard or themed). */
export function poolName(id: string): string {
  if (id === "legends") return "Legends";
  const cat = CATEGORIES.find((c) => c.id === id);
  if (cat) return cat.name;
  const theme = THEMES.find((t) => t.id === id);
  if (theme) return `${theme.emoji} ${theme.name}`;
  // Fallback: title case
  return id.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

/**
 * Get the full player pool for any pool ID (standard category or daily theme).
 * Returns players with per-pool jersey/rating overrides applied.
 */
export function getPool(poolId: string): Player[] {
  // "Legends" meta-pool: merge all legends pools, deduplicate by player ID
  if (poolId === "legends") {
    const seen = new Set<number>();
    const merged: Player[] = [];
    for (const lpId of LEGENDS_POOLS) {
      for (const p of ALL_PLAYERS) {
        if (p.categories.includes(lpId) && !seen.has(p.id)) {
          seen.add(p.id);
          merged.push(asInPool(p, poolId));
        }
      }
    }
    return merged;
  }

  // Standard categories use the `categories` field on player data
  const cat = CATEGORIES.find((c) => c.id === poolId);
  if (cat) {
    if (poolId === "all-decades") return ALL_PLAYERS;
    return ALL_PLAYERS.filter((p) => p.categories.includes(poolId)).map((p) => asInPool(p, poolId));
  }

  // Daily themes use a filter function
  const theme = THEMES.find((t) => t.id === poolId);
  if (theme) {
    return (ALL_PLAYERS as (Player & { rings?: number; country?: string; height?: number; draftYear?: number })[])
      .filter(theme.filter)
      .map((p) => asInPool(p as Player, poolId));
  }

  return [];
}

/** Draw a 10-player draft pool from any pool ID (standard or themed). */
export function drawPool(poolId: string): Player[] {
  return drawFromPool(getPool(poolId));
}

/**
 * All pool IDs available for "Any pool" randomization.
 * Standard categories + today's daily theme.
 */
export function allPoolIds(): string[] {
  return [
    ...CATEGORIES.map((c) => c.id),
    ...THEMES.filter((t) =>
      (ALL_PLAYERS as (Player & { rings?: number; country?: string; height?: number; draftYear?: number })[])
        .filter(t.filter).length >= 10
    ).map((t) => t.id),
  ];
}

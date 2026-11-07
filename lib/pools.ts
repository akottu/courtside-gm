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

/** All valid pool IDs: the 5 standard categories + all daily theme IDs. */
export function isValidPoolId(id: string): boolean {
  if (CATEGORIES.some((c) => c.id === id)) return true;
  if (THEMES.some((t) => t.id === id)) return true;
  return false;
}

/** Human-readable name for any pool ID (standard or themed). */
export function poolName(id: string): string {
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

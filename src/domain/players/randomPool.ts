/**
 * Pick a random pool from all viable pools (10+ players).
 * Used by Quick Play, Blacktop, Gauntlet, and other modes that
 * don't let the user choose a specific pool.
 */
import { allPoolIds, getPool } from "./pools";
import { DEFAULT_POOL } from "@/domain/types";

let _viablePools: string[] | null = null;

/** All pool IDs that have at least `minPlayers` players. Cached after first call. */
export function viablePools(minPlayers = 10): string[] {
  if (_viablePools && minPlayers === 10) return _viablePools;
  const pools = allPoolIds().filter((id) => {
    try {
      return getPool(id).length >= minPlayers;
    } catch {
      return false;
    }
  });
  if (minPlayers === 10) _viablePools = pools;
  return pools;
}

/**
 * Pick a random pool ID, from those `canPlay` allows (default: all). Uses Math.random
 * (not seeded RNG) for true randomness.
 */
export function pickRandomPool(minPlayers = 10, canPlay: (poolId: string) => boolean = () => true): string {
  const pools = viablePools(minPlayers).filter(canPlay);
  if (pools.length === 0) return DEFAULT_POOL;
  return pools[Math.floor(Math.random() * pools.length)];
}

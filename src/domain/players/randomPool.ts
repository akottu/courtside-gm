/**
 * Pick a random pool from all viable pools (10+ players).
 * Used by Quick Play, Blacktop, Gauntlet, and other modes that
 * don't let the user choose a specific pool.
 */
import { allPoolIds, poolSize } from "./pools";
import { DEFAULT_POOL } from "@/domain/types";

/** The fewest players a random pool has unless a mode asks for more. */
export const MIN_RANDOM_POOL = 10;

let _viablePools: string[] | null = null;

/** All pool IDs that have at least `minPlayers` players. Cached after first call. */
export function viablePools(minPlayers = MIN_RANDOM_POOL): string[] {
  if (_viablePools && minPlayers === MIN_RANDOM_POOL) return _viablePools;
  const pools = allPoolIds().filter((id) => {
    try {
      return poolSize(id) >= minPlayers;
    } catch {
      return false;
    }
  });
  if (minPlayers === MIN_RANDOM_POOL) _viablePools = pools;
  return pools;
}

/**
 * Pick a random pool ID, from those `canPlay` allows (default: all). Uses Math.random
 * (not seeded RNG) for true randomness.
 */
export function pickRandomPool(
  minPlayers = MIN_RANDOM_POOL,
  canPlay: (poolId: string) => boolean = () => true,
): string {
  const pools = viablePools(minPlayers).filter(canPlay);
  if (pools.length === 0) return DEFAULT_POOL;
  return pools[Math.floor(Math.random() * pools.length)];
}

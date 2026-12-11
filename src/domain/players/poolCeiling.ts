import { POOL_CEILINGS } from "./poolIndex.generated";

/** How many starters a ceiling averages: Blacktop's three, everyone else's five. */
export type CeilingSize = 3 | 5;

/**
 * A pool's ceiling: the average rating of the best `size` different players
 * in it (each at his best version), to one decimal; 0 for an empty pool. What
 * a perfect draft from the pool would start, before positions and chemistry.
 */
export function poolCeiling(entries: readonly { playerId: number; rating: number }[], size: CeilingSize): number {
  const best = new Map<number, number>();
  for (const e of entries) best.set(e.playerId, Math.max(best.get(e.playerId) ?? 0, e.rating));
  const top = Array.from(best.values())
    .sort((a, b) => b - a)
    .slice(0, size);
  return top.length ? Math.round((top.reduce((s, r) => s + r, 0) / top.length) * 10) / 10 : 0;
}

/**
 * A pool's ceiling as the build worked it out (scripts/data/build-pool-data.ts),
 * or null for a pool that no longer exists.
 */
export function ceilingOf(poolId: string | null | undefined, size: CeilingSize): number | null {
  const c = poolId ? POOL_CEILINGS[poolId] : undefined;
  return c ? c[size === 3 ? 0 : 1] : null;
}

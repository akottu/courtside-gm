/**
 * Every pool's entries, read from the compact generated data
 * (src/domain/players/poolData.generated.ts) and expanded one pool at a time, when first used.
 */
import { decodeEntry, decodePool, type CompactPools } from "./poolCodec";
import { POOL_DATA_JSON } from "./poolData.generated";
import type { PoolEntry } from "@/domain/types";

let data: CompactPools | null = null;
const cache = new Map<string, PoolEntry[]>();

function load(): CompactPools {
  if (!data) data = JSON.parse(POOL_DATA_JSON) as CompactPools;
  return data;
}

/** Every pool id, in the game's usual order. */
export function poolIds(): string[] {
  return load().order;
}

export function hasPool(id: string): boolean {
  return id in load().pools;
}

/** A pool's entries, exactly as in src/content/pools/<id>.json ([] for an unknown id). */
export function poolEntries(id: string): PoolEntry[] {
  let entries = cache.get(id);
  if (!entries) {
    entries = hasPool(id) ? decodePool(load(), id) : [];
    cache.set(id, entries);
  }
  return entries;
}

/**
 * Each player's highest-rated entry across every pool (first one wins a tie),
 * found without expanding every pool.
 */
export function bestEntries(): PoolEntry[] {
  const d = load();
  const best = new Map<number, { pool: string; i: number; rating: number }>();
  for (const id of d.order) {
    d.pools[id].forEach(([playerId, , rating], i) => {
      const had = best.get(playerId);
      if (!had || rating > had.rating) best.set(playerId, { pool: id, i, rating });
    });
  }
  return Array.from(best.values()).map(({ pool, i }) => decodeEntry(d, pool, d.pools[pool][i]));
}

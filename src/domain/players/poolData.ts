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
  // Own keys only: "toString" or "constructor" are on every object, and a list isn't an id.
  return typeof id === "string" && Object.hasOwn(load().pools, id);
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
    d.pools[id].forEach(([key, , rating], i) => {
      const playerId = typeof key === "number" ? key : Number(key.split("@")[0]);
      const had = best.get(playerId);
      if (!had || rating > had.rating) best.set(playerId, { pool: id, i, rating });
    });
  }
  return Array.from(best.values()).map(({ pool, i }) => decodeEntry(d, pool, d.pools[pool][i]));
}

/**
 * Every distinct player version across every pool, once each at its highest-rated
 * entry: each season version ("2009 Kobe Bryant") is its own, and a player with
 * no season version anywhere is there once as himself.
 */
export function versionEntries(): PoolEntry[] {
  const d = load();
  const best = new Map<string, { pool: string; i: number; rating: number }>();
  const versioned = new Set<number>();
  for (const id of d.order) {
    d.pools[id].forEach(([key, , rating], i) => {
      const k = String(key);
      if (typeof key === "string") versioned.add(Number(k.split("@")[0]));
      const had = best.get(k);
      if (!had || rating > had.rating) best.set(k, { pool: id, i, rating });
    });
  }
  return Array.from(best.entries())
    .filter(([k]) => k.includes("@") || !versioned.has(Number(k)))
    .map(([, { pool, i }]) => decodeEntry(d, pool, d.pools[pool][i]));
}

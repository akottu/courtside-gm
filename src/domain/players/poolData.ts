/**
 * Every pool's entries, from the compact pool data (src/domain/players/poolCodec),
 * expanded one pool at a time, when first used.
 *
 * The data (about 1.3 MB) isn't in any page's JavaScript. The server, tests and
 * scripts read the generated module (poolData.generated.ts); browsers fetch
 * public/data/pools-<hash>.json on the pages that need players and hand it
 * over with setPoolData (src/data/poolData.ts, <PoolDataGate>). The pool ids
 * and sizes (poolIndex.generated.ts) need no data.
 */
import { decodeEntry, decodePool, type CompactPools } from "./poolCodec";
import { POOL_ORDER } from "./poolIndex.generated";
import type { PoolEntry } from "@/domain/types";

let data: CompactPools | null = null;
let fallback: (() => string) | null = null;
const cache = new Map<string, PoolEntry[]>();

/** Hands over the pool data (a browser, once it has fetched the file). */
export function setPoolData(json: string): void {
  if (!data) data = JSON.parse(json) as CompactPools;
}

/** Whether the pool data is here: always on the server; in a browser, once fetched. */
export function poolDataLoaded(): boolean {
  return data !== null || typeof window === "undefined";
}

/**
 * How a browser gets the data if a page asks for players before the file has
 * arrived (a synchronous fetch: correct, but it holds the page, so pages that
 * need players wait for the file first).
 */
export function setPoolDataFallback(get: () => string): void {
  fallback = get;
}

function load(): CompactPools {
  if (data) return data;
  if (typeof window === "undefined") {
    // The server, tests and scripts. Never in a browser's bundle: Next drops this branch there.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { POOL_DATA_JSON } = require("./poolData.generated") as typeof import("./poolData.generated");
    data = JSON.parse(POOL_DATA_JSON) as CompactPools;
    return data;
  }
  if (!fallback) throw new Error("The pool data hasn't loaded.");
  setPoolData(fallback());
  return data!;
}

/** Every pool id, in the game's usual order. */
export function poolIds(): string[] {
  return [...POOL_ORDER];
}

export function hasPool(id: string): boolean {
  return typeof id === "string" && POOL_ORDER.includes(id);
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

/**
 * A player's honours as the pools have them (his career, and that season's for a season version), or null if no
 * pool has him. For players carried without them (a Franchise roster keeps only what its math reads).
 */
export function playerHonours(id: number, season?: number): { accolades: string[]; seasonAccolades?: string[] } | null {
  const players = load().players;
  const p = (season !== undefined ? players[`${id}@${season}`] : undefined) ?? players[String(id)];
  return p ? { accolades: p.accolades, seasonAccolades: p.seasonAccolades } : null;
}

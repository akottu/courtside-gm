/**
 * The compact form of the pool files (src/content/pools/*.json), shared by the
 * generator (scripts/data/build-pool-data.ts) and the reader (src/domain/players/poolData.ts).
 *
 * The 119 pool files hold ~6,900 entries but only ~575 players, so each
 * player's details are stored once (as first seen) and every pool entry is
 * [playerId, team, rating] plus only the fields that differ in that pool.
 * That takes the data shipped to every browser from ~2 MB to a fraction.
 */
import type { PoolEntry } from "@/domain/types";

/** A player's details as first seen: everything but the pool-specific team and rating. */
export type CompactPlayer = Omit<PoolEntry, "entryId" | "playerId" | "team" | "rating">;
/** One pool entry: player, team, rating, and anything that differs from the player's details. */
export type CompactEntry = [number, string, number] | [number, string, number, EntryDiff];
/** What differs in one pool: changed fields, the entry id when it isn't the usual one, and fields it lacks. */
export type EntryDiff = Partial<PoolEntry> & { absent?: string[] };
export interface CompactPools {
  /** Pool ids, in the order the game has always listed them (daily themes depend on it). */
  order: string[];
  players: Record<string, CompactPlayer>;
  pools: Record<string, CompactEntry[]>;
}

const slug = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

/** The entry id most entries have; others store their own. */
export const defaultEntryId = (name: string, team: string, pool: string) => `${slug(name)}-${slug(team)}-${pool}`;

const DETAIL_KEYS = [
  "name",
  "number",
  "positions",
  "era",
  "teams",
  "accolades",
  "country",
  "rings",
  "draftYear",
] as const;

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

export function encodePools(order: string[], files: Record<string, PoolEntry[]>): CompactPools {
  const players: Record<string, CompactPlayer> = {};
  const pools: Record<string, CompactEntry[]> = {};
  for (const id of order) {
    pools[id] = files[id].map((e) => {
      const key = String(e.playerId);
      if (!players[key]) {
        const base = {} as Record<string, unknown>;
        for (const k of DETAIL_KEYS) if (k in e) base[k] = e[k as keyof PoolEntry];
        players[key] = base as CompactPlayer;
      }
      const base = players[key] as Record<string, unknown>;
      const diff: Record<string, unknown> = {};
      const absent: string[] = [];
      for (const k of DETAIL_KEYS) {
        if (!(k in e)) {
          if (k in base) absent.push(k);
        } else if (!(k in base) || !same(e[k as keyof PoolEntry], base[k])) diff[k] = e[k as keyof PoolEntry];
      }
      if (absent.length) diff.absent = absent;
      if (e.entryId !== defaultEntryId(e.name, e.team, id)) diff.entryId = e.entryId;
      return Object.keys(diff).length ? [e.playerId, e.team, e.rating, diff] : [e.playerId, e.team, e.rating];
    });
  }
  return { order, players, pools };
}

/** One pool's entries, exactly as in its file. */
export function decodePool(data: CompactPools, id: string): PoolEntry[] {
  return (data.pools[id] ?? []).map((e) => decodeEntry(data, id, e));
}

/** One entry of pool `id`, as in its file. */
export function decodeEntry(data: CompactPools, id: string, [playerId, team, rating, diff]: CompactEntry): PoolEntry {
  {
    const base = data.players[String(playerId)] as Record<string, unknown>;
    const d = (diff ?? {}) as Record<string, unknown>;
    const absent = new Set((d.absent as string[] | undefined) ?? []);
    const entry: Record<string, unknown> = { entryId: "", playerId };
    for (const k of DETAIL_KEYS) {
      if (absent.has(k)) continue;
      if (k in d) entry[k] = d[k];
      else if (k in base) entry[k] = base[k];
    }
    entry.team = team;
    entry.rating = rating;
    entry.entryId = (d.entryId as string | undefined) ?? defaultEntryId(entry.name as string, team, id);
    return entry as unknown as PoolEntry;
  }
}

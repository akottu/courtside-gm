/**
 * The compact form of the pool files (src/content/pools/*.json), shared by the
 * generator (scripts/data/build-pool-data.ts) and the reader (src/domain/players/poolData.ts).
 *
 * The pool files hold ~6,900 entries but far fewer players, so each player's
 * details are stored once (as first seen) and every pool entry is
 * [playerId, team, rating] plus only the fields that differ in that pool.
 * A season version ("2009 Kobe Bryant") is stored once per player and season:
 * its entries start with "playerId@season" instead of the bare id.
 * That takes the data shipped to every browser from ~2 MB to a fraction.
 */
import type { PoolEntry } from "@/domain/types";

/** A player's (or a season version's) details as first seen: everything but the pool-specific team and rating. */
export type CompactPlayer = Omit<PoolEntry, "entryId" | "playerId" | "team" | "rating" | "season">;
/** The player: his id, or "id@season" for a season version. */
export type CompactKey = number | string;
/** One pool entry: player, team, rating, and anything that differs from the player's details. */
export type CompactEntry = [CompactKey, string, number] | [CompactKey, string, number, EntryDiff];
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
export const defaultEntryId = (name: string, team: string, pool: string, season?: number) =>
  `${slug(name)}-${slug(team)}${season ? `-${season}` : ""}-${pool}`;

const keyOf = (e: Pick<PoolEntry, "playerId" | "season">): CompactKey =>
  e.season ? `${e.playerId}@${e.season}` : e.playerId;
const parseKey = (key: CompactKey): { playerId: number; season?: number } => {
  if (typeof key === "number") return { playerId: key };
  const [id, season] = key.split("@").map(Number);
  return { playerId: id, season };
};

const DETAIL_KEYS = [
  "name",
  "number",
  "doubleZero",
  "positions",
  "era",
  "teams",
  "accolades",
  "seasonAccolades",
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
      const ck = keyOf(e);
      const key = String(ck);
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
      if (e.entryId !== defaultEntryId(e.name, e.team, id, e.season)) diff.entryId = e.entryId;
      return Object.keys(diff).length ? [ck, e.team, e.rating, diff] : [ck, e.team, e.rating];
    });
  }
  return { order, players, pools };
}

/** One pool's entries, exactly as in its file. */
export function decodePool(data: CompactPools, id: string): PoolEntry[] {
  return (data.pools[id] ?? []).map((e) => decodeEntry(data, id, e));
}

/** One entry of pool `id`, as in its file. */
export function decodeEntry(data: CompactPools, id: string, [key, team, rating, diff]: CompactEntry): PoolEntry {
  {
    const { playerId, season } = parseKey(key);
    const base = data.players[String(key)] as Record<string, unknown>;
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
    if (season) entry.season = season;
    entry.entryId = (d.entryId as string | undefined) ?? defaultEntryId(entry.name as string, team, id, season);
    return entry as unknown as PoolEntry;
  }
}

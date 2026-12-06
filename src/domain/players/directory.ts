/**
 * Every player with a real season in any pool, once, by name: with his years
 * and how many pools he's in (how well known he is). Beat the Number and
 * Rescue Job read how well known a player is from it.
 */
import { allPoolIds, getPoolEntries } from "@/domain/players/pools";

/** A player to name in the search: his years so two players with one name can be told apart. */
export interface NamedPlayer {
  id: number;
  name: string;
  /** "1996–2016", or one year. */
  years: string;
  /** How many pools he's in: how well known, for ordering search results. */
  pools: number;
}

let directory: NamedPlayer[] | null = null;
/** Everyone with a real season in any pool, by name. */
export function playerDirectory(): NamedPlayer[] {
  if (directory) return directory;
  const seen = new Map<number, { name: string; first: number; last: number; pools: Set<string> }>();
  for (const pool of allPoolIds())
    for (const e of getPoolEntries(pool)) {
      if (!e.season) continue;
      const p = seen.get(e.playerId);
      if (!p) seen.set(e.playerId, { name: e.name, first: e.season, last: e.season, pools: new Set([pool]) });
      else {
        p.first = Math.min(p.first, e.season);
        p.last = Math.max(p.last, e.season);
        p.pools.add(pool);
      }
    }
  directory = Array.from(seen.entries())
    .map(([id, p]) => ({
      id,
      name: p.name,
      years: p.first === p.last ? `${p.first}` : `${p.first}–${p.last}`,
      pools: p.pools.size,
    }))
    .sort((a, b) => a.name.localeCompare(b.name) || a.id - b.id);
  return directory;
}

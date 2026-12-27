import type { Player, PoolEntry } from "@/domain/types";

/**
 * The locker's jerseys, read from the pools: every team and number a player
 * wore in a version rated JERSEY_MIN_RATING or more is its own jersey
 * (Durant's Thunder #35, Warriors #35 and Nets #7; Kobe's #8 and #24).
 * Built into src/domain/players/jerseyIndex.generated.ts by
 * scripts/data/build-pool-data.ts.
 */

/** The rating a version needs for its jersey to be in the locker. */
export const JERSEY_MIN_RATING = 90;

/**
 * Jerseys in the locker below JERSEY_MIN_RATING, picked by hand: famous ones
 * whose best version is rated 89, added so the 90+ jerseys (221 in Dec 2026)
 * fill whole rows at 4 and 8 across. Earned the same way (win a series with him).
 */
/** The movie teams' players (the Monstars, the Goon Squad) have ids from FICTIONAL_ID up: no Legends jerseys. */
export const FICTIONAL_ID = 90000;
const isFictional = (playerId: number) => playerId >= FICTIONAL_ID;
/** The movie teams' players who had Legends jerseys before they were retired (Pound, Chronos): they keep their
 *  Legends achievements. */
export const MOVIE_LEGENDS: readonly number[] = [90001, 90020];

export const JERSEY_EXTRAS: readonly { playerId: number; team: string; number: number }[] = [
  { playerId: 34, team: "Mavericks", number: 13 }, // Steve Nash, 2002
  { playerId: 35, team: "Celtics", number: 20 }, // Ray Allen, 2011
  { playerId: 93, team: "Jazz", number: 7 }, // Pete Maravich, New Orleans 1977
  { playerId: 183, team: "Pistons", number: 10 }, // Dennis Rodman, 1989
  { playerId: 61, team: "Raptors", number: 4 }, // Chris Bosh, 2008
];
const isExtra = (playerId: number, team: string, number: number) =>
  JERSEY_EXTRAS.some((x) => x.playerId === playerId && isTeam(x.team, team) && x.number === number);

export interface JerseyVariant {
  /**
   * The cosmetic key: the player id for his main jersey (the team and number
   * in players.json, so jerseys bought before this keep their id), else
   * "<id>-<team>-<number>" ("16-warriors-35").
   */
  key: string;
  playerId: number;
  /** The team, as the pools name it ("Thunder"). */
  team: string;
  number: number;
  doubleZero?: boolean;
  /** His best season in this jersey: its group in the locker (Platinum, Diamond, Galaxy) and its price. */
  rating: number;
  /** That season (its end year): the jersey is drawn in the team's look of the time (jerseyEras). */
  season?: number;
}

const firstTeam = (team: string) => team.split("/")[0].trim();
/** Whether a players.json team ("SuperSonics/Thunder") is this pool team ("Thunder"). */
export const isTeam = (listed: string, team: string) =>
  listed
    .split("/")
    .map((t) => t.trim())
    .includes(firstTeam(team));
const slug = (team: string) =>
  firstTeam(team)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "");

/**
 * Every jersey from these pool entries: one per player, team and number with a
 * version at JERSEY_MIN_RATING or more, plus JERSEY_EXTRAS. The movie teams' players (the Monstars, the Goon Squad)
 * aren't Legends. Best players first
 * (their best version), each player's main jersey first, then his others in
 * the order of his teams.
 */
export function jerseyCatalog(entries: readonly PoolEntry[], players: readonly Player[]): JerseyVariant[] {
  const byId = new Map(players.map((p) => [p.id, p]));
  const best = new Map<number, number>();
  const found = new Map<string, JerseyVariant>();
  for (const e of entries) {
    const p = byId.get(e.playerId);
    const team = firstTeam(e.team);
    if (!p || isFictional(p.id) || (e.rating < JERSEY_MIN_RATING && !isExtra(p.id, team, e.number))) continue;
    best.set(p.id, Math.max(best.get(p.id) ?? 0, e.rating));
    const number = e.doubleZero ? "00" : String(e.number);
    const main = isTeam(p.teams[0] ?? "", team) && p.number === e.number && !!p.doubleZero === !!e.doubleZero;
    const key = main ? String(p.id) : `${p.id}-${slug(team)}-${number}`;
    const had = found.get(key);
    if (!had)
      found.set(key, {
        key,
        playerId: p.id,
        team,
        number: e.number,
        ...(e.doubleZero ? { doubleZero: true } : {}),
        rating: e.rating,
        ...(e.season ? { season: e.season } : {}),
      });
    else if (e.rating > had.rating || (e.rating === had.rating && (e.season ?? 0) > (had.season ?? 0))) {
      // His best season in it; of equal ones, the latest (so the order the pools come in doesn't matter).
      had.rating = e.rating;
      if (e.season) had.season = e.season;
    }
  }
  const teamOrder = (v: JerseyVariant) => {
    const i = byId.get(v.playerId)!.teams.findIndex((t) => isTeam(t, v.team));
    return i < 0 ? 99 : i;
  };
  return Array.from(found.values()).sort(
    (a, b) =>
      best.get(b.playerId)! - best.get(a.playerId)! ||
      byId.get(a.playerId)!.name.localeCompare(byId.get(b.playerId)!.name) ||
      a.playerId - b.playerId ||
      Number(a.key !== String(a.playerId)) - Number(b.key !== String(b.playerId)) ||
      teamOrder(a) - teamOrder(b) ||
      a.number - b.number,
  );
}

/**
 * The players with a 90+ version who are only in the pools, not in
 * players.json (Joakim Noah, Brandon Roy, Chronos…): each as his best version,
 * so the locker can show his jerseys and the Legends achievement can name him
 * (a movie team's player has the achievement but no jerseys).
 * Built into jerseyIndex.generated.ts beside the jerseys.
 */
export function jerseyPlayers(entries: readonly PoolEntry[], players: readonly Player[]): Player[] {
  const known = new Set(players.map((p) => p.id));
  const best = new Map<number, PoolEntry>();
  for (const e of entries) {
    if (known.has(e.playerId) || e.rating < JERSEY_MIN_RATING) continue;
    const b = best.get(e.playerId);
    // His best version; among equals the first by entry id, so the pools' order doesn't matter.
    if (!b || e.rating > b.rating || (e.rating === b.rating && e.entryId < b.entryId)) best.set(e.playerId, e);
  }
  return Array.from(best.values())
    .sort((a, b) => a.playerId - b.playerId)
    .map((e) => ({
      id: e.playerId,
      name: e.name,
      number: e.number,
      ...(e.doubleZero ? { doubleZero: true } : {}),
      positions: e.positions,
      era: e.era,
      teams: [e.team, ...e.teams.filter((t) => !isTeam(t, e.team))],
      rating: e.rating,
      accolades: e.accolades,
      categories: [],
      country: e.country,
    }));
}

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
 * version at JERSEY_MIN_RATING or more. Best players first (their best
 * version), each player's main jersey first, then his others in the order of
 * his teams.
 */
export function jerseyCatalog(entries: readonly PoolEntry[], players: readonly Player[]): JerseyVariant[] {
  const byId = new Map(players.map((p) => [p.id, p]));
  const best = new Map<number, number>();
  const found = new Map<string, JerseyVariant>();
  for (const e of entries) {
    const p = byId.get(e.playerId);
    if (!p || e.rating < JERSEY_MIN_RATING) continue;
    best.set(p.id, Math.max(best.get(p.id) ?? 0, e.rating));
    const team = firstTeam(e.team);
    const number = e.doubleZero ? "00" : String(e.number);
    const main = isTeam(p.teams[0] ?? "", team) && p.number === e.number && !!p.doubleZero === !!e.doubleZero;
    const key = main ? String(p.id) : `${p.id}-${slug(team)}-${number}`;
    if (!found.has(key))
      found.set(key, { key, playerId: p.id, team, number: e.number, ...(e.doubleZero ? { doubleZero: true } : {}) });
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

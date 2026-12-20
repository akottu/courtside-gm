/**
 * Who actually played together, from the season versions in every pool.
 *
 * Nearly every pool entry is one player's season with that season's team
 * ("2015 Klay Thompson, Warriors"). Put together across all the pools, a
 * player's seasons make his stints: runs of seasons on one team, from the
 * first season we have him there to the last, ended by any season on another
 * team (LeBron's two Cavaliers stints stay two). Two players were teammates
 * when they have stints on the same team whose years overlap: a 2014 Klay and
 * a 2015 Steph count, because both stints run through those years.
 *
 * A stint only spans the seasons the pools have, so it can start late or end
 * early; it also runs through years a player sat out with no other team
 * between (a retirement and comeback with the same team).
 */
import { poolEntries, poolIds } from "./poolData";

export interface Stint {
  team: string;
  /** First and last season (end years: 2015 is 2014-15) we have him on this team. */
  from: number;
  to: number;
}

/** Stints from season sightings: (player, season, team) in any order. */
export function stintsFrom(
  seasons: readonly { playerId: number; season: number; team: string }[],
): Map<number, Stint[]> {
  const byPlayer = new Map<number, { season: number; team: string }[]>();
  for (const s of seasons) {
    const list = byPlayer.get(s.playerId) ?? [];
    list.push({ season: s.season, team: s.team });
    byPlayer.set(s.playerId, list);
  }
  const out = new Map<number, Stint[]>();
  byPlayer.forEach((list, playerId) => {
    list.sort((a, b) => a.season - b.season || a.team.localeCompare(b.team));
    const stints: Stint[] = [];
    for (const { season, team } of list) {
      const last = stints[stints.length - 1];
      if (last && last.team === team) last.to = season;
      else stints.push({ team, from: season, to: season });
    }
    out.set(playerId, stints);
  });
  return out;
}

let all: Map<number, Stint[]> | null = null;

/** Every player's stints, from every pool's season versions (worked out once). */
function allStints(): Map<number, Stint[]> {
  if (!all) {
    const seasons: { playerId: number; season: number; team: string }[] = [];
    for (const id of poolIds())
      for (const e of poolEntries(id))
        if (e.season !== undefined && e.team) seasons.push({ playerId: e.playerId, season: e.season, team: e.team });
    all = stintsFrom(seasons);
  }
  return all;
}

/** A player's stints, in order (none for a player with no season versions). */
export function stintsOf(playerId: number, stints: Map<number, Stint[]> = allStints()): Stint[] {
  return stints.get(playerId) ?? [];
}

/** Whether we have a player's seasons at all (a player with none can't be checked this way). */
export const hasSeasons = (playerId: number, stints: Map<number, Stint[]> = allStints()) =>
  stintsOf(playerId, stints).length > 0;

/**
 * The team two players were teammates on, and the years they overlapped, or
 * null if their stints never overlap (or either has no seasons).
 */
export function teammatesOn(
  a: number,
  b: number,
  stints: Map<number, Stint[]> = allStints(),
): { team: string; from: number; to: number } | null {
  if (a === b) return null;
  for (const x of stintsOf(a, stints))
    for (const y of stintsOf(b, stints)) {
      if (x.team !== y.team) continue;
      const from = Math.max(x.from, y.from);
      const to = Math.min(x.to, y.to);
      if (from <= to) return { team: x.team, from, to };
    }
  return null;
}

import { duelDraft } from "@/domain/cpu/cpuArena";
import type { CpuTier } from "@/domain/cpu/cpu";
import { drawFromPool } from "@/domain/players/categories";
import { getPool } from "@/domain/players/pools";
import type { Player, Roster } from "@/domain/types";

/**
 * Survivor: draft one team, then keep it alive. The first series is against
 * the CPU you drafted against; after that, every round brings a fresh CPU
 * team, a little tougher every few rounds. Win a series and your best player
 * retires: you pick his replacement from the players nobody drafted, and he
 * takes the same slot. One series lost ends the run; the score is the streak.
 */

/** The smallest pool a run is drafted from: the draft's players plus a full bench of free agents. */
export const SURVIVOR_MIN_POOL = 20;

/**
 * The free agents a run's retirees are replaced from: a second draw from the
 * same pool, of players who weren't in the draft. Drawn once, when the run
 * starts, so the leftovers get thinner with every retirement.
 */
export function survivorFreeAgents(poolId: string, draftPool: Player[]): Player[] {
  const inDraft = new Set(draftPool.map((p) => p.id));
  return drawFromPool(getPool(poolId).filter((p) => !inDraft.has(p.id)));
}

/** Rounds played against each CPU level before the next one, Starter first; Legend runs forever. */
export const SURVIVOR_ROUNDS_PER_LEVEL = 3;
export const SURVIVOR_LEVELS: CpuTier[] = ["starter", "all-star", "superstar", "hall-of-fame", "legend"];

/** The CPU level faced in round `round` (1 = the drafted-against CPU). */
export function survivorLevel(round: number): CpuTier {
  const i = Math.floor((Math.max(Math.floor(round) || 1, 1) - 1) / SURVIVOR_ROUNDS_PER_LEVEL);
  return SURVIVOR_LEVELS[Math.min(i, SURVIVOR_LEVELS.length - 1)];
}

/** The slot whose player retires after a win: the highest-rated player, the earliest slot on a tie; -1 if empty. */
export function retiringSlot(roster: Roster): number {
  let best = -1;
  roster.forEach((entry, i) => {
    if (entry && (best < 0 || entry.player.rating > roster[best]!.player.rating)) best = i;
  });
  return best;
}

/** The players a retiree can be replaced with: the free agents not signed yet, best first. */
export function replacementChoices(pool: Player[], takenIds: Iterable<number>): Player[] {
  const taken = new Set(takenIds);
  return pool.filter((p) => !taken.has(p.id)).sort((a, b) => b.rating - a.rating || a.id - b.id);
}

/** `roster` with `player` signed into `slot`, free (he was a leftover). */
export function signReplacement(roster: Roster, slot: number, player: Player): Roster {
  if (slot < 0 || slot >= roster.length) return roster;
  return roster.map((entry, i) => (i === slot ? { player, paid: 0, userBid: 0, cpuBid: 0 } : entry));
}

/**
 * Round `round`'s opponent after the first: a CPU at that round's level
 * drafts a whole team from a fresh pool (against a Rookie, so it can't take
 * every star). Seeded, so the same run always meets the same teams.
 */
export function survivorOpponent(round: number, poolId: string, seed: string): Roster {
  return duelDraft("standard", survivorLevel(round), "rookie", `${seed}:r${round}`, poolId).userRoster;
}

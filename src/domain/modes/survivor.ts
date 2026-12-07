import { duelDraft } from "@/domain/cpu/cpuArena";
import type { CpuTier } from "@/domain/cpu/cpu";
import { drawFromPool } from "@/domain/players/categories";
import { getPool } from "@/domain/players/pools";
import type { Player, Roster } from "@/domain/types";
import { chemistryBoost } from "@/domain/draft/chemistry";
import { teamStrength } from "@/domain/simulation/simulation";

/**
 * Survivor: draft one team, then keep it alive. The first series is against
 * the CPU you drafted against; after that, every round brings a fresh CPU
 * team from your own pool, a little weaker than yours at first and a little
 * tougher every round. Win a series and your best player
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

/** How much weaker than your team round 2's opponent is built to be (team strength, chemistry in). */
export const SURVIVOR_START_EDGE = 2.5;
/** How much stronger, relative to your team, each round after that is. */
export const SURVIVOR_STEP = 0.75;

/**
 * The team strength round `round`'s opponent is built to: your team's own
 * strength now, less a head start that shrinks by SURVIVOR_STEP a round. Your
 * team already loses its best player every win, so this alone sets the climb:
 * favoured in round 2, about even by round 5 or 6, behind after that.
 */
export function survivorTarget(yourStrength: number, round: number): number {
  return yourStrength - SURVIVOR_START_EDGE + SURVIVOR_STEP * (Math.max(2, Math.floor(round) || 2) - 2);
}

/** A roster's strength as the series plays it: lineup plus chemistry. */
export const survivorStrength = (roster: Roster, poolId: string): number =>
  teamStrength(roster) + chemistryBoost(roster, poolId);

/** The CPUs round `round`'s opponent drafts against: weaker sparring partners leave it a stronger team. */
const PARTNERS: CpuTier[] = ["rookie", "pro", "starter", "all-star", "hall-of-fame", "legend"];

/**
 * Round `round`'s opponent after the first: a CPU at that round's level
 * drafts from a fresh draw of your own pool, a few times against different
 * sparring partners, and the team closest to `target` (survivorTarget) is
 * the one you meet. A CPU's drafted team is often better than the target
 * early on, so its best players then make way, one at a time, for lesser
 * ones from the pool until it's no stronger than the target. Seeded, so the
 * same run always meets the same teams.
 */
export function survivorOpponent(round: number, poolId: string, seed: string, target: number): Roster {
  const level = survivorLevel(round);
  const teams = PARTNERS.map(
    (partner) => duelDraft("standard", level, partner, `${seed}:r${round}:${partner}`, poolId).userRoster,
  );
  const gap = (t: Roster) => Math.abs(survivorStrength(t, poolId) - target);
  let team = teams.reduce((best, t) => (gap(t) < gap(best) ? t : best), teams[0]);
  const players = [...getPool(poolId)].sort((a, b) => b.rating - a.rating || a.id - b.id);
  for (let guard = 0; guard < 10 && survivorStrength(team, poolId) > target + 0.25; guard++) {
    const slot = retiringSlot(team);
    if (slot < 0) break;
    const on = new Set(team.flatMap((e) => (e ? [e.player.id] : [])));
    const out = team[slot]!.player;
    // The best player rated below him who isn't on the team and doesn't take it under the target.
    const swaps = players.filter((p) => !on.has(p.id) && p.rating < out.rating);
    const next =
      swaps.map((p) => signReplacement(team, slot, p)).find((t) => survivorStrength(t, poolId) >= target - 0.25) ??
      (swaps[0] ? signReplacement(team, slot, swaps[0]) : null);
    if (!next) break;
    team = next;
  }
  return team;
}

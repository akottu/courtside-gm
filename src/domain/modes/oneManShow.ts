/**
 * One-Man Show: the Standard draft ($25, five spots, blind bids), but the team
 * score leans on its best player. Your star (the highest rating once position
 * fit is counted) counts double; the other four count half. Every draft
 * becomes a fight over the one star.
 *
 * The weights keep the scale of a normal team score: a team of five equal
 * players scores what it would in Standard. Chemistry adds on top as usual.
 */
import type { DraftState } from "@/domain/draft/draft";
import { effectiveRating } from "@/domain/draft/positionPenalty";
import { teamStrength } from "@/domain/simulation/simulation";
import type { Roster, RosterEntry } from "@/domain/types";

/** How much the star counts, and each of the other four. */
export const ONE_MAN_STAR_WEIGHT = 2;
export const ONE_MAN_REST_WEIGHT = 0.5;

/** Each seated player's rating as the sim sees it (position fit in), with his slot. */
function seated(roster: Roster): { entry: RosterEntry; rating: number; slot: number }[] {
  return roster.flatMap((entry, slot) =>
    entry ? [{ entry, rating: effectiveRating(entry.player.rating, entry.player.positions, slot), slot }] : [],
  );
}

/** The team's star: its best player once position fit is counted (the earlier slot on a tie). */
export function starOf(roster: Roster): RosterEntry | null {
  const players = seated(roster);
  if (players.length === 0) return null;
  return players.reduce((best, p) => (p.rating > best.rating ? p : best)).entry;
}

/**
 * The team score before chemistry: the star at ONE_MAN_STAR_WEIGHT, the rest at
 * ONE_MAN_REST_WEIGHT, over the weights a full roster has (an empty spot counts
 * as a 0, as in Standard).
 */
export function oneManStrength(roster: Roster): number {
  const ratings = roster.map((entry, slot) =>
    entry ? effectiveRating(entry.player.rating, entry.player.positions, slot) : 0,
  );
  if (ratings.length === 0) return 0;
  const star = Math.max(...ratings);
  const rest = ratings.reduce((sum, r) => sum + r, 0) - star;
  return (
    (ONE_MAN_STAR_WEIGHT * star + ONE_MAN_REST_WEIGHT * rest) /
    (ONE_MAN_STAR_WEIGHT + ONE_MAN_REST_WEIGHT * (ratings.length - 1))
  );
}

/** How far One-Man Show moves each side's score from Standard's (what the series adds on). */
export function oneManAdjust(state: Pick<DraftState, "userRoster" | "cpuRoster">): { user: number; cpu: number } {
  return {
    user: oneManStrength(state.userRoster) - teamStrength(state.userRoster),
    cpu: oneManStrength(state.cpuRoster) - teamStrength(state.cpuRoster),
  };
}

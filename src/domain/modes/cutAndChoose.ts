/**
 * You Cut, I Choose: no money. Ten players on the board. A coin flip picks the
 * cutter, who splits them into two teams of five; the other side, the chooser,
 * takes whichever team it likes and the cutter gets the other. Then a normal
 * best-of-7. The cutter's best play is an even split: the chooser takes the
 * better team.
 *
 * The moves run on the draft's nomination turns (src/domain/draft/draft):
 * the cutter's five nominations make Team A (the rest are Team B), then the
 * chooser's nomination of any player takes that player's team.
 */
import { reoptimizeRoster, rulesOf, startNomination, type DraftState } from "@/domain/draft/draft";
import { chemistryBoost } from "@/domain/draft/chemistry";
import { teamStrength } from "@/domain/simulation/simulation";
import type { Player, Roster, Side } from "@/domain/types";

/** Players in each team. */
export const CUT_TEAM_SIZE = 5;

/** Turns a fresh draft into a You Cut, I Choose draft with `cutter` splitting the board. No money changes hands. */
export function startCutDraft(state: DraftState, cutter: Side): DraftState {
  return { ...startNomination(state, cutter), userBudget: 0, cpuBudget: 0, cut: { cutter, teamA: [] } };
}

/** Where the draft is: the cutter splitting, the chooser choosing, or done. */
export function cutStage(state: DraftState): "cutting" | "choosing" | "done" | null {
  if (!state.cut) return null;
  if (state.phase === "done") return "done";
  return state.cut.teamA.length < CUT_TEAM_SIZE ? "cutting" : "choosing";
}

/** The two teams as the split stands: Team A (the cutter's picks so far) and Team B (everyone else). */
export function cutTeams(state: DraftState): { a: Player[]; b: Player[] } {
  const inA = new Set(state.cut?.teamA ?? []);
  const board = state.cut?.board ?? state.queue;
  return { a: board.filter((p) => inA.has(p.id)), b: board.filter((p) => !inA.has(p.id)) };
}

/** A team of players as a roster: each in his best spot. */
function rosterOf(state: Pick<DraftState, "rules" | "category">, players: Player[]): Roster {
  const rules = rulesOf(state as DraftState);
  const roster: Roster = Array(rules.rosterSize).fill(null);
  players.forEach((p, i) => {
    roster[i] = { player: p, paid: 0, userBid: 0, cpuBid: 0, picked: true };
  });
  return reoptimizeRoster(roster, rules);
}

/** A team's score, as the series sees it (best spots, chemistry). */
export function cutTeamScore(state: Pick<DraftState, "rules" | "category">, players: Player[]): number {
  const roster = rosterOf(state, players);
  return teamStrength(roster) + chemistryBoost(roster, state.category);
}

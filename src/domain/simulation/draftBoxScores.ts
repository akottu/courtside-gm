/**
 * Box scores straight from a finished draft: picks up the mode's slot labels,
 * out-of-position penalties, Full GM minutes (slot weight × Star/Co-Star) and
 * whether games have quarters. Kept apart from src/domain/simulation/boxScore so that module
 * stays free of draft/mode imports.
 */
import { seriesBoxScores, type GameBox } from "./boxScore";
import { rulesOf, type DraftState } from "@/domain/draft/draft";
import { designateStars, gmImpact } from "@/domain/modes/fullGm";
import type { RosterEntry } from "@/domain/types";

type Games = { game: number; userScore: number; cpuScore: number }[];

export function draftBoxScores(
  draft: Pick<DraftState, "userRoster" | "cpuRoster" | "rules">,
  games: Games,
  slotLabels?: readonly string[],
): GameBox[] {
  const rules = rulesOf(draft as DraftState);
  const labels = slotLabels ?? rules.slotLabels;
  const weights = (roster: (RosterEntry | null)[]) => {
    if (rules.id !== "full-gm") return undefined;
    const stars = designateStars(roster);
    return roster.map((_, i) => gmImpact(i, stars).multiplier);
  };
  const team = (roster: (RosterEntry | null)[]) => ({
    roster,
    slotLabels: labels,
    penalty: rules.penalty,
    weights: weights(roster),
  });
  const blacktop = rules.id === "blacktop";
  return seriesBoxScores(games, team(draft.userRoster), team(draft.cpuRoster), {
    quarters: !blacktop,
    scale: blacktop ? "blacktop" : "full",
  });
}

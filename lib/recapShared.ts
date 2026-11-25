/**
 * The parts of the AI recap shared by the browser (which sends the CPU-game
 * recap request) and the server (which writes the prompt). No SDK here.
 */
import type { BoxLine } from "./boxScore";
import { getDraftRules, type DraftRules } from "./draftRules";
import type { Roster } from "./types";

export interface RecapPlayer {
  name: string;
  positionAssigned: string;
  positions: string;
  rating: number;
  effectiveRating: number;
  paid: number;
}

export type RecapFormat = "standard" | "blacktop" | "full-gm";

/** What each format looks like: roster size, budget, and how the games are played. */
export const RECAP_FORMATS: Record<RecapFormat, { size: number; budget: number; words: string; single: boolean }> = {
  standard: { size: 5, budget: 25, words: "five", single: false },
  blacktop: { size: 3, budget: 15, words: "three", single: true },
  "full-gm": { size: 13, budget: 100, words: "thirteen", single: false },
};

/** The format, from the roster's size. */
export function recapFormatOf(roster: { length: number }): RecapFormat {
  return roster.length === 3 ? "blacktop" : roster.length === 13 ? "full-gm" : "standard";
}

export const rulesForRoster = (roster: { length: number }): DraftRules => getDraftRules(recapFormatOf(roster));

export function recapPlayers(roster: Roster): RecapPlayer[] {
  const rules = rulesForRoster(roster);
  return roster.flatMap((entry, slotIndex) =>
    entry
      ? [
          {
            name: entry.player.name,
            positionAssigned: rules.slotLabels[slotIndex],
            positions: entry.player.positions.join("/"),
            rating: entry.player.rating,
            effectiveRating: Math.max(0, entry.player.rating - rules.penalty(entry.player.positions, slotIndex)),
            paid: entry.paid,
          },
        ]
      : []
  );
}

/** A box-score line for the prompt (single games only). */
export type RecapBoxLine = Pick<BoxLine, "name" | "pts" | "reb" | "ast">;

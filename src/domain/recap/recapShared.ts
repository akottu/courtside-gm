/**
 * The parts of the AI recap shared by the browser (which sends the CPU-game
 * recap request) and the server (which writes the prompt). No SDK here.
 */
import type { BoxLine } from "@/domain/simulation/boxScore";
import { getDraftRules, type DraftRules } from "@/domain/draft/draftRules";
import type { Roster } from "@/domain/types";

export interface RecapPlayer {
  name: string;
  positionAssigned: string;
  positions: string;
  rating: number;
  effectiveRating: number;
  paid: number;
  /** Snake Draft: taken with a pick, so there's no price to talk about. */
  picked?: boolean;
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
            ...(entry.picked ? { picked: true } : {}),
          },
        ]
      : [],
  );
}

/** A box-score line for the prompt (single games only). */
export type RecapBoxLine = Pick<BoxLine, "name" | "pts" | "reb" | "ast">;

/**
 * A recap's headline and story. Recaps are stored as "Headline\nStory";
 * older ones are one paragraph with no headline.
 */
export function splitRecap(text: string): { headline: string | null; body: string } {
  const t = text.trim();
  const nl = t.indexOf("\n");
  if (nl > 0) {
    const first = t
      .slice(0, nl)
      .replace(/^(#+\s*|\*\*|headline:\s*)/i, "")
      .replace(/\*\*$/, "")
      .replace(/^["“]|["”]$/g, "")
      .trim();
    const body = t.slice(nl + 1).trim();
    // A real headline is short and isn't a full sentence.
    if (first && body && first.split(/\s+/).length <= 9 && !/[.!?]$/.test(first)) return { headline: first, body };
  }
  return { headline: null, body: t };
}

/** Where a recap came from: Claude, or the local template (games.recap_source). */
export type RecapSource = "ai" | "template";

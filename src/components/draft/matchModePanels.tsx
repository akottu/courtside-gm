import type { ReactNode } from "react";
import type { DraftState } from "@/domain/draft/draft";
import type { GameModeId } from "@/domain/modes/modes";
import { FullGmDraftPanel, FullGmFrontOffice } from "./FullGmPanels";
import LuxuryTaxMeter from "./LuxuryTaxMeter";
import UpNext from "./UpNext";

/** What a mode's panel is given: the draft as you see it, and the other GM's name. */
interface PanelProps {
  draft: DraftState;
  opponent: string;
}

/**
 * The panels a rated mode adds to the head-to-head match screen (src/app/match/[id]), by where they go: over the
 * draft (`top`), on the board beside the bidding (`board`), and under the finished lineups (`results`). The screen
 * asks this table, not which mode it has (architecture-standards §8); a mode without panels has no entry.
 */
export const MATCH_MODE_PANELS: Partial<
  Record<
    GameModeId,
    { top?: (p: PanelProps) => ReactNode; board?: (p: PanelProps) => ReactNode; results?: (p: PanelProps) => ReactNode }
  >
> = {
  "full-gm": {
    top: ({ draft }) => <FullGmDraftPanel moneyLeft={draft.userBudget} />,
    results: ({ draft, opponent }) => <FullGmFrontOffice draft={draft} opponent={opponent} />,
  },
  // Open Book (matches from before Dec 20 2026): both GMs see every player still to come, in order.
  "open-book": { board: ({ draft }) => <UpNext draft={draft} /> },
  "luxury-tax": { board: ({ draft, opponent }) => <LuxuryTaxMeter draft={draft} opponent={opponent} /> },
};

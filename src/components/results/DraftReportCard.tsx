import type { DraftState } from "@/domain/draft/draft";
import { draftFacts, reportCard } from "@/domain/recap/reportCard";
import { STARTING_BUDGET } from "@/domain/types";
import ReportCard from "./ReportCard";
import ShareButton, { lineupIds } from "./ShareButton";

/**
 * A finished draft's report card with its Share button, on every results screen (Standard's and every mode's):
 * the GM label, its line and the three lines (domain/recap/reportCard.ts). Nothing when the user got nobody.
 */
export default function DraftReportCard({
  draft,
  series,
  opponent,
  powers,
}: {
  draft: DraftState;
  series: { winner: "user" | "cpu"; userWins: number; cpuWins: number };
  /** Who they played, for the share link ("CPU", a person's name). */
  opponent: string;
  /** Each side's power as the mode played it, when it isn't power with chemistry. */
  powers?: { user: number; cpu: number };
}) {
  const card = reportCard(draftFacts(draft, draft.economyBudget ?? STARTING_BUDGET, powers));
  if (!card) return null;
  return (
    <ReportCard
      card={card}
      share={
        <ShareButton
          label="Share"
          className="shrink-0"
          params={{
            k: "result",
            w: series.winner === "user" ? 1 : 0,
            s: `${series.userWins}-${series.cpuWins}`,
            o: opponent,
            c: draft.category,
            p: lineupIds(draft.userRoster),
          }}
          text={`My draft on Courtside GM: ${card.label.name}. ${card.line} Beat my lineup:`}
        />
      }
    />
  );
}

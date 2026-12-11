import Icon from "@/components/ui/Icon";
import type { FranchiseCoachView } from "@/domain/modes/franchiseCoach";
import { jerseyColors } from "@/domain/players/jerseyColors";
import { FRANCHISE_PINK } from "@/components/franchise/franchiseColors";
import { tierText } from "@/components/ui/tierStyle";
import AdjustmentGap from "./AdjustmentGap";

/** A Franchise team's head coach, the 14th spot, under its center: what his style lifts, and what he cost. */
export default function FranchiseCoachRow({
  coach,
  empty = "No head coach yet · hire one off the board",
  columns = false,
}: {
  coach: FranchiseCoachView | null | undefined;
  /** Leave room for the players' penalty and chemistry columns, so his price and rating line up with theirs. */
  columns?: boolean;
  /** What an empty coach's spot says (a finished month's: just that there was none). */
  empty?: string;
}) {
  if (!coach)
    return (
      <div className="flex min-h-[48px] items-center gap-1.5 rounded-xl border-2 border-dashed border-neutral-800 px-1.5 text-xs">
        <span className="w-6 shrink-0 text-center text-3xs font-bold text-neutral-600">HC</span>
        <span className="min-w-0 flex-1 truncate italic text-neutral-600">{empty}</span>
      </div>
    );
  const { body, trim } = jerseyColors([coach.team]);
  const ratingText = tierText(coach.rating);
  // Laid out like a player's roster row (PlayerCard size="row"): label, a jersey-sized badge, name and
  // style, then what he cost and his rating, in the same columns.
  return (
    <div
      className="flex min-w-0 items-center gap-1.5 rounded-xl border-2 bg-gradient-to-r from-neutral-900 to-neutral-950 px-1.5 py-1.5"
      style={{ borderColor: `${FRANCHISE_PINK}55` }}
    >
      <span className="w-6 shrink-0 text-center text-3xs font-bold" style={{ color: FRANCHISE_PINK }}>
        HC
      </span>
      <span
        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-white/10 bg-background"
        aria-hidden
      >
        <span
          className="flex h-[78%] w-[78%] items-center justify-center rounded-full border-2 text-sm"
          style={{ background: body, borderColor: trim, color: trim }}
        >
          <Icon name="sports" />
        </span>
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-[13px] font-bold leading-tight text-white">{coach.name}</p>
        <p className="truncate text-3xs leading-tight text-neutral-500">
          {coach.styleLabel} ·{" "}
          <span className="font-mono font-bold" style={{ color: FRANCHISE_PINK }}>
            +{coach.boost}
          </span>{" "}
          to {coach.lifts}
        </p>
      </div>
      <div className="flex shrink-0 items-center gap-1 sm:gap-2.5">
        {coach.paid !== undefined && (
          <span className="w-7 text-right font-mono text-3xs font-bold text-brand-400 sm:w-8 sm:text-2xs">
            ${coach.paid}
          </span>
        )}
        <span
          className={`w-7 text-right text-[13px] font-extrabold sm:w-8 sm:text-sm ${ratingText.className}`}
          style={ratingText.style}
        >
          {coach.rating}
        </span>
        {columns && <AdjustmentGap />}
      </div>
    </div>
  );
}

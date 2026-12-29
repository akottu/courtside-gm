import CoachBadge from "./CoachBadge";
import { liftsShort, type FranchiseCoachView } from "@/domain/modes/franchiseCoach";
import { FRANCHISE_COLOR } from "@/components/franchise/franchiseColors";
import { tierText } from "@/components/ui/tierStyle";
import AdjustmentGap from "./AdjustmentGap";
import NetAdjustment from "@/components/ui/NetAdjustment";
import { CHEMISTRY, signed } from "@/domain/draft/adjustments";

/**
 * A Franchise team's head coach, the 14th spot, at the head of its roster: what his style lifts, what he cost, and,
 * like a player's, his chemistry with the players from his team (it raises his lift).
 */
export default function FranchiseCoachRow({
  coach,
  empty = "No head coach yet · hire one off the board",
  columns = false,
  chemistry = true,
}: {
  coach: FranchiseCoachView | null | undefined;
  /** Leave room for the players' penalty and chemistry columns, so his price and rating line up with theirs. */
  columns?: boolean;
  /** What an empty coach's spot says (a finished month's: just that there was none). */
  empty?: string;
  /** Show his chemistry bonus (off where the players' rows don't show theirs, like the home card's team). */
  chemistry?: boolean;
}) {
  if (!coach)
    return (
      <div className="flex min-h-[48px] items-center gap-1.5 rounded-xl border-2 border-dashed border-neutral-800 px-1.5 text-xs">
        <span className="w-6 shrink-0 text-center font-badge text-3xs text-neutral-600">HC</span>
        <span className="min-w-0 flex-1 truncate italic text-neutral-600">{empty}</span>
      </div>
    );
  const ratingText = tierText(coach.rating);
  // Laid out like a player's roster row (PlayerCard size="row"): label, a jersey-sized badge, name and
  // style, then what he cost and his rating, in the same columns.
  return (
    <div
      className="flex min-w-0 items-center gap-1.5 rounded-xl border-2 bg-gradient-to-r from-neutral-900 to-neutral-950 px-1.5 py-1.5"
      style={{ borderColor: `${FRANCHISE_COLOR}55` }}
    >
      <span className="w-6 shrink-0 text-center font-badge text-3xs" style={{ color: FRANCHISE_COLOR }}>
        HC
      </span>
      <CoachBadge team={coach.team} className="h-8 w-8" />
      <div className="min-w-0 flex-1">
        <p className="truncate font-player text-[13px] leading-tight text-white">{coach.name}</p>
        <p className="truncate text-3xs leading-tight text-neutral-500">
          {coach.team} · {coach.styleLabel} ·{" "}
          <span className="font-num font-bold" style={{ color: FRANCHISE_COLOR }}>
            {signed(coach.boost)}
          </span>{" "}
          to {liftsShort(coach.style) || coach.lifts}
        </p>
      </div>
      <div className="flex shrink-0 items-center gap-1 sm:gap-2.5">
        {coach.paid !== undefined && (
          <span className="font-money w-7 text-right text-3xs font-bold text-brand-400 sm:w-8 sm:text-2xs">
            ${coach.paid}
          </span>
        )}
        <span
          className={`w-7 text-right font-rating text-[13px] font-extrabold sm:w-8 sm:text-sm ${ratingText.className}`}
          style={ratingText.style}
        >
          {coach.rating}
        </span>
        {chemistry && coach.chemistry > 0 ? (
          // His own chemistry with his team's players, in the column the players' net sits in.
          <NetAdjustment
            items={[{ label: CHEMISTRY, amount: coach.chemistry }]}
            className="w-8 text-3xs sm:w-9 sm:text-2xs"
          />
        ) : (
          columns && <AdjustmentGap />
        )}
      </div>
    </div>
  );
}

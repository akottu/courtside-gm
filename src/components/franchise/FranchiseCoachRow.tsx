import Icon from "@/components/ui/Icon";
import type { FranchiseCoachView } from "@/domain/modes/franchiseCoach";
import { jerseyColors } from "@/domain/players/jerseyColors";
import { FRANCHISE_PINK } from "@/components/franchise/franchiseColors";

/** A Franchise team's head coach, the 14th spot, under its center: what his style lifts, and what he cost. */
export default function FranchiseCoachRow({
  coach,
  empty = "No head coach yet · hire one off the board",
}: {
  coach: FranchiseCoachView | null | undefined;
  /** What an empty coach's spot says (a finished month's: just that there was none). */
  empty?: string;
}) {
  if (!coach)
    return (
      <div className="flex min-h-[52px] items-center gap-2 rounded-xl border-2 border-dashed border-neutral-800 px-3 text-xs">
        <span className="w-8 shrink-0 font-mono font-bold text-neutral-600">HC</span>
        <span className="min-w-0 flex-1 truncate italic text-neutral-600">{empty}</span>
      </div>
    );
  const { body, trim } = jerseyColors([coach.team]);
  return (
    <div
      className="flex min-h-[52px] items-center gap-2.5 rounded-xl border bg-neutral-950/60 px-3 py-1.5"
      style={{ borderColor: `${FRANCHISE_PINK}55` }}
    >
      <span className="w-8 shrink-0 font-mono text-xs font-bold" style={{ color: FRANCHISE_PINK }}>
        HC
      </span>
      <span
        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2"
        style={{ background: body, borderColor: trim, color: trim }}
        aria-hidden
      >
        <Icon name="sports" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold text-white">{coach.name}</p>
        <p className="truncate text-2xs text-neutral-400">
          {coach.styleLabel} ·{" "}
          <span className="font-mono font-bold" style={{ color: FRANCHISE_PINK }}>
            +{coach.boost}
          </span>{" "}
          to {coach.lifts}
        </p>
      </div>
      {coach.paid !== undefined && <span className="font-mono text-2xs text-neutral-500">${coach.paid}</span>}
      <span className="w-7 text-right font-mono text-sm font-bold text-white">{coach.rating}</span>
    </div>
  );
}

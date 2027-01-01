import CoachBadge from "./CoachBadge";
import { liftsShort, type FranchiseCoachView } from "@/domain/modes/franchiseCoach";
import { getTier } from "@/domain/players/tiers";
import { mirroredMetal } from "@/components/ui/tierStyle";
import NetAdjustment from "@/components/ui/NetAdjustment";
import { CHEMISTRY, signed } from "@/domain/draft/adjustments";

const corner =
  "absolute -top-1.5 z-10 rounded-md bg-black/80 px-1 py-px text-4xs font-bold md:text-3xs lg:-top-2 lg:text-2xs";

/**
 * A Franchise team's head coach as a card on its bench, lying on its side: HC and what he cost on the top corners
 * like a player's card, his badge, name and what his style lifts, and his rating on a metal plate down the right,
 * its dark end under it holding his chemistry with his team's players (the net on a player's card).
 */
export default function CoachCard({
  coach,
  empty = "No head coach yet · hire one off the board",
  chemistry = true,
}: {
  coach: FranchiseCoachView | null;
  /** What an empty coach's spot says. */
  empty?: string;
  /** Show his chemistry bonus (off where the players' cards don't show theirs). */
  chemistry?: boolean;
}) {
  if (!coach)
    return (
      <div className="relative flex min-h-[60px] items-center rounded-xl border-2 border-dashed border-white/25 bg-black/35 px-3 text-xs md:min-h-[76px]">
        <span className={`${corner} -left-1.5 font-badge text-white`}>HC</span>
        <span className="min-w-0 flex-1 truncate italic text-white/60">{empty}</span>
      </div>
    );
  const lifts = liftsShort(coach.style) || coach.lifts;
  return (
    <div className="relative flex items-stretch rounded-xl border border-white/15 bg-neutral-950/80 backdrop-blur-sm">
      <span className={`${corner} -left-1.5 font-badge text-white`}>HC</span>
      {coach.paid !== undefined && (
        <span className={`${corner} -right-1.5 font-money text-brand-400`}>${coach.paid}</span>
      )}
      <div className="flex min-w-0 flex-1 items-center gap-2 px-3 py-2.5 md:gap-3 md:py-3">
        <CoachBadge team={coach.team} className="h-10 w-10 shrink-0 md:h-12 md:w-12" />
        <div className="min-w-0 flex-1">
          <p className="truncate font-player text-base leading-tight text-white md:text-lg">{coach.name}</p>
          <p className="truncate font-badge text-3xs text-neutral-400 md:text-2xs">
            {coach.team} · {coach.styleLabel} ·{" "}
            <span className="font-rating text-brand-400">{signed(coach.boost)}</span> to {lifts}
          </p>
        </div>
      </div>
      <div
        className="grid w-16 shrink-0 grid-rows-[1fr_20px] overflow-hidden rounded-r-[11px] md:w-20 md:grid-rows-[1fr_26px] lg:w-24 lg:grid-rows-[1fr_34px]"
        style={{ backgroundImage: mirroredMetal(getTier(coach.rating).stops) }}
      >
        <span className="flex items-center justify-center font-rating text-2xl leading-none text-neutral-950 [text-shadow:0_1px_0_rgb(255_255_255/0.35)] md:text-3xl">
          {coach.rating}
        </span>
        <span className="flex items-center justify-center rounded-t-lg bg-neutral-900 font-rating text-[10px] leading-none md:text-xs lg:text-base">
          {chemistry && coach.chemistry > 0 && (
            <NetAdjustment items={[{ label: CHEMISTRY, amount: coach.chemistry }]} face="font-rating" />
          )}
        </span>
      </div>
    </div>
  );
}

import Eyebrow from "@/components/kit/Eyebrow";
import { isUpset, oddsPercent } from "@/domain/simulation/goingIn";

/**
 * Under a result's powers: the chance you had going in, as a bar (green is your share of the odds, red theirs)
 * with the percent beside it, and an Upset tag when the result beat those odds.
 */
export default function WinChanceBar({ odds, won }: { odds: number; won: boolean }) {
  const pct = oddsPercent(odds);
  const upset = isUpset(odds, won);
  return (
    <div className="flex w-full max-w-sm flex-col items-center gap-2">
      <div
        className="flex w-full items-center gap-3"
        role="img"
        aria-label={`Going in, you had a ${pct}% chance of winning the series`}
      >
        <Eyebrow as="span" size="sm" className="shrink-0 text-ink-faint">
          Going in
        </Eyebrow>
        <span className="flex h-2 min-w-0 flex-1 overflow-hidden rounded-full bg-danger-wash-strong/70">
          <span className="h-full rounded-full bg-success-fill-bright" style={{ width: `${pct}%` }} />
        </span>
        <span className="w-9 shrink-0 text-right font-num text-sm font-bold text-ink">{pct}%</span>
      </div>
      {upset && (
        <span
          className={`rounded-full px-2.5 py-0.5 font-badge text-xs font-bold uppercase tracking-[0.1em] ${
            won ? "bg-amber-500/15 text-amber-300" : "bg-danger-fill/15 text-danger-soft"
          }`}
        >
          Upset
        </span>
      )}
    </div>
  );
}

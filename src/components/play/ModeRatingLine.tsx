import { modeRatingFormat, type ModeInfo } from "@/domain/modes/catalog";
import type { ModeRatingRow } from "@/hooks/useModeRatings";

/** New game's settings: your rating in the mode and your record in it (the same rating whoever you play). */
export default function ModeRatingLine({
  mode,
  ratings,
  tone,
}: {
  mode: ModeInfo;
  ratings: ModeRatingRow[] | null;
  /** The picked opponent's text color. */
  tone: string;
}) {
  const rating = ratings?.find((r) => r.format === modeRatingFormat(mode.id));
  return (
    <p className="flex items-baseline justify-between gap-3 rounded-xl border border-neutral-800 bg-neutral-900/40 px-3 py-2">
      <span className="text-xs font-semibold text-neutral-400">Your {mode.name} rating</span>
      {ratings === null ? (
        <span className="h-4 w-10 animate-pulse rounded bg-neutral-800" />
      ) : rating ? (
        <span className={`font-mono text-base font-bold ${tone}`}>
          {rating.rating}
          <span className="ml-1.5 font-sans text-2xs font-semibold text-neutral-500">
            {rating.wins}–{rating.losses}
          </span>
        </span>
      ) : (
        <span className="text-xs text-neutral-500">Not rated yet</span>
      )}
    </p>
  );
}

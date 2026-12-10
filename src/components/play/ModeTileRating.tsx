import { modeRatingFormat } from "@/domain/modes/catalog";
import type { ModeRatingRow } from "@/hooks/useModeRatings";
import { ordinal } from "@/domain/progression/ratingPay";

/**
 * A mode tile's rating: the player's, or nothing in a mode they haven't played,
 * with their place on the mode's board ("1953 (1st)") when they're on it.
 * One rating per mode, moved the same by every game of it (CPU, friends, Online).
 */
/** The rating takes its size from the tile (bigger on Standard's wide one). */
export default function ModeTileRating({
  ratings,
  places,
  modeId,
  tone,
}: {
  ratings: ModeRatingRow[];
  /** Their place on each mode's board, by rating format (null: not on it; absent: still loading). */
  places?: Record<string, number | null> | null;
  modeId: string;
  /** The picked opponent's text color. */
  tone: string;
}) {
  const format = modeRatingFormat(modeId);
  const r = ratings.find((x) => x.format === format);
  if (!r) return null;
  const place = places?.[format] ?? null;
  return (
    <span title="Your rating" className={`font-mono font-bold ${tone}`}>
      {r.rating}
      {place !== null && (
        <span className="ml-1 font-sans text-[0.7em] font-semibold text-neutral-400" title="Your place on its board">
          ({ordinal(place)})
        </span>
      )}
    </span>
  );
}

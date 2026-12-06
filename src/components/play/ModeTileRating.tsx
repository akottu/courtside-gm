import { modeRatingFormat } from "@/domain/modes/catalog";
import type { ModeRatingRow } from "@/hooks/useModeRatings";

/**
 * A mode tile's rating: the player's, or nothing in a mode they haven't played.
 * One rating per mode, moved the same by every game of it (CPU, friends, Online).
 */
export default function ModeTileRating({
  ratings,
  modeId,
  tone,
}: {
  ratings: ModeRatingRow[];
  modeId: string;
  /** The picked opponent's text color. */
  tone: string;
}) {
  const r = ratings.find((x) => x.format === modeRatingFormat(modeId));
  if (!r) return null;
  return (
    <span title="Your rating" className={`font-mono text-sm font-bold ${tone}`}>
      {r.rating}
    </span>
  );
}

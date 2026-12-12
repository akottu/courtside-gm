import { modeRatingFormat } from "@/domain/modes/catalog";
import type { BoardPlace } from "@/domain/progression/modeBoards";
import type { ModeRatingRow } from "@/hooks/useModeRatings";
import { ordinal } from "@/domain/progression/ratingPay";
import { IconText } from "@/components/ui/Icon";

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
  /** Their place on each mode's board, by rating format (place null: not on it; absent: still loading). */
  places?: Record<string, BoardPlace> | null;
  modeId: string;
  /** The picked opponent's text color. */
  tone: string;
}) {
  const format = modeRatingFormat(modeId);
  const r = ratings.find((x) => x.format === format);
  if (!r) return null;
  const place = places?.[format]?.place ?? null;
  // Boards ranked by something before rating (Gauntlet's streak, Playoff Run's titles) show it first.
  const lead = places?.[format]?.lead;
  return (
    <span title="Your rating" className={`font-mono font-bold ${tone}`}>
      {lead && (
        <span className="mr-1.5 font-sans text-[0.8em] text-white" title="What its standings rank by first">
          {/* Its icon from the icon set, never the raw emoji. */}
          <IconText text={lead} />
        </span>
      )}
      {r.rating}
      {place !== null && (
        <span className="ml-1 font-sans text-[0.7em] font-semibold text-neutral-400" title="Your place on its board">
          ({ordinal(place)})
        </span>
      )}
    </span>
  );
}

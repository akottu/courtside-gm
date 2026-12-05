import { onlineRatingFormat } from "@/domain/modes/catalog";

/** A mode tile's rating, Online: the player's, or nothing in a mode they haven't played. */
export default function OnlineTileRating({
  ratings,
  modeId,
}: {
  ratings: { format: string; rating: number }[];
  modeId: string;
}) {
  const r = ratings.find((x) => x.format === onlineRatingFormat(modeId));
  if (!r) return null;
  return (
    <span title="Your rating" className="font-mono text-sm font-bold text-teal-300">
      {r.rating}
    </span>
  );
}

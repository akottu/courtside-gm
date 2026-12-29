import { ordinal } from "@/domain/progression/ratingPay";
import { resultFromSide } from "@/domain/progression/rankShare";

/**
 * The player's line on a board card (Daily Draft, Weekly Challenge, Mode of the Week):
 * "Ranked 4th · Result W 4-1 · Power 89.2" ("Finished" for a board that's closed). The prize
 * for each place is in the card's standings.
 */
export default function RankLine({
  past,
  rank,
  rankClass,
  seriesResult,
  won,
  power,
}: {
  past: boolean;
  rank: number;
  /** The card's color for the place. */
  rankClass: string;
  seriesResult: string;
  won: boolean;
  power: number;
}) {
  return (
    <p className="text-[15px] text-neutral-200">
      {past ? "Finished" : "Ranked"} <span className={`font-num font-bold ${rankClass}`}>{ordinal(rank)}</span>
      <span className="text-neutral-500"> &middot; </span>
      Result{" "}
      <span className={`font-num font-bold ${won ? "text-emerald-400" : "text-red-400"}`}>
        {resultFromSide(seriesResult, won)}
      </span>
      <span className="text-neutral-500"> &middot; </span>
      Power <span className="font-rating font-bold text-white">{power.toFixed(1)}</span>
    </p>
  );
}

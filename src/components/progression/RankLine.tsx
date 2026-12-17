import { ordinal } from "@/domain/progression/ratingPay";

/** "W 4-1" or "L 2-4", from the player's side (series results are saved winner-first, "4-1"). */
export function resultFromSide(seriesResult: string, won: boolean): string {
  const [hi, lo] = seriesResult.split("-");
  return won ? `W ${hi}-${lo}` : `L ${lo}-${hi}`;
}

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
      {past ? "Finished" : "Ranked"} <span className={`font-bold ${rankClass}`}>{ordinal(rank)}</span>
      <span className="text-neutral-500"> &middot; </span>
      Result{" "}
      <span className={`font-mono font-bold ${won ? "text-emerald-400" : "text-red-400"}`}>
        {resultFromSide(seriesResult, won)}
      </span>
      <span className="text-neutral-500"> &middot; </span>
      Power <span className="font-mono font-bold text-white">{power.toFixed(1)}</span>
    </p>
  );
}

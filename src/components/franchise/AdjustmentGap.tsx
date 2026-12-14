/**
 * Room for a player row's adjustments column (PlayerCard size="row", NetAdjustment), drawn invisibly at the same
 * size, so a row without one (the head coach, an open spot) keeps its price and rating in line with the players'.
 */
export default function AdjustmentGap() {
  return (
    <span aria-hidden className="invisible w-8 text-right text-3xs font-bold sm:w-9 sm:text-2xs">
      +0
    </span>
  );
}

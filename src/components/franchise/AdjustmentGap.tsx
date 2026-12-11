/**
 * Room for a player row's position-penalty and chemistry columns (PlayerCard
 * size="row"), drawn invisibly with the same sizes, so a row without them (the
 * head coach, an open spot) keeps its price and rating in line with the players'.
 * Rendered as two items of the row's own price-and-rating group.
 */
export default function AdjustmentGap() {
  return (
    <>
      <span aria-hidden className="invisible w-6 text-right text-3xs font-bold sm:w-7 sm:text-2xs">
        -0
      </span>
      <span aria-hidden className="invisible w-7 text-right text-3xs font-bold sm:w-8 sm:text-2xs">
        +0
      </span>
    </>
  );
}

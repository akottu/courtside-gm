/** A row a short standings board shows: a place (its index in the board's order), or the gap before the viewer. */
export type BoardSlot = number | "gap";

/**
 * The rows a home card's standings show (`limit` places tall): the top `limit`, or, when the viewer is below them,
 * the top `limit - 2`, a gap, and the viewer at their place. The gap takes a row's height, so the board is the same
 * height either way and lines up with the cards beside it. A board shorter than `limit` shows everyone.
 */
export function boardSlots(total: number, myIndex: number, limit: number): BoardSlot[] {
  if (!Number.isInteger(total) || !Number.isInteger(myIndex) || !Number.isInteger(limit) || limit < 3 || total < 0)
    return [];
  const top = Array.from({ length: Math.min(total, limit) }, (_, i) => i);
  if (myIndex < limit || myIndex >= total) return top;
  return [...top.slice(0, limit - 2), "gap", myIndex];
}

/**
 * A row a short standings board shows: a place (its index in the board's order), the gap before the viewer, or an
 * open place nobody has taken yet (the board is shorter than it's tall).
 */
export type BoardSlot = number | "gap" | "open";

/**
 * The rows a home card's standings show (`limit` places tall): the top `limit`, or, when the viewer is below them,
 * the top `limit - 2`, a gap, and the viewer at their place. The gap takes a row's height, so the board is the same
 * height either way and lines up with the cards beside it. A board shorter than `limit` shows everyone, then (with
 * `fill`) an open row for each place still free, so even an empty board keeps its height.
 */
export function boardSlots(total: number, myIndex: number, limit: number, fill = false): BoardSlot[] {
  if (!Number.isInteger(total) || !Number.isInteger(myIndex) || !Number.isInteger(limit) || limit < 3 || total < 0)
    return [];
  const top: BoardSlot[] = Array.from({ length: Math.min(total, limit) }, (_, i) => i);
  if (myIndex >= limit && myIndex < total) return [...top.slice(0, limit - 2), "gap", myIndex];
  if (fill) while (top.length < limit) top.push("open");
  return top;
}

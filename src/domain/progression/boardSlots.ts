/**
 * A row a short standings board shows: a place (its index in the board's order), the gap before the viewer, an
 * open place nobody has taken yet (the board is shorter than it's tall), or the viewer's own row when they have no
 * place on the board yet ("you").
 */
export type BoardSlot = number | "gap" | "open" | "you";

/**
 * The rows a home card's standings show (`limit` places tall): the top `limit`, or, when the viewer is further down
 * or not on the board at all (`viewerOff`), the top `limit - 2`, a gap, and the viewer in the last row, at their place
 * or as "you". The gap takes a row's height, so the board is the same height either way and lines up with the cards
 * beside it. A board shorter than its top shows everyone, then (with `fill`) an open row for each place still free,
 * so even an empty board keeps its height.
 */
export function boardSlots(
  total: number,
  myIndex: number,
  limit: number,
  fill = false,
  viewerOff = false,
): BoardSlot[] {
  if (!Number.isInteger(total) || !Number.isInteger(myIndex) || !Number.isInteger(limit) || limit < 3 || total < 0)
    return [];
  const topOf = (n: number): BoardSlot[] => {
    const top: BoardSlot[] = Array.from({ length: Math.min(total, n) }, (_, i) => i);
    if (fill) while (top.length < n) top.push("open");
    return top;
  };
  if (myIndex >= limit && myIndex < total) return [...topOf(limit - 2).slice(0, limit - 2), "gap", myIndex];
  if (viewerOff && !(myIndex >= 0 && myIndex < total)) return [...topOf(limit - 2), "gap", "you"];
  return topOf(limit);
}

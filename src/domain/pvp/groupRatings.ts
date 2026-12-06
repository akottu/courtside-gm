import { RATING_K, expectedScore } from "./rating";

/**
 * Ratings for the group modes (Playoff Run, Gauntlet). Only the human GMs in
 * a group are rated, and only against each other: every pair of humans is a
 * small Elo game decided by who finished higher (a tie is a draw). So your
 * change depends on everyone you finished above and below, and on their
 * ratings: beating a higher-rated GM pays more, losing to a lower-rated one
 * costs more. CPU seats never move anyone's rating.
 *
 * Each pair is weighted K / √(humans − 1): a two-human group plays like a
 * normal 1v1 game, and a bigger group swings more in total, since winning it
 * means finishing above more people.
 */
export const GROUP_K = RATING_K;

export const GROUP_RATING_KEYS = {
  playoff: "playoff-run",
  gauntlet: "gauntlet",
  sealed: "sealed-list",
  room: "read-the-room",
  tag: "tag-team",
} as const;

/** Real accounts only: not CPU seats or guests. */
export const isRatedId = (id: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);

/**
 * One change per entry. `place` is 1 for the best finish; equal places draw.
 * Fewer than two entries: no changes.
 */
export function placementRatingChanges(entries: { rating: number; place: number }[], k = GROUP_K): number[] {
  const n = entries.length;
  if (n < 2) return entries.map(() => 0);
  const weight = k / Math.sqrt(n - 1);
  return entries.map((me, i) => {
    let sum = 0;
    entries.forEach((them, j) => {
      if (i === j) return;
      const score = me.place < them.place ? 1 : me.place > them.place ? 0 : 0.5;
      const expected = expectedScore(me.rating - them.rating);
      sum += score - expected;
    });
    return Math.round(weight * sum);
  });
}

/**
 * The same changes, made to follow the places strictly: a better place always
 * gets a bigger change, so no two places get the same one (GMs sharing a
 * place share a change). Where the Elo math would rank them otherwise (a
 * low-rated GM in 3rd gaining more than a high-rated one in 2nd), the places
 * involved are averaged together (isotonic regression), then pulled apart by
 * a point each, keeping their total.
 */
export function strictByPlace(changes: number[], places: number[]): number[] {
  const distinct = Array.from(new Set(places)).sort((a, b) => a - b);
  // One block per place: its average change and how many GMs share it.
  type Block = { places: number[]; sum: number; n: number };
  const blocks: Block[] = [];
  for (const p of distinct) {
    const idx = places.map((q, i) => (q === p ? i : -1)).filter((i) => i >= 0);
    blocks.push({ places: [p], sum: idx.reduce((a, i) => a + changes[i], 0), n: idx.length });
    // Pool while a better place's average is below a worse one's.
    while (blocks.length > 1) {
      const b = blocks[blocks.length - 1];
      const a = blocks[blocks.length - 2];
      if (a.sum / a.n > b.sum / b.n) break;
      blocks.splice(blocks.length - 2, 2, { places: [...a.places, ...b.places], sum: a.sum + b.sum, n: a.n + b.n });
    }
  }
  // Each place's value: its block's average, pulled apart inside a pooled block a point per place.
  const value = new Map<number, number>();
  for (const b of blocks) {
    const mean = b.sum / b.n;
    const k = b.places.length;
    b.places.forEach((p, i) => value.set(p, mean + (k - 1) / 2 - i));
  }
  // Whole numbers, still strictly falling.
  const rounded = new Map<number, number>();
  distinct.forEach((p, i) => {
    let v = Math.round(value.get(p)!);
    if (i > 0) v = Math.min(v, rounded.get(distinct[i - 1])! - 1);
    rounded.set(p, v);
  });
  return places.map((p) => rounded.get(p)!);
}

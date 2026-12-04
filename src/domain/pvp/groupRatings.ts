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

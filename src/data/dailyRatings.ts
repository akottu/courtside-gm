/** A finished daily puzzle's rated try, as the server answers it (src/server/dailyRatings.ts). */

/** How a rated try went: win, draw or loss against the day's puzzle, and the ratings after. */
export interface RatedOutcome {
  /** False when it wasn't the first try (nothing moved). */
  rated: boolean;
  result: 1 | 0.5 | 0;
  rating: number;
  change: number;
  puzzleRating: number;
  /** Coins the first try at the day's puzzle earned. */
  coins?: number;
}

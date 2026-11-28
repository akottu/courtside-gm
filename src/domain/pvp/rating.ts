/**
 * The rating scale, shared by every rated game: head-to-head, CPU games,
 * group games. One rating per mode.
 *
 * It's Elo stretched three times wide (SCALE 1200 where classic Elo uses
 * 400): a 300-point edge wins 64%, 600 points 76%, 1200 points 91%, 1800
 * points 97%. The stretch gives the seven CPU levels room to sit 300 points
 * apart, from Rookie at 300 to Legend at 2100, with each level clearly
 * better than the one below, since the sim's luck (src/domain/simulation/luck) leaves the best
 * CPU winning about 97% against the worst.
 *
 * Ratings older than the stretch were converted once, in November 2026 (recorded in one_time_updates):
 * each one's distance from 1000 was tripled.
 */

export const RATING_SCALE = 1200;
export const RATING_START = 1000;

/** Points a game can move a rating (a win between equals is half of it). */
export const RATING_K = 64;
/** For a player's first PROVISIONAL_GAMES games in a mode, games count double so a new rating settles fast. */
export const PROVISIONAL_K = 128;
export const PROVISIONAL_GAMES = 20;
/** A CPU level's rating moves slowly: it plays everyone, so each game says little about it. */
export const CPU_K = 16;

/** The chance a player rated `edge` points above their opponent wins. */
export function expectedScore(edge: number): number {
  return 1 / (1 + Math.pow(10, -edge / RATING_SCALE));
}

/** The K for a player who has played `games` rated games in this mode before this one. */
export function kFor(games: number): number {
  return games < PROVISIONAL_GAMES ? PROVISIONAL_K : RATING_K;
}

/**
 * Rating change for A against B, given whether A won. `handicapA` (rating
 * points) is added to A for the expectation only: Deficit's short side gets
 * a negative one, so beating the odds pays more and losing costs less.
 */
export function ratingChange(ratingA: number, ratingB: number, won: boolean, k = RATING_K, handicapA = 0): number {
  return Math.round(k * ((won ? 1 : 0) - expectedScore(ratingA + handicapA - ratingB)));
}

/** Where each CPU level's rating starts in every mode (it then moves with its games against people). */
export const CPU_START_RATINGS = {
  rookie: 300,
  pro: 600,
  starter: 900,
  "all-star": 1200,
  superstar: 1500,
  "hall-of-fame": 1800,
  legend: 2100,
} as const;

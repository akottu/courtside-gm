/**
 * Ratings for the solo puzzles, the way Perfect Team rates its puzzles: each
 * puzzle has a rating, and your first try at it is a game against it, a win,
 * a draw or a loss (src/domain/modes/perfectPuzzles puzzleRatingChange). The
 * day's puzzle and every practice puzzle (Higher or Lower: every endless run)
 * move the same rating; only the day's pays coins.
 */
import type { PuzzleResult } from "./perfectPuzzles";

/** The rated daily puzzles, by the format of the rating they move. */
export const DAILY_RATED_FORMATS = ["beat-the-number", "higher-lower", "rescue-job"] as const;
export type DailyRatedFormat = (typeof DAILY_RATED_FORMATS)[number];

/** A day's puzzle in the shared puzzle ratings table: "higher-lower:2026-12-03". */
export const dailyRatedId = (format: DailyRatedFormat, day: string) => `${format}:${day}`;

/**
 * A practice puzzle in the same table: "beat-the-number:x~3k9q0d2a", or an
 * endless Higher or Lower run, "higher-lower:hl-x-3k9q0d2a". Never a day's id
 * (those are dates).
 */
export const practiceRatedId = (format: DailyRatedFormat, puzzleId: string) => `${format}:${puzzleId}`;

/** A new puzzle (a day's or a practice one) starts here, and settles as people play it. */
export const DAILY_PUZZLE_START = 1000;

/** Power Golf: at or under par wins, up to 3 over draws; more, or losing the series, loses. */
export const BEAT_DRAW_OVER = 3;
export function beatResult(won: boolean, toPar: number | null): PuzzleResult {
  if (!won || toPar === null) return 0;
  return toPar <= 0 ? 1 : toPar <= BEAT_DRAW_OVER ? 0.5 : 0;
}

/** Higher or Lower (the day's run): a streak of 10 wins, 5 to 9 draws. */
export const HL_WIN_STREAK = 10;
export const HL_DRAW_STREAK = 5;
export function higherLowerResult(streak: number): PuzzleResult {
  return streak >= HL_WIN_STREAK ? 1 : streak >= HL_DRAW_STREAK ? 0.5 : 0;
}

/** Rescue Job: win the series and you win; lose it and you lose. */
export const rescueResult = (won: boolean): PuzzleResult => (won ? 1 : 0);

/** "Win", "Draw" or "Loss". */
export const resultWord = (r: PuzzleResult) => (r === 1 ? "Win" : r === 0.5 ? "Draw" : "Loss");

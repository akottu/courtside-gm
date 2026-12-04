/**
 * Ratings for the daily puzzles, the way Perfect Team rates its puzzles: each
 * day's puzzle has a rating, and your first try at it is a game against it, a
 * win, a draw or a loss (src/domain/modes/perfectPuzzles puzzleRatingChange).
 * Practice and endless runs aren't rated.
 */
import type { PuzzleResult } from "./perfectPuzzles";

/** The rated daily puzzles, by the format of the rating they move. */
export const DAILY_RATED_FORMATS = [
  "beat-the-number",
  "starting-grid",
  "connections",
  "higher-lower",
  "rescue-job",
] as const;
export type DailyRatedFormat = (typeof DAILY_RATED_FORMATS)[number];

/** A day's puzzle in the shared puzzle ratings table: "connections:2026-12-03". */
export const dailyRatedId = (format: DailyRatedFormat, day: string) => `${format}:${day}`;

/** A new day's puzzle starts here, and settles as people play it. */
export const DAILY_PUZZLE_START = 1000;

/** Beat the Number: at or under par wins, up to 3 over draws; more, or losing the series, loses. */
export const BEAT_DRAW_OVER = 3;
export function beatResult(won: boolean, toPar: number | null): PuzzleResult {
  if (!won || toPar === null) return 0;
  return toPar <= 0 ? 1 : toPar <= BEAT_DRAW_OVER ? 0.5 : 0;
}

/** Starting Five Grid: all nine squares wins, seven or eight draws. */
export const GRID_DRAW_FROM = 7;
export function gridResult(filled: number, squares: number): PuzzleResult {
  return filled >= squares ? 1 : filled >= GRID_DRAW_FROM ? 0.5 : 0;
}

/** Connections: solved with at most one mistake wins, solved with more draws, not solved loses. */
export const CONNECTIONS_WIN_MISTAKES = 1;
export function connectionsResult(won: boolean, mistakes: number): PuzzleResult {
  if (!won) return 0;
  return mistakes <= CONNECTIONS_WIN_MISTAKES ? 1 : 0.5;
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

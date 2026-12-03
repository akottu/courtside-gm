import "server-only";
/**
 * Rated tries at the day's Starting Five Grid and Connections: the server
 * replays the guesses against the day's puzzle (the browser's score isn't
 * trusted) and rates the first try (src/server/dailyRatings.ts).
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { connectionsResult, gridResult } from "@/domain/modes/dailyRatings";
import {
  CONNECTION_MISTAKES,
  dailyConnectionsSeed,
  makeConnections,
  playConnections,
} from "@/domain/modes/connections";
import {
  dailyGridSeed,
  GRID_GUESSES,
  GRID_SIZE,
  makeGrid,
  playGrid,
  type GridGuess,
} from "@/domain/modes/startingGrid";
import { HttpError } from "./apiServer";
import { rateDailyPuzzle, type DailyRating } from "./dailyRatings";

const isIndex = (n: unknown) => Number.isInteger(n) && (n as number) >= 0 && (n as number) < GRID_SIZE;

/** Checks a body's grid guesses: at most nine, each a square and a player id. */
export function parseGridGuesses(raw: unknown): GridGuess[] {
  if (!Array.isArray(raw) || raw.length > GRID_GUESSES) throw new HttpError(400, "Bad guesses.");
  return raw.map((g) => {
    const { row, col, playerId } = (g ?? {}) as Record<string, unknown>;
    if (!isIndex(row) || !isIndex(col) || !Number.isInteger(playerId)) throw new HttpError(400, "Bad guesses.");
    return { row: row as number, col: col as number, playerId: playerId as number };
  });
}

/** The day's grid, rated: all nine squares wins, seven or eight draws. */
export async function rateGrid(
  db: SupabaseClient,
  userId: string,
  day: string,
  guesses: GridGuess[],
): Promise<{ filled: number; rating: DailyRating }> {
  const { filled } = playGrid(makeGrid(dailyGridSeed(day)), guesses);
  const right = filled.flat().filter((x) => x !== null).length;
  const rating = await rateDailyPuzzle(db, userId, "starting-grid", day, {
    picks: guesses.map((g) => g.playerId),
    score: right,
    result: gridResult(right, GRID_SIZE * GRID_SIZE),
  });
  return { filled: right, rating };
}

/** Checks a body's Connections guesses: each four player ids, and no more than a game can hold. */
export function parseConnectionGuesses(raw: unknown): number[][] {
  if (!Array.isArray(raw) || raw.length > 4 + CONNECTION_MISTAKES * 2) throw new HttpError(400, "Bad guesses.");
  return raw.map((g) => {
    if (!Array.isArray(g) || g.length !== 4 || !g.every((id) => Number.isInteger(id))) {
      throw new HttpError(400, "Bad guesses.");
    }
    return g as number[];
  });
}

/** The day's Connections, rated once it's over: solved with 0-1 mistakes wins, solved with more draws. */
export async function rateConnections(
  db: SupabaseClient,
  userId: string,
  day: string,
  guesses: number[][],
): Promise<{ won: boolean; mistakes: number; rating: DailyRating }> {
  const play = playConnections(makeConnections(dailyConnectionsSeed(day)), guesses);
  if (!play.over) throw new HttpError(400, "That puzzle isn't finished.");
  const rating = await rateDailyPuzzle(db, userId, "connections", day, {
    picks: play.tries.flat(),
    score: play.mistakes,
    result: connectionsResult(play.won, play.mistakes),
  });
  return { won: play.won, mistakes: play.mistakes, rating };
}

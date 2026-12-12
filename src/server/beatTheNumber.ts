import "server-only";
/**
 * Power Golf on the server (src/domain/modes/beatTheNumber.ts): a
 * player's one try at today's puzzle, replayed here from the picks (the
 * browser's result isn't trusted) and kept for the day's board; and a try at
 * a practice puzzle, replayed the same way and rated (not on any board).
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { dailyBeatId, makeBeatPuzzle, playBeat } from "@/domain/modes/beatTheNumber";
import { beatResult } from "@/domain/modes/dailyRatings";
import { HttpError } from "./apiServer";
import { rateDailyPuzzle, ratePracticePuzzle, type DailyRating } from "./dailyRatings";
import { isDailyPuzzleId, isPuzzleId } from "@/domain/modes/puzzleIds";

export interface BeatRecord {
  won: boolean;
  cost: number;
  par: number;
  seriesResult: string;
  /** False when the player had already played today: the first try is the one kept. */
  counted: boolean;
  /** The day's puzzle as a rated game: at or under par wins, up to 3 over draws (null if rating failed). */
  rating: DailyRating | null;
}

/** Plays the picks against today's puzzle and keeps the first try. */
export async function recordBeat(
  db: SupabaseClient,
  userId: string,
  day: string,
  picks: number[],
): Promise<BeatRecord> {
  const puzzle = makeBeatPuzzle(dailyBeatId(day));
  const result = playBeat(puzzle, picks);
  if (!result) throw new HttpError(400, "Pick five different players from the puzzle.");
  const { userWins, cpuWins } = result.series;
  const seriesResult = `${Math.max(userWins, cpuWins)}-${Math.min(userWins, cpuWins)}`;
  const { data, error } = await db
    .from("beat_number_results")
    .upsert(
      { day, user_id: userId, picks, cost: result.cost, won: result.won, series_result: seriesResult, par: puzzle.par },
      { onConflict: "day,user_id", ignoreDuplicates: true },
    )
    .select("day");
  if (error) throw new Error(`beat_number_results: ${error.message}`);
  const counted = (data ?? []).length > 0;
  // The try is kept whatever happens to the rating, so a rating failure is logged, not thrown.
  const rating = await rateDailyPuzzle(db, userId, "beat-the-number", day, {
    picks,
    score: result.cost,
    result: beatResult(result.won, result.toPar),
  }).catch((err: unknown) => {
    console.warn("[beat-the-number] couldn't rate the try:", err);
    return null;
  });
  return { won: result.won, cost: result.cost, par: puzzle.par, seriesResult, counted, rating };
}

/** Plays the picks against a practice puzzle and rates the first try at it. */
export async function recordBeatPractice(
  db: SupabaseClient,
  userId: string,
  puzzleId: string,
  picks: number[],
  today: string,
): Promise<BeatRecord> {
  if (!isPuzzleId(puzzleId, today) || isDailyPuzzleId(puzzleId))
    throw new HttpError(400, "That isn't a practice puzzle.");
  const puzzle = makeBeatPuzzle(puzzleId);
  const result = playBeat(puzzle, picks);
  if (!result) throw new HttpError(400, "Pick five different players from the puzzle.");
  const { userWins, cpuWins } = result.series;
  const seriesResult = `${Math.max(userWins, cpuWins)}-${Math.min(userWins, cpuWins)}`;
  // The try is answered whatever happens to the rating, so a rating failure is logged, not thrown.
  const rating = await ratePracticePuzzle(db, userId, "beat-the-number", puzzleId, {
    picks,
    score: result.cost,
    result: beatResult(result.won, result.toPar),
  }).catch((err: unknown) => {
    console.warn("[beat-the-number] couldn't rate the practice try:", err);
    return null;
  });
  return { won: result.won, cost: result.cost, par: puzzle.par, seriesResult, counted: rating?.rated ?? false, rating };
}

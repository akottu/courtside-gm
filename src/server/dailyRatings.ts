import "server-only";
/**
 * Rating a first try at a daily puzzle (src/domain/modes/dailyRatings.ts):
 * the player's rating in that puzzle and the day's puzzle rating move
 * together, once, through record_rated_puzzle.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { DAILY_PUZZLE_START, dailyRatedId, type DailyRatedFormat } from "@/domain/modes/dailyRatings";
import { PUZZLE_K, puzzleRatingChange, type PuzzleResult } from "@/domain/modes/perfectPuzzles";
import { kFor, RATING_START } from "@/domain/pvp/rating";

export interface DailyRating {
  /** False when the player already had a rated try at this day's puzzle (nothing moved). */
  rated: boolean;
  result: PuzzleResult;
  rating: number;
  change: number;
  puzzleRating: number;
}

/** Rates a try at a day's puzzle: the first one counts, later ones say what the rating is. */
export async function rateDailyPuzzle(
  db: SupabaseClient,
  userId: string,
  format: DailyRatedFormat,
  day: string,
  { picks = [], score, result }: { picks?: number[]; score: number; result: PuzzleResult },
): Promise<DailyRating> {
  const puzzleId = dailyRatedId(format, day);
  const [{ data: mine, error }, { data: puzzle, error: puzzleError }] = await Promise.all([
    db.from("ratings").select("rating, wins, losses").eq("user_id", userId).eq("format", format).maybeSingle(),
    db.from("puzzle_ratings").select("rating").eq("puzzle_id", puzzleId).maybeSingle(),
  ]);
  if (error) throw new Error(`ratings: ${error.message}`);
  if (puzzleError) throw new Error(`puzzle_ratings: ${puzzleError.message}`);
  const rating = (mine?.rating as number | undefined) ?? RATING_START;
  const games = ((mine?.wins as number | undefined) ?? 0) + ((mine?.losses as number | undefined) ?? 0);
  const puzzleBefore = (puzzle?.rating as number | undefined) ?? DAILY_PUZZLE_START;
  const change = puzzleRatingChange(rating, puzzleBefore, result, kFor(games));
  const puzzleChange = -puzzleRatingChange(rating, puzzleBefore, result, PUZZLE_K);
  const { data: rated, error: rpcError } = await db.rpc("record_rated_puzzle", {
    p_format: format,
    p_user: userId,
    p_puzzle: puzzleId,
    p_picks: picks,
    p_score: score,
    p_result: result,
    p_rating_before: rating,
    p_change: change,
    p_puzzle_start: puzzleBefore,
    p_puzzle_before: puzzleBefore,
    p_puzzle_change: puzzleChange,
  });
  if (rpcError) throw new Error(`record_rated_puzzle: ${rpcError.message}`);
  return rated
    ? { rated: true, result, rating: rating + change, change, puzzleRating: puzzleBefore }
    : { rated: false, result, rating, change: 0, puzzleRating: puzzleBefore };
}

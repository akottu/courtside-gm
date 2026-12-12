import "server-only";
/**
 * Rating a first try at a solo puzzle (src/domain/modes/dailyRatings.ts): the
 * player's rating in that puzzle and the puzzle's own rating move together,
 * once, through record_rated_puzzle. The day's puzzle and practice ones alike.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { DAILY_PUZZLE_START, dailyRatedId, practiceRatedId, type DailyRatedFormat } from "@/domain/modes/dailyRatings";
import { PUZZLE_K, puzzleRatingChange, type PuzzleResult } from "@/domain/modes/perfectPuzzles";
import { kFor, RATING_START } from "@/domain/pvp/rating";
import { rewardPuzzle } from "./rewards";

export interface DailyRating {
  /** False when the player already had a rated try at this puzzle (nothing moved). */
  rated: boolean;
  result: PuzzleResult;
  rating: number;
  change: number;
  puzzleRating: number;
  /** Coins this try earned (the first try at the day's puzzle only; practice puzzles pay none). */
  coins?: number;
}

type PuzzleTry = { picks?: number[]; score: number; result: PuzzleResult };

/** Rates a try at a day's puzzle: the first one counts (and pays coins), later ones say what the rating is. */
export function rateDailyPuzzle(
  db: SupabaseClient,
  userId: string,
  format: DailyRatedFormat,
  day: string,
  t: PuzzleTry,
): Promise<DailyRating> {
  return ratePuzzle(db, userId, format, dailyRatedId(format, day), t, true);
}

/**
 * Rates a try at a practice puzzle (or an endless Higher or Lower run, by its
 * seed): the first try at each counts toward the same rating as the day's
 * puzzles. No coins, so practice can't be farmed for them.
 */
export function ratePracticePuzzle(
  db: SupabaseClient,
  userId: string,
  format: DailyRatedFormat,
  practiceId: string,
  t: PuzzleTry,
): Promise<DailyRating> {
  return ratePuzzle(db, userId, format, practiceRatedId(format, practiceId), t, false);
}

async function ratePuzzle(
  db: SupabaseClient,
  userId: string,
  format: DailyRatedFormat,
  puzzleId: string,
  { picks = [], score, result }: PuzzleTry,
  pays: boolean,
): Promise<DailyRating> {
  // The ratings row keeps only wins and losses; draws count as games too, so they're
  // counted from the player's rated tries at this puzzle ("<format>:<day>").
  const [{ data: mine, error }, { data: puzzle, error: puzzleError }, drawn] = await Promise.all([
    db.from("ratings").select("rating, wins, losses").eq("user_id", userId).eq("format", format).maybeSingle(),
    db.from("puzzle_ratings").select("rating").eq("puzzle_id", puzzleId).maybeSingle(),
    db
      .from("puzzle_attempts")
      .select("puzzle_id", { count: "exact", head: true })
      .eq("user_id", userId)
      .eq("result", 0.5)
      .like("puzzle_id", `${format}:%`),
  ]);
  if (error) throw new Error(`ratings: ${error.message}`);
  if (puzzleError) throw new Error(`puzzle_ratings: ${puzzleError.message}`);
  if (drawn.error) throw new Error(`puzzle_attempts: ${drawn.error.message}`);
  const rating = (mine?.rating as number | undefined) ?? RATING_START;
  const games =
    ((mine?.wins as number | undefined) ?? 0) + ((mine?.losses as number | undefined) ?? 0) + (drawn.count ?? 0);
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
    ? {
        rated: true,
        result,
        rating: rating + change,
        change,
        puzzleRating: puzzleBefore,
        ...(pays ? { coins: await rewardPuzzle(db, userId, puzzleId, result) } : {}),
      }
    : { rated: false, result, rating, change: 0, puzzleRating: puzzleBefore };
}

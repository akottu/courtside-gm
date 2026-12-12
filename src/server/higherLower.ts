import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { dailyRunSeed, isRunSeed, replayRun, type Guess } from "@/domain/modes/higherLower";
import { higherLowerResult } from "@/domain/modes/dailyRatings";
import { currentDay } from "@/domain/progression/missions";
import { HttpError } from "./apiServer";
import { rateDailyPuzzle, ratePracticePuzzle, type DailyRating } from "./dailyRatings";

export interface RunOutcome {
  streak: number;
  /** False for a second try at the day's run: only the first counts. */
  counted: boolean;
  /** The caller's longest saved run (an uncounted retry doesn't count). */
  best: number;
  /** The run as a rated game (10+ wins, 5 to 9 draws): the day's run, or an endless one (no coins). */
  rating?: DailyRating;
}

/**
 * Records a finished Higher or Lower run, scored here by replaying the guesses
 * against the seed's run. A day's run counts once a player; endless runs all
 * count. Both are rated (the first finish of each run).
 */
export async function recordRun(
  db: SupabaseClient,
  userId: string,
  seed: string,
  guesses: Guess[],
): Promise<RunOutcome> {
  if (!isRunSeed(seed)) throw new HttpError(400, "That isn't a run.");
  const day = currentDay();
  const daily = !seed.startsWith("hl-x-");
  if (daily && seed !== dailyRunSeed(day)) throw new HttpError(400, "That's not today's run.");
  const replay = replayRun(seed, guesses);
  if (!replay) throw new HttpError(400, "Those guesses aren't a finished run.");
  const { error } = await db
    .from("higher_lower_runs")
    .insert({ user_id: userId, daily, day, seed, streak: replay.streak });
  const counted = !error;
  if (error && error.code !== "23505") throw new Error(`higher_lower_runs: ${error.message}`);
  const { data: top, error: bestError } = await db
    .from("higher_lower_runs")
    .select("streak")
    .eq("user_id", userId)
    .order("streak", { ascending: false })
    .limit(1);
  if (bestError) throw new Error(`higher_lower_runs: ${bestError.message}`);
  // The best counts saved runs only: an uncounted retry at the day's run never raises it.
  const best = Math.max(counted ? replay.streak : 0, (top?.[0]?.streak as number) ?? 0);
  // The run is kept whatever happens to the rating, so a rating failure is logged, not thrown.
  // An endless run is rated by its seed, its first finish only, and pays no coins.
  const t = { score: replay.streak, result: higherLowerResult(replay.streak) };
  const rating = await (
    daily
      ? rateDailyPuzzle(db, userId, "higher-lower", day, t)
      : ratePracticePuzzle(db, userId, "higher-lower", seed, t)
  ).catch((err: unknown) => {
    console.warn("[higher-lower] couldn't rate the run:", err);
    return null;
  });
  return { streak: replay.streak, counted, best, ...(rating ? { rating } : {}) };
}

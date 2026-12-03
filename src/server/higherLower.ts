import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { dailyRunSeed, isRunSeed, replayRun, type Guess } from "@/domain/modes/higherLower";
import { currentDay } from "@/domain/progression/missions";
import { HttpError } from "./apiServer";

export interface RunOutcome {
  streak: number;
  /** False for a second try at the day's run: only the first counts. */
  counted: boolean;
  best: number;
}

/**
 * Records a finished Higher or Lower run, scored here by replaying the guesses
 * against the seed's run. A day's run counts once a player; endless runs all count.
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
  return { streak: replay.streak, counted, best: Math.max(replay.streak, (top?.[0]?.streak as number) ?? 0) };
}

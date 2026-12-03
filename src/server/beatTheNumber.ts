import "server-only";
/**
 * Beat the Number on the server (src/domain/modes/beatTheNumber.ts): a
 * player's one try at today's puzzle, replayed here from the picks (the
 * browser's result isn't trusted) and kept for the day's board.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { dailyBeatId, makeBeatPuzzle, playBeat } from "@/domain/modes/beatTheNumber";
import { HttpError } from "./apiServer";

export interface BeatRecord {
  won: boolean;
  cost: number;
  par: number;
  seriesResult: string;
  /** False when the player had already played today: the first try is the one kept. */
  counted: boolean;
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
  return { won: result.won, cost: result.cost, par: puzzle.par, seriesResult, counted: (data ?? []).length > 0 };
}

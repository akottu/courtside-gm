import "server-only";
/**
 * Rescue Job on the server (src/domain/modes/rescueJob.ts): a player's one
 * try at today's rescue, replayed here from their bids (the browser's result
 * isn't trusted) and kept for the day's board.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { rescueResult } from "@/domain/modes/dailyRatings";
import { dailyPuzzleId } from "@/domain/modes/puzzleIds";
import {
  makeRescuePuzzle,
  rescueReplay,
  rescueSeries,
  rescueTeamScore,
  type RescueMove,
} from "@/domain/modes/rescueJob";
import { HttpError } from "./apiServer";
import { rateDailyPuzzle, type DailyRating } from "./dailyRatings";

export interface RescueRecord {
  won: boolean;
  seriesResult: string;
  teamScore: number;
  cpuScore: number;
  /** False when the player had already played today: the first try is the one kept. */
  counted: boolean;
  /** The day's rescue as a rated game: win the series and you win (null if rating failed). */
  rating: DailyRating | null;
}

/** Replays the bids against today's rescue and keeps the first try. */
export async function recordRescue(
  db: SupabaseClient,
  userId: string,
  day: string,
  moves: RescueMove[],
): Promise<RescueRecord> {
  const puzzle = makeRescuePuzzle(dailyPuzzleId(day));
  const final = rescueReplay(puzzle, moves);
  if (!final) throw new HttpError(400, "Those bids don't finish today's draft.");
  const series = rescueSeries(puzzle, final);
  const won = series.winner === "user";
  const seriesResult = `${Math.max(series.userWins, series.cpuWins)}-${Math.min(series.userWins, series.cpuWins)}`;
  const teamScore = rescueTeamScore(final.userRoster, puzzle.pool);
  const cpuScore = rescueTeamScore(final.cpuRoster, puzzle.pool);
  const { data, error } = await db
    .from("rescue_job_results")
    .upsert(
      {
        day,
        user_id: userId,
        moves,
        won,
        series_result: seriesResult,
        team_score: teamScore,
        cpu_score: cpuScore,
      },
      { onConflict: "day,user_id", ignoreDuplicates: true },
    )
    .select("day");
  if (error) throw new Error(`rescue_job_results: ${error.message}`);
  const counted = (data ?? []).length > 0;
  // The try is kept whatever happens to the rating, so a rating failure is logged, not thrown.
  const rating = await rateDailyPuzzle(db, userId, "rescue-job", day, {
    picks: final.userRoster.flatMap((e) => (e ? [e.player.id] : [])),
    score: teamScore,
    result: rescueResult(won),
  }).catch((err: unknown) => {
    console.warn("[rescue-job] couldn't rate the try:", err);
    return null;
  });
  return { won, seriesResult, teamScore, cpuScore, counted, rating };
}

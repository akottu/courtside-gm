/** Rescue Job: sending today's try (/api/rescue-job) and reading a day's board. */
import type { SupabaseClient } from "@supabase/supabase-js";
import type { RatedOutcome } from "./dailyRatings";
import { postAsUser } from "./getAccessToken";

export interface RescueBoardRow {
  user_id: string;
  display_name: string;
  avatar_url: string | null;
  won: boolean;
  series_result: string;
  team_score: number;
  created_at: string;
}

export interface RescueSent {
  won: boolean;
  seriesResult: string;
  teamScore: number;
  cpuScore: number;
  counted: boolean;
  rating: RatedOutcome | null;
}

/** Today's try: the server replays the bids and keeps the first. */
export function submitRescue(
  day: string,
  moves: number[],
): Promise<({ ok: true } & RescueSent) | { ok: false; error: string }> {
  return postAsUser<RescueSent>("/api/rescue-job", { day, moves });
}

/** A day's board: the rescues that won, best team first, then the ones that sank. */
export async function fetchRescueBoard(
  client: SupabaseClient,
  day: string,
): Promise<{ ok: true; rows: RescueBoardRow[] } | { ok: false; error: string }> {
  const { data, error } = await client.rpc("get_rescue_job_board", { p_day: day, p_limit: 50 });
  if (error) return { ok: false, error: error.message };
  return { ok: true, rows: (data ?? []) as RescueBoardRow[] };
}

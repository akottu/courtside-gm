/** Beat the Number: sending today's try (/api/beat-the-number) and reading a day's board. */
import type { SupabaseClient } from "@supabase/supabase-js";
import type { RatedOutcome } from "./dailyRatings";
import { postAsUser } from "./getAccessToken";

export interface BeatBoardRow {
  user_id: string;
  display_name: string;
  avatar_url: string | null;
  cost: number;
  won: boolean;
  series_result: string;
  par: number;
  created_at: string;
}

export type BeatSubmitResult =
  | {
      ok: true;
      won: boolean;
      cost: number;
      par: number;
      seriesResult: string;
      counted: boolean;
      rating: RatedOutcome | null;
    }
  | { ok: false; error: string };

/** Today's try: the server replays the picks and keeps the first. */
export function submitBeat(day: string, picks: number[]): Promise<BeatSubmitResult> {
  return postAsUser<{
    won: boolean;
    cost: number;
    par: number;
    seriesResult: string;
    counted: boolean;
    rating: RatedOutcome | null;
  }>("/api/beat-the-number", { day, picks });
}

/** A day's board: winners by least spent, then the losses. */
export async function fetchBeatBoard(
  client: SupabaseClient,
  day: string,
): Promise<{ ok: true; rows: BeatBoardRow[] } | { ok: false; error: string }> {
  const { data, error } = await client.rpc("get_beat_number_board", { p_day: day, p_limit: 50 });
  if (error) return { ok: false, error: error.message };
  return { ok: true, rows: (data ?? []) as BeatBoardRow[] };
}

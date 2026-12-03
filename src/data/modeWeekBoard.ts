/**
 * Mode of the Week reads: a week's board (get_mode_week_leaderboard, open to
 * everyone; the server pays from it too) and the player's own try that day.
 */
import type { SupabaseClient } from "@supabase/supabase-js";

export interface ModeWeekRow {
  user_id: string;
  display_name: string;
  avatar_url: string | null;
  series_result: string;
  user_won: boolean;
  margin: number;
  team_rating: number;
  cpu_rating: number;
  played_at: string;
  gm_title: string | null;
  /** The pool of their best day. */
  category: string;
  /** How many days they've played this week. */
  days: number;
}

/** A week's ranked tries, best first. */
export async function fetchModeWeekStandings(
  client: SupabaseClient,
  week: string,
  limit = 50,
): Promise<{ ok: true; rows: ModeWeekRow[] } | { ok: false; error: string }> {
  const { data, error } = await client.rpc("get_mode_week_leaderboard", { p_week: week, p_limit: limit });
  if (error) return { ok: false, error: error.message };
  const rows = ((data ?? []) as ModeWeekRow[]).map((r) => ({
    ...r,
    margin: Number(r.margin),
    team_rating: Number(r.team_rating),
    cpu_rating: Number(r.cpu_rating),
    days: Number(r.days),
  }));
  return { ok: true, rows };
}

/** The player's try on a day of the week: none, started (no game saved), or played. */
export async function fetchMyModeWeek(
  client: SupabaseClient,
  week: string,
  day: string,
  userId: string,
): Promise<{ ok: true; status: "none" | "started" | "played" } | { ok: false; error: string }> {
  const { data, error } = await client
    .from("mode_week_entries")
    .select("game_id")
    .eq("week", week)
    .eq("day", day)
    .eq("user_id", userId)
    .maybeSingle();
  if (error) return { ok: false, error: error.message };
  return { ok: true, status: !data ? "none" : data.game_id ? "played" : "started" };
}

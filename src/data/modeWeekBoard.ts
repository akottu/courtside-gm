/**
 * Weekly Mode reads: a day's board (get_mode_week_day_leaderboard: weeks from
 * 2026-12-31 rank and pay each day), an older week's board of best days
 * (get_mode_week_leaderboard), both open to everyone and paid from by the
 * server, and the player's own try that day.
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
  /** The pool of their best day (of that day, on a day's board). */
  category: string;
  /** How many days they've played this week (1 on a day's board). */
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
  return { ok: true, rows: ((data ?? []) as ModeWeekRow[]).map(numbers) };
}

/** PostgREST sends numerics as strings. */
const numbers = (r: ModeWeekRow): ModeWeekRow => ({
  ...r,
  margin: Number(r.margin),
  team_rating: Number(r.team_rating),
  cpu_rating: Number(r.cpu_rating),
  days: Number(r.days),
});

/** A day's ranked tries, best first (one per player). */
export async function fetchModeWeekDayStandings(
  client: SupabaseClient,
  day: string,
  limit = 50,
): Promise<{ ok: true; rows: ModeWeekRow[] } | { ok: false; error: string }> {
  const { data, error } = await client.rpc("get_mode_week_day_leaderboard", { p_day: day, p_limit: limit });
  if (error) return { ok: false, error: error.message };
  return { ok: true, rows: ((data ?? []) as ModeWeekRow[]).map(numbers) };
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
    .eq("user_id", userId);
  if (error) return { ok: false, error: error.message };
  const tries = data ?? [];
  return {
    ok: true,
    status: tries.length === 0 ? "none" : tries.some((t) => t.game_id !== null) ? "played" : "started",
  };
}

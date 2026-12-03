import "server-only";
/**
 * Mode of the Week on the server (src/domain/progression/modeOfTheWeek.ts):
 * opening a player's one ranked try, linking the game it becomes, and paying
 * the board when the week closes.
 *
 * A try is opened when the player starts the day's draft. The first start of
 * the day gets a token; any later start that day (a replay, or the same draft
 * reloaded) gets none, so only the first draft can be saved as the ranked one.
 * The board keeps each player's best day.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { MODE_WEEK_PRIZES } from "@/domain/progression/coins";
import {
  countsForDay,
  currentModeWeek,
  dayInWeek,
  easternDay,
  modeWeekById,
  modeWeekDay,
  previousModeWeek,
} from "@/domain/progression/modeOfTheWeek";
import { fetchModeWeekStandings } from "@/data/modeWeekBoard";
import { HttpError } from "./apiServer";
import { notify } from "./notify";

export type ModeWeekStart = { ranked: true; token: string } | { ranked: false; played: boolean };

/** Opens the player's try at today's draft: a token the first time today, none after. */
export async function startModeWeek(
  db: SupabaseClient,
  userId: string,
  weekId: string,
  now: Date,
): Promise<ModeWeekStart> {
  if (currentModeWeek(now).id !== weekId) throw new HttpError(409, "That week is over. Here's this week's.");
  const day = easternDay(now);
  const { data, error } = await db
    .from("mode_week_entries")
    .upsert({ week: weekId, day, user_id: userId }, { onConflict: "week,day,user_id", ignoreDuplicates: true })
    .select("token");
  if (error) throw new Error(`mode_week_entries: ${error.message}`);
  if (data && data.length > 0) return { ranked: true, token: data[0].token as string };
  const { data: entry, error: readError } = await db
    .from("mode_week_entries")
    .select("game_id")
    .eq("week", weekId)
    .eq("day", day)
    .eq("user_id", userId)
    .single();
  if (readError) throw new Error(`mode_week_entries: ${readError.message}`);
  return { ranked: false, played: entry.game_id !== null };
}

/**
 * Links a saved game to the try whose token it carries, if it's a fair try:
 * the player's own game, in the week's mode and that day's pool, saved after
 * the try opened, and the try has no game yet. True when it now counts.
 */
export async function linkModeWeekGame(
  db: SupabaseClient,
  userId: string,
  gameId: string,
  token: string,
): Promise<boolean> {
  const { data: entry } = await db
    .from("mode_week_entries")
    .select("week, day, started_at, game_id")
    .eq("token", token)
    .eq("user_id", userId)
    .maybeSingle();
  if (!entry || entry.game_id) return false;
  const week = modeWeekById(entry.week as string);
  if (!week || !dayInWeek(week, entry.day as string)) return false;
  const run = modeWeekDay(week, entry.day as string);
  const { data: game } = await db
    .from("games")
    .select("mode, category, played_at")
    .eq("id", gameId)
    .eq("user_id", userId)
    .maybeSingle();
  if (!game || !countsForDay(run, game, entry.started_at as string)) return false;
  const { data: linked, error } = await db
    .from("mode_week_entries")
    .update({ game_id: gameId })
    .eq("token", token)
    .is("game_id", null)
    .select("week");
  if (error) throw new Error(`mode_week_entries: ${error.message}`);
  return (linked ?? []).length > 0;
}

const ordinal = (n: number) => ["1st", "2nd", "3rd", "4th", "5th"][n - 1] ?? `${n}th`;

/** Pays last week's board once it has closed (each prize once: one coin_awards row per place). */
export async function payModeWeek(db: SupabaseClient, now: Date): Promise<string[]> {
  const week = previousModeWeek(now);
  if (week.endsAt.getTime() > now.getTime()) return [];
  const { count } = await db
    .from("coin_awards")
    .select("user_id", { count: "exact", head: true })
    .eq("source", "mode_week_place")
    .eq("ref", week.id);
  if ((count ?? 0) > 0) return [];
  const result = await fetchModeWeekStandings(db, week.id, MODE_WEEK_PRIZES.length);
  if (!result.ok) return [`mode week ${week.id}: ${result.error}`];
  const log: string[] = [];
  for (let i = 0; i < result.rows.length; i++) {
    const row = result.rows[i];
    const amount = MODE_WEEK_PRIZES[i];
    const { error } = await db.from("coin_awards").insert({
      user_id: row.user_id,
      source: "mode_week_place",
      ref: week.id,
      amount,
      day: now.toISOString().slice(0, 10),
    });
    if (error) {
      if (error.code === "23505") continue; // paid already
      throw new Error(`coin ledger: ${error.message}`);
    }
    const { error: rpcError } = await db.rpc("award_coins_server", { uid: row.user_id, amount });
    if (rpcError) throw new Error(`award_coins_server: ${rpcError.message}`);
    notify(
      row.user_id,
      "coins",
      `${ordinal(i + 1)} in last week's Mode of the Week: +${amount} coins`,
      `${row.series_result} with a ${row.team_rating.toFixed(1)} team.`,
      "/profile",
    );
    log.push(`mode week ${week.id}: ${ordinal(i + 1)} ${row.display_name} +${amount}`);
  }
  return log;
}

import "server-only";
/**
 * The Weekly Mode on the server (src/domain/progression/modeOfTheWeek.ts):
 * opening a player's try, linking the game it becomes, and paying
 * the boards: each day's the next morning (weeks from MODE_WEEK_DAILY_FROM),
 * or an older week's board of best days when that week closed.
 *
 * A try is opened each time the player starts the day's draft, up to
 * MODE_WEEK_TRIES_PER_DAY a day: each gets a one-time token, and the game saved
 * with it goes on that day's board, which keeps each player's best try.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { DAILY_PRIZES, MODE_WEEK_PRIZES } from "@/domain/progression/coins";
import {
  countsForDay,
  currentModeWeek,
  MODE_WEEK_TRIES_PER_DAY,
  dayBefore,
  dayEndsAt,
  dayInWeek,
  easternDay,
  modeWeekById,
  modeWeekDay,
  modeWeekOfDay,
  paysDaily,
  previousModeWeek,
  type ModeWeek,
} from "@/domain/progression/modeOfTheWeek";
import { fetchModeWeekDayStandings, fetchModeWeekStandings, type ModeWeekRow } from "@/data/modeWeekBoard";
import { HttpError } from "./apiServer";
import { notify } from "./notify";

export type ModeWeekStart = { ranked: true; token: string } | { ranked: false; played: boolean };

/** Opens a try at today's draft: a token for each start, until the day's tries run out. */
export async function startModeWeek(
  db: SupabaseClient,
  userId: string,
  weekId: string,
  now: Date,
): Promise<ModeWeekStart> {
  if (currentModeWeek(now).id !== weekId) throw new HttpError(409, "That week is over. Here's this week's.");
  const day = easternDay(now);
  const { data: had, error: readError } = await db
    .from("mode_week_entries")
    .select("game_id")
    .eq("day", day)
    .eq("user_id", userId)
    .limit(MODE_WEEK_TRIES_PER_DAY);
  if (readError) throw new Error(`mode_week_entries: ${readError.message}`);
  if ((had ?? []).length >= MODE_WEEK_TRIES_PER_DAY)
    return { ranked: false, played: (had ?? []).some((t) => t.game_id !== null) };
  const { data, error } = await db
    .from("mode_week_entries")
    .insert({ week: weekId, day, user_id: userId })
    .select("token")
    .single();
  if (error || !data) throw new Error(`mode_week_entries: ${error?.message ?? "not opened"}`);
  return { ranked: true, token: data.token as string };
}

/**
 * Links a saved game to the try whose token it carries, if it's a fair try:
 * the player's own game, in the week's mode and that day's pool, saved after
 * the try opened. A token that already has its game opens another try for this one (a replay from the same page,
 * weeks that pay each day); before, a try held one game. True when it now counts.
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
  if (!entry) return false;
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
  if (entry.game_id) return paysDaily(week.id) ? anotherTry(db, userId, gameId, entry) : false;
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

/**
 * A game saved on a token that already has one (a replay from the same page): a try of its own, while the day
 * has tries left, unless this game is already on the board.
 */
async function anotherTry(
  db: SupabaseClient,
  userId: string,
  gameId: string,
  entry: { week: string; day: string; started_at: string },
): Promise<boolean> {
  const { data: tries, error: readError } = await db
    .from("mode_week_entries")
    .select("game_id")
    .eq("day", entry.day)
    .eq("user_id", userId)
    .limit(MODE_WEEK_TRIES_PER_DAY);
  if (readError) throw new Error(`mode_week_entries: ${readError.message}`);
  const had = tries ?? [];
  if (had.length >= MODE_WEEK_TRIES_PER_DAY || had.some((t) => t.game_id === gameId)) return false;
  const { error } = await db.from("mode_week_entries").insert({
    week: entry.week,
    day: entry.day,
    user_id: userId,
    started_at: entry.started_at,
    game_id: gameId,
  });
  if (error) throw new Error(`mode_week_entries: ${error.message}`);
  return true;
}

/** A try finished up to this long after midnight still counts for its day (countsForDay), so its board waits. */
const DAY_GRACE_MS = 6 * 3_600_000;

/**
 * The Weekly Mode's payouts due at `now`: yesterday's board once its last tries are in (weeks that pay each day),
 * and last week's board of best days once it closed (weeks before MODE_WEEK_DAILY_FROM). Each prize once.
 */
export async function payModeWeek(db: SupabaseClient, now: Date): Promise<string[]> {
  const log: string[] = [];
  const week = previousModeWeek(now);
  if (!paysDaily(week.id) && week.endsAt.getTime() <= now.getTime()) log.push(...(await payWeekBoard(db, week, now)));
  const yesterday = dayBefore(easternDay(now));
  if (paysDaily(modeWeekOfDay(yesterday).id) && dayEndsAt(yesterday).getTime() + DAY_GRACE_MS <= now.getTime())
    log.push(...(await payDayBoard(db, yesterday, now)));
  return log;
}

/** Whether a board's prizes have gone out already (ref: the week's id, or the day). */
async function paidAlready(db: SupabaseClient, ref: string): Promise<boolean> {
  const { count } = await db
    .from("coin_awards")
    .select("user_id", { count: "exact", head: true })
    .eq("source", "mode_week_place")
    .eq("ref", ref);
  return (count ?? 0) > 0;
}

/** Pays a day's board: the Daily Draft's prizes to its top 5. */
async function payDayBoard(db: SupabaseClient, day: string, now: Date): Promise<string[]> {
  if (await paidAlready(db, day)) return [];
  const result = await fetchModeWeekDayStandings(db, day, DAILY_PRIZES.length);
  if (!result.ok) return [`weekly mode ${day}: ${result.error}`];
  return payPlaces(db, result.rows, DAILY_PRIZES, day, now, "yesterday's Weekly Mode", `weekly mode ${day}`);
}

/** Pays an older week's board of best days, when the week has closed. */
async function payWeekBoard(db: SupabaseClient, week: ModeWeek, now: Date): Promise<string[]> {
  if (await paidAlready(db, week.id)) return [];
  const result = await fetchModeWeekStandings(db, week.id, MODE_WEEK_PRIZES.length);
  if (!result.ok) return [`mode week ${week.id}: ${result.error}`];
  return payPlaces(db, result.rows, MODE_WEEK_PRIZES, week.id, now, "last week's Weekly Mode", `mode week ${week.id}`);
}

/** Pays a board's places, 1st to 5th: a coin_awards row each (once), the coins, and a notification. */
async function payPlaces(
  db: SupabaseClient,
  rows: ModeWeekRow[],
  prizes: readonly number[],
  ref: string,
  now: Date,
  where: string,
  logAs: string,
): Promise<string[]> {
  const log: string[] = [];
  for (let i = 0; i < rows.length && i < prizes.length; i++) {
    const row = rows[i];
    const amount = prizes[i];
    const { error } = await db.from("coin_awards").insert({
      user_id: row.user_id,
      source: "mode_week_place",
      ref,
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
      `${ordinal(i + 1)} in ${where}: +${amount.toLocaleString("en-US")} coins`,
      `${row.series_result} with a ${row.team_rating.toFixed(1)} team.`,
      "/profile",
    );
    log.push(`${logAs}: ${ordinal(i + 1)} ${row.display_name} +${amount}`);
  }
  return log;
}

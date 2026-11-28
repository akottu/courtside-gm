import "server-only";
/**
 * Paying the Daily Draft and Weekly Challenge leaderboards when they close.
 *
 * The Daily Draft closes at midnight Eastern; the top 5 (wins only, by team
 * rating) get DAILY_1ST..5TH. The Weekly Challenge closes Sunday midnight
 * Eastern; its top 5 get CHALLENGE_1ST..5TH. Each prize is one coin_awards
 * row (user, source, ref), so a board can only ever be paid once however
 * often this runs. Prizes aren't held to the daily coin cap (they're the
 * point of the board). Places are as the board showed them: an AI GM holding
 * a place takes that place's prize off the table, nobody moves up.
 * (Franchise of the Month pays out in src/server/franchiseServer finishMonth.)
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { previousChallenge } from "@/domain/progression/weeklyChallenge";
import { COINS } from "@/domain/progression/coins";
import { dailyTheme } from "@/domain/progression/dailyThemes";
import { isFiller } from "@/domain/pvp/fillers";
import { fetchChallengeStandings } from "@/data/gameRecords";
import { easternMidnight, loadDailyBoard } from "@/data/homeLoaders";
import { isBot } from "@/domain/pvp/bots";
import { notify } from "./notify";

const DAILY_PRIZES = [COINS.DAILY_1ST, COINS.DAILY_2ND, COINS.DAILY_3RD, COINS.DAILY_4TH, COINS.DAILY_5TH];
const WEEKLY_PRIZES = [
  COINS.CHALLENGE_1ST,
  COINS.CHALLENGE_2ND,
  COINS.CHALLENGE_3RD,
  COINS.CHALLENGE_4TH,
  COINS.CHALLENGE_5TH,
];

const ordinal = (n: number) => ["1st", "2nd", "3rd", "4th", "5th"][n - 1] ?? `${n}th`;

/** Pays one prize once. True when it was paid now (false if already paid or not a person). */
async function pay(db: SupabaseClient, userId: string, source: string, ref: string, amount: number): Promise<boolean> {
  if (amount <= 0 || isFiller(userId) || isBot(userId)) return false;
  const { error } = await db
    .from("coin_awards")
    .insert({ user_id: userId, source, ref, amount, day: new Date().toISOString().slice(0, 10) });
  if (error) {
    if (error.code === "23505") return false; // paid already
    throw new Error(`coin ledger: ${error.message}`);
  }
  const { error: rpcError } = await db.rpc("award_coins_server", { uid: userId, amount });
  if (rpcError) throw new Error(`award_coins_server: ${rpcError.message}`);
  return true;
}

/** Whether a board's prizes have gone out already (a cheap check before working it out again). */
async function paidAlready(db: SupabaseClient, source: string, ref: string): Promise<boolean> {
  const { count } = await db
    .from("coin_awards")
    .select("user_id", { count: "exact", head: true })
    .eq("source", source)
    .eq("ref", ref);
  return (count ?? 0) > 0;
}

/** Yesterday's Daily Draft (the day that ended at the last midnight Eastern). */
export async function payDailyDraft(db: SupabaseClient, now = new Date()): Promise<string[]> {
  const todayStart = easternMidnight(now);
  const yesterdayAt = new Date(todayStart.getTime() - 12 * 3600_000);
  const from = easternMidnight(yesterdayAt);
  const ref = from.toISOString().slice(0, 10);
  if (await paidAlready(db, "daily_place", ref)) return [];
  const { theme } = dailyTheme(yesterdayAt);
  const board = (await loadDailyBoard(db, { themeId: theme.id, from, to: todayStart }, DAILY_PRIZES.length)).slice(
    0,
    DAILY_PRIZES.length,
  );
  const log: string[] = [];
  for (let i = 0; i < board.length; i++) {
    const row = board[i];
    if (await pay(db, row.userId, "daily_place", ref, DAILY_PRIZES[i])) {
      notify(
        row.userId,
        "coins",
        `${ordinal(i + 1)} in yesterday's Daily Draft: +${DAILY_PRIZES[i]} coins`,
        `${theme.name}, team rating ${Number(row.avgRating).toFixed(1)}.`,
        "/profile",
      );
      log.push(`daily ${ref}: ${ordinal(i + 1)} ${row.displayName} +${DAILY_PRIZES[i]}`);
    }
  }
  return log;
}

/** Last week's Weekly Challenge, once the week has closed. */
export async function payWeeklyChallenge(db: SupabaseClient, now = new Date()): Promise<string[]> {
  const week = previousChallenge(now);
  if (week.endsAt.getTime() > now.getTime()) return [];
  if (await paidAlready(db, "weekly_place", week.week)) return [];
  const result = await fetchChallengeStandings(db, week.week);
  if (!result.ok) return [`weekly ${week.week}: ${result.error}`];
  const board = result.rows.slice(0, WEEKLY_PRIZES.length);
  const log: string[] = [];
  for (let i = 0; i < board.length; i++) {
    const row = board[i];
    if (await pay(db, row.user_id, "weekly_place", week.week, WEEKLY_PRIZES[i])) {
      notify(
        row.user_id,
        "coins",
        `${ordinal(i + 1)} in last week's Weekly Challenge: +${WEEKLY_PRIZES[i]} coins`,
        `${row.series_result} with a ${Number(row.team_rating).toFixed(1)} team.`,
        "/profile",
      );
      log.push(`weekly ${week.week}: ${ordinal(i + 1)} ${row.display_name} +${WEEKLY_PRIZES[i]}`);
    }
  }
  return log;
}

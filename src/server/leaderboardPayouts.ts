import "server-only";
/**
 * Paying the Daily Draft and Weekly Challenge leaderboards when they close.
 *
 * The Daily Draft closes at midnight Eastern; the top 5 (wins only, by team
 * rating) get DAILY_1ST..5TH. The Weekly Challenge closes Sunday midnight
 * Eastern; its top 5 get CHALLENGE_1ST..5TH. Each prize is one coin_awards
 * row (user, source, ref), so a board can only ever be paid once however
 * often this runs. Prizes aren't held to the daily coin cap (they're the
 * point of the board). Places are as the board showed them, and AI GMs are
 * paid for theirs like anyone.
 * (Franchise of the Month pays out in src/server/franchiseServer finishMonth.)
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { previousChallenge } from "@/domain/progression/weeklyChallenge";
import { CHALLENGE_PRIZES, COINS, DAILY_PRIZES } from "@/domain/progression/coins";
import { dailyTheme } from "@/domain/progression/dailyThemes";
import { fetchChallengeStandings } from "@/data/gameRecords";
import { easternMidnight, loadDailyBoard, loadFeaturedGm } from "@/data/homeLoaders";
import { isBot } from "@/domain/pvp/bots";
import { loadFeaturedGames } from "@/data/featuredLoaders";
import { featuredWeek } from "@/domain/progression/featuredGames";
import { notify } from "./notify";

const WEEKLY_PRIZES = CHALLENGE_PRIZES;

const ordinal = (n: number) => ["1st", "2nd", "3rd", "4th", "5th"][n - 1] ?? `${n}th`;

/** Pays one prize once. True when it was paid now (false if it was paid already). */
async function pay(db: SupabaseClient, userId: string, source: string, ref: string, amount: number): Promise<boolean> {
  if (amount <= 0) return false;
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
  if (await paidAlready(db, "daily_place", from.toISOString().slice(0, 10))) return [];
  return payDailyBoard(db, yesterdayAt);
}

/**
 * Pays the Daily Draft of the Eastern day containing `at` (anyone not paid
 * for their place yet: each prize is paid once). Also used to pay places
 * that went unpaid before (src/server/botBackpay).
 */
export async function payDailyBoard(
  db: SupabaseClient,
  at: Date,
  /** Back pay: only AI GMs' places (people were paid, or prizes didn't exist yet). */
  { onlyBots = false }: { onlyBots?: boolean } = {},
): Promise<string[]> {
  const from = easternMidnight(at);
  const to = easternMidnight(new Date(from.getTime() + 36 * 3600_000));
  const ref = from.toISOString().slice(0, 10);
  const { theme } = dailyTheme(at);
  const board = (await loadDailyBoard(db, { themeId: theme.id, from, to }, DAILY_PRIZES.length)).slice(
    0,
    DAILY_PRIZES.length,
  );
  const log: string[] = [];
  for (let i = 0; i < board.length; i++) {
    const row = board[i];
    if (onlyBots && !isBot(row.userId)) continue;
    if (await pay(db, row.userId, "daily_place", ref, DAILY_PRIZES[i])) {
      if (!isBot(row.userId))
        notify(
          row.userId,
          "coins",
          `${ordinal(i + 1)} in yesterday's Daily Draft: +${DAILY_PRIZES[i]} coins`,
          `${theme.name}, power ${Number(row.avgRating).toFixed(1)}.`,
          "/profile",
        );
      log.push(`daily ${ref}: ${ordinal(i + 1)} ${row.displayName} +${DAILY_PRIZES[i]}`);
    }
  }
  return log;
}

/**
 * Yesterday's Featured GM (the home page's GM of the Day, by the same rule:
 * src/data/homeLoaders loadFeaturedGm) gets COINS.FEATURED_GM, once.
 */
export async function payFeaturedGm(db: SupabaseClient, now = new Date()): Promise<string[]> {
  const from = easternMidnight(new Date(easternMidnight(now).getTime() - 12 * 3600_000));
  const ref = from.toISOString().slice(0, 10);
  if (await paidAlready(db, "featured_gm", ref)) return [];
  const gm = await loadFeaturedGm(db, now);
  if (!gm) return [];
  if (!(await pay(db, gm.userId, "featured_gm", ref, COINS.FEATURED_GM))) return [];
  if (!isBot(gm.userId))
    notify(
      gm.userId,
      "coins",
      `You're today's Featured GM: +${COINS.FEATURED_GM} coins`,
      `${gm.wins}-${gm.losses} yesterday${gm.wonDaily ? ", and the Daily Draft" : ""}.`,
      "/",
    );
  return [`featured gm ${ref}: ${gm.name} +${COINS.FEATURED_GM}`];
}

const FEATURED_LABEL = { closest: "closest series", upset: "biggest upset", strongest: "strongest teams" } as const;

/**
 * Last week's Featured Games (the home page's, by the same rule: src/data/featuredLoaders loadFeaturedGames): each
 * real person who played one gets COINS.FEATURED_GAME for it, once (ref "<week's Monday>:<kind>").
 */
export async function payFeaturedGames(db: SupabaseClient, now = new Date()): Promise<string[]> {
  const { ref } = featuredWeek(now);
  // The closest series is always picked when there's any game: once it's paid, the week is done.
  if (await paidAlready(db, "featured_game", `${ref}:closest`)) return [];
  const { games } = await loadFeaturedGames(db, now);
  const log: string[] = [];
  for (const g of games) {
    for (const userId of g.people) {
      if (isBot(userId)) continue;
      if (!(await pay(db, userId, "featured_game", `${ref}:${g.kind}`, COINS.FEATURED_GAME))) continue;
      const won = g.winner.userId === userId;
      notify(
        userId,
        "coins",
        `Your game was featured: +${COINS.FEATURED_GAME} coins`,
        `Last week's ${FEATURED_LABEL[g.kind]}: ${g.winner.name} ${won ? "(you) " : ""}beat ${g.loser.name}${won ? "" : " (you)"} ${g.seriesResult}.`,
        `/game/${g.gameId}`,
      );
      log.push(`featured game ${ref} ${g.kind}: ${userId} +${COINS.FEATURED_GAME}`);
    }
  }
  return log;
}

/** Last week's Weekly Challenge, once the week has closed. */
export async function payWeeklyChallenge(db: SupabaseClient, now = new Date()): Promise<string[]> {
  const week = previousChallenge(now);
  if (week.endsAt.getTime() > now.getTime()) return [];
  if (await paidAlready(db, "weekly_place", week.week)) return [];
  return payWeeklyBoard(db, week.week);
}

/** Pays a closed Weekly Challenge's places (anyone not paid yet; also for src/server/botBackpay). */
export async function payWeeklyBoard(
  db: SupabaseClient,
  week: string,
  { onlyBots = false }: { onlyBots?: boolean } = {},
): Promise<string[]> {
  const result = await fetchChallengeStandings(db, week);
  if (!result.ok) return [`weekly ${week}: ${result.error}`];
  const board = result.rows.slice(0, WEEKLY_PRIZES.length);
  const log: string[] = [];
  for (let i = 0; i < board.length; i++) {
    const row = board[i];
    if (onlyBots && !isBot(row.user_id)) continue;
    if (await pay(db, row.user_id, "weekly_place", week, WEEKLY_PRIZES[i])) {
      if (!isBot(row.user_id))
        notify(
          row.user_id,
          "coins",
          `${ordinal(i + 1)} in last week's Weekly Challenge: +${WEEKLY_PRIZES[i]} coins`,
          `${row.series_result} with a ${Number(row.team_rating).toFixed(1)} team.`,
          "/profile",
        );
      log.push(`weekly ${week}: ${ordinal(i + 1)} ${row.display_name} +${WEEKLY_PRIZES[i]}`);
    }
  }
  return log;
}

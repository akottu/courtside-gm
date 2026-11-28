import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { COINS, DIFFICULTY_MULTIPLIER, gameCoins } from "@/lib/coins";
import {
  checkMissions,
  MISSION_COLUMNS,
  currentDay,
  currentMonth,
  currentWeek,
  getMissions,
  getMonthlyMissions,
  getWeeklyMissions,
  monthStartUtc,
  weekStartUtc,
} from "@/lib/missions";
import { checkPoolUnlocks } from "@/lib/poolUnlocks";
import type { GameRecord } from "@/lib/gameRecords";
import { HttpError } from "@/lib/apiServer";
import { ratePlayoffRun, rateCpuGame, type CpuRatingResult, type RunSeries } from "@/lib/cpuRating";

/**
 * Server-side coin rewards. The browser used to compute and grant coins
 * itself (any player could grant themselves any amount); now it only says
 * which game it just saved, and everything below runs on the server.
 *
 * Every award is written to the coin_awards ledger first. Its primary key
 * (user, source, ref) makes each award happen at most once, however many
 * times the request is repeated, and the ledger enforces a daily cap.
 */

/** A game can only be rewarded shortly after it was saved. */
export const REWARD_WINDOW_MS = 30 * 60 * 1000;
/** Most coins one player can earn per Eastern day from games, missions and streaks. */
export const DAILY_COIN_CAP = 5000;

export type Breakdown = { label: string; amount: number }[];

/** Midnight Eastern today, as a UTC Date. */
function dayStartUtc(): Date {
  const now = new Date();
  const inEastern = new Date(now.toLocaleString("en-US", { timeZone: "America/New_York" }));
  const diffMs = now.getTime() - inEastern.getTime();
  inEastern.setHours(0, 0, 0, 0);
  return new Date(inEastern.getTime() + diffMs);
}

/**
 * Record an award in the ledger and credit it. Returns the amount actually
 * credited: 0 if this exact award was already made, less than asked if the
 * daily cap is nearly reached.
 */
async function grant(db: SupabaseClient, userId: string, source: string, ref: string, amount: number): Promise<number> {
  if (amount <= 0) return 0;
  const day = currentDay();
  const { data: today } = await db.from("coin_awards").select("amount").eq("user_id", userId).eq("day", day);
  const earned = (today ?? []).reduce((sum, r) => sum + (r.amount as number), 0);
  const credit = Math.min(amount, DAILY_COIN_CAP - earned);
  if (credit <= 0) return 0;

  const { error } = await db.from("coin_awards").insert({ user_id: userId, source, ref, amount: credit, day });
  if (error) {
    if (error.code === "23505") return 0; // already awarded
    throw new Error(`coin ledger: ${error.message}`);
  }
  const { error: rpcError } = await db.rpc("award_coins_server", { uid: userId, amount: credit });
  if (rpcError) throw new Error(`award_coins_server: ${rpcError.message}`);
  return credit;
}

/** "4-2" style, winner first, whatever order the row stored it in. */
function winnerFirst(seriesResult: string): string {
  const [a, b] = seriesResult.split("-").map(Number);
  return `${Math.max(a, b)}-${Math.min(a, b)}`;
}

/** Add newly found pool unlocks to the profile. Returns the new pool ids. */
export async function unlockPools(db: SupabaseClient, userId: string, rosters: number[][]): Promise<string[]> {
  const { data: profile } = await db.from("profiles").select("unlocked_pools").eq("id", userId).single();
  const already = (profile?.unlocked_pools as string[] | null) ?? [];
  const found = new Set<string>();
  for (const ids of rosters) {
    if (ids.length === 0) continue;
    for (const p of checkPoolUnlocks(ids, [...already, ...Array.from(found)])) found.add(p);
  }
  if (found.size === 0) return [];
  const { error } = await db
    .from("profiles")
    .update({ unlocked_pools: [...already, ...Array.from(found)] })
    .eq("id", userId);
  if (error) throw new Error(`unlock pools: ${error.message}`);
  return Array.from(found);
}

function rosterIds(roster: unknown): number[] {
  return ((roster as { player_id?: number }[] | null) ?? []).map((s) => s?.player_id).filter(Boolean) as number[];
}

/**
 * Rewards for a game the player just saved.
 *
 * "cpu": standard CPU games (results screen). Game coins, daily streak and
 *   streak coins, daily, weekly and monthly missions, roster-based pool unlocks.
 * "mode": alternative modes. Game coins and the daily streak only, matching
 *   what those screens awarded before.
 */
export async function rewardGame(
  db: SupabaseClient,
  userId: string,
  gameId: string,
  flow: "cpu" | "mode",
  difficulty: string | undefined,
  /** Playoff Run against the CPUs: the series you played (rated as games against those levels). */
  run?: RunSeries[],
): Promise<{ total: number; breakdown: Breakdown; rating: CpuRatingResult | null }> {
  const { data: game } = await db
    .from("games")
    .select("id, user_id, user_won, series_result, played_at, user_roster")
    .eq("id", gameId)
    .maybeSingle();
  if (!game || game.user_id !== userId) throw new HttpError(404, "Game not found.");
  if (Date.now() - new Date(game.played_at as string).getTime() > REWARD_WINDOW_MS) {
    throw new HttpError(409, "This game is too old to reward.");
  }

  // The game's rating result against this CPU level (rated once; null when not rated).
  // Started now and collected at the end, so it runs alongside the coins.
  const ratingPromise = (
    run ? ratePlayoffRun(db, userId, gameId, run) : rateCpuGame(db, userId, gameId, difficulty)
  ).catch((err) => {
    console.warn("[rewards] couldn't rate the game:", err);
    return null;
  });

  const breakdown: Breakdown = [];
  const add = (label: string, amount: number) => {
    if (amount > 0) breakdown.push({ label, amount });
  };

  // Game coins. Difficulty only picks a known multiplier, so the most one
  // game can be worth is the top difficulty's win plus a bonus.
  const diff = difficulty && difficulty in DIFFICULTY_MULTIPLIER ? difficulty : undefined;
  const won = game.user_won === true;
  const coins = gameCoins({
    won,
    isPvp: false,
    seriesResult: winnerFirst(game.series_result as string),
    difficulty: diff,
  });
  const credited = await grant(db, userId, "game", gameId, coins.total);
  if (credited === coins.total) breakdown.push(...coins.breakdown);
  else add("Game", credited);

  // Daily streak (and, on the CPU flow, coins for keeping one going).
  const { data: pre } = await db.from("profiles").select("streak_count").eq("id", userId).single();
  const hadStreak = Number(pre?.streak_count ?? 0) > 0;
  await db.rpc("update_daily_streak", { p_user_id: userId });
  if (flow === "mode") return { ...total(breakdown), rating: await ratingPromise };

  if (hadStreak) add("Streak", await grant(db, userId, "streak", currentDay(), COINS.STREAK_DAY));

  // Daily missions: one award per mission, plus the all-three bonus.
  const day = currentDay();
  // One fetch, only the columns missions read, covers the day, week and month.
  const weekFrom = weekStartUtc().toISOString();
  const monthFrom = monthStartUtc().toISOString();
  const { data: recent } = await db
    .from("games")
    .select(MISSION_COLUMNS)
    .eq("user_id", userId)
    .gte("played_at", weekFrom < monthFrom ? weekFrom : monthFrom);
  const recentGames = (recent ?? []) as unknown as GameRecord[];
  const since = (from: string) => recentGames.filter((g) => g.played_at >= from);
  const daily = checkMissions(getMissions(day), since(dayStartUtc().toISOString()));
  let missionCoins = 0;
  for (let i = 0; i < daily.length; i++) {
    if (daily[i].completed) missionCoins += await grant(db, userId, "mission", `${day}:${i}`, COINS.MISSION_COMPLETE);
  }
  if (daily.length > 0 && daily.every((r) => r.completed)) {
    missionCoins += await grant(db, userId, "mission", `${day}:all`, COINS.ALL_MISSIONS_BONUS);
  }
  add("Missions", missionCoins);

  // Weekly missions.
  const week = currentWeek();
  const weekly = checkMissions(getWeeklyMissions(week), since(weekFrom));
  let weeklyCoins = 0;
  for (let i = 0; i < weekly.length; i++) {
    if (weekly[i].completed) {
      weeklyCoins += await grant(db, userId, "weekly_mission", `${week}:${i}`, COINS.WEEKLY_MISSION_COMPLETE);
    }
  }
  if (weekly.length > 0 && weekly.every((r) => r.completed)) {
    weeklyCoins += await grant(db, userId, "weekly_mission", `${week}:all`, COINS.ALL_WEEKLY_MISSIONS_BONUS);
  }
  add("Weekly Missions", weeklyCoins);

  // Monthly missions.
  const month = currentMonth();
  const monthly = checkMissions(getMonthlyMissions(month), since(monthFrom));
  let monthlyCoins = 0;
  for (let i = 0; i < monthly.length; i++) {
    if (monthly[i].completed) {
      monthlyCoins += await grant(db, userId, "monthly_mission", `${month}:${i}`, COINS.MONTHLY_MISSION_COMPLETE);
    }
  }
  if (monthly.length > 0 && monthly.every((r) => r.completed)) {
    monthlyCoins += await grant(db, userId, "monthly_mission", `${month}:all`, COINS.ALL_MONTHLY_MISSIONS_BONUS);
  }
  add("Monthly Missions", monthlyCoins);

  // Roster-based pool unlocks on a win.
  if (won) await unlockPools(db, userId, [rosterIds(game.user_roster)]);

  return { ...total(breakdown), rating: await ratingPromise };
}

/** Roster-based unlocks across every win (catches anything missed before). */
export async function syncPoolUnlocks(db: SupabaseClient, userId: string): Promise<string[]> {
  const rosters: number[][] = [];
  for (let from = 0; ; from += 1000) {
    const { data } = await db
      .from("games")
      .select("user_roster")
      .eq("user_id", userId)
      .eq("user_won", true)
      .range(from, from + 999);
    for (const g of data ?? []) rosters.push(rosterIds(g.user_roster));
    if (!data || data.length < 1000) break;
  }
  return unlockPools(db, userId, rosters);
}

function total(breakdown: Breakdown) {
  return { total: breakdown.reduce((s, b) => s + b.amount, 0), breakdown };
}

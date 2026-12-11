import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { COINS, gameCoins, playoffRunCoins, puzzleCoins } from "@/domain/progression/coins";
import { CINDERELLA_ROUND_COUNT } from "@/domain/modes/cinderella";
import { isBot } from "@/domain/pvp/bots";
import { currentDay } from "@/domain/progression/missions";
import { checkPoolUnlocks } from "@/domain/progression/poolUnlocks";
import { HttpError } from "./apiServer";
import { grant } from "./coinLedger";
import { missionStatus } from "./missions";
import { ratePlayoffRun, rateCpuGame } from "./cpuRating";
import { type CpuRatingResult, type RunSeries } from "@/domain/cpu/cpuRating";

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
export { DAILY_COIN_CAP } from "./coinLedger";

export type Breakdown = { label: string; amount: number }[];

/**
 * Coins for where a person finished a group game (Sealed List, Read the Room,
 * Tag Team, The Cut, Playoff Run), once per game: the ledger's key is the
 * group's id. Never throws: a failed award mustn't stop the game settling.
 * Returns the coins credited.
 */
export async function rewardGroup(db: SupabaseClient, userId: string, groupId: string, coins: number): Promise<number> {
  try {
    return await grant(db, userId, "group", groupId, coins);
  } catch (e) {
    console.warn("[group] couldn't award coins:", e instanceof Error ? e.message : e);
    return 0;
  }
}

/**
 * Coins for the first try at a day's puzzle (each puzzle and day once, held to
 * the daily cap), plus any missions the try finished. Never throws: a failed
 * award mustn't cost the player the rating their try just earned. Returns the
 * coins credited.
 */
export async function rewardPuzzle(
  db: SupabaseClient,
  userId: string,
  puzzle: string,
  result: 1 | 0.5 | 0,
): Promise<number> {
  let coins = 0;
  try {
    coins += await grant(db, userId, "puzzle", puzzle, puzzleCoins(result));
    // Puzzles count toward missions too: pay any this one finished.
    const { paid } = await missionStatus(db, userId, true);
    coins += paid.daily + paid.weekly + paid.monthly;
  } catch (err) {
    console.warn("[rewards] puzzle coins:", err instanceof Error ? err.message : err);
  }
  return coins;
}

/**
 * If this player came from a friend's invite link, pay the welcome coins to them
 * and the invite coins to the friend (each once; the friend for at most
 * MAX_PAID_REFERRALS players). Returns the welcome coins credited now. Never
 * throws: a failure here mustn't cost the player the game's own coins.
 */
async function payReferral(db: SupabaseClient, userId: string): Promise<number> {
  try {
    const { data: ref } = await db.from("referrals").select("referrer_id").eq("user_id", userId).maybeSingle();
    if (!ref) return 0;
    const referrerId = ref.referrer_id as string;
    const { count } = await db
      .from("coin_awards")
      .select("ref", { count: "exact", head: true })
      .eq("user_id", referrerId)
      .eq("source", "referral");
    if ((count ?? 0) < COINS.MAX_PAID_REFERRALS) {
      await grant(db, referrerId, "referral", userId, COINS.REFERRAL_REWARD);
    }
    return await grant(db, userId, "referral_welcome", userId, COINS.REFERRAL_WELCOME);
  } catch (err) {
    console.warn("[rewards] couldn't pay the invite coins:", err);
    return 0;
  }
}

/** The Gauntlet's levels, five rounds each; Legend goes on for as long as you last. */
const GAUNTLET_LEVELS = ["Rookie", "Pro", "Starter", "All-Star", "All-NBA", "Hall of Fame"];

/**
 * Whether this win is round `round` of an unbroken run in `mode`, a round that
 * pays a run prize (`every` rounds: a Gauntlet level, a Survivor milestone, or
 * Cinderella's title), and no prize from `source` was paid inside the run
 * except on its own rounds.
 *
 * The round comes from the browser (a run can be abandoned and restarted
 * without a loss being saved, so the streak in the database can be longer
 * than the run). It's checked: the last `round` games of the mode, ending with
 * this one, must all be wins, and any prize already paid inside that stretch
 * must sit on a prize round. So a run can't be claimed twice, and a made-up
 * round can't collect more than one prize per `every` wins.
 */
async function runPrizeRound(
  db: SupabaseClient,
  userId: string,
  gameId: string,
  mode: string,
  round: number | undefined,
  every: number,
  source: string,
): Promise<boolean> {
  if (!round || !Number.isInteger(round) || round < every || round % every !== 0 || round > 500) return false;
  const { data } = await db
    .from("games")
    .select("id, user_won")
    .eq("user_id", userId)
    .eq("mode", mode)
    .order("played_at", { ascending: false })
    .limit(round + 50);
  const rows = (data ?? []) as { id: string; user_won: boolean }[];
  const at = rows.findIndex((r) => r.id === gameId);
  if (at < 0) return false;
  // Newest first: window[k] is round (round - k) of the run.
  const window = rows.slice(at, at + round);
  if (window.length < round || window.some((r) => !r.user_won)) return false;

  const earlier = window.slice(1).map((r) => r.id);
  const { data: paid } = await db
    .from("coin_awards")
    .select("ref")
    .eq("user_id", userId)
    .eq("source", source)
    .in("ref", earlier);
  const paidIds = new Set((paid ?? []).map((p) => p.ref as string));
  for (let k = 1; k < window.length; k++) {
    if (paidIds.has(window[k].id) && (round - k) % every !== 0) return false;
  }
  return true;
}

/** When this Gauntlet win completes a level (round 5, 10, 15… of the run), the level's name; otherwise null. */
async function gauntletLevelCleared(
  db: SupabaseClient,
  userId: string,
  gameId: string,
  round: number | undefined,
): Promise<string | null> {
  if (!(await runPrizeRound(db, userId, gameId, "gauntlet", round, 5, "gauntlet_level"))) return null;
  const level = round! / 5 - 1;
  return level < GAUNTLET_LEVELS.length
    ? `${GAUNTLET_LEVELS[level]} level`
    : `Legend round ${round! - GAUNTLET_LEVELS.length * 5}`;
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

/** Games rows that aren't games against the CPU: head-to-head sides and group games' series. */
const NOT_PAID_HERE = new Set(["pvp_async", "pvp_live", "group"]);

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
  /** Gauntlet: the round this game was, as the browser counts it (checked in gauntletLevelCleared). */
  gauntletRound?: number,
  /**
   * moveCpu false: only the player's rating moves. aiGm: an AI GM's game the
   * server itself just played (src/server/botGames); it may be stamped earlier
   * in the day, so the browser's time limit doesn't apply.
   */
  { moveCpu = true, aiGm = false }: { moveCpu?: boolean; aiGm?: boolean } = {},
): Promise<{ total: number; breakdown: Breakdown; rating: CpuRatingResult | null; capped: boolean }> {
  const { data: game } = await db
    .from("games")
    .select("id, user_id, user_won, series_result, played_at, user_roster, mode, resigned")
    .eq("id", gameId)
    .maybeSingle();
  if (!game || game.user_id !== userId) throw new HttpError(404, "Game not found.");
  // Only games against the CPU pay here: a head-to-head match pays through the match, a group game through the group.
  if (NOT_PAID_HERE.has(game.mode as string)) throw new HttpError(409, "This game pays through its match or group.");
  if (aiGm && !isBot(userId)) throw new HttpError(403, "Not an AI GM.");
  if (!aiGm && Date.now() - new Date(game.played_at as string).getTime() > REWARD_WINDOW_MS) {
    throw new HttpError(409, "This game is too old to reward.");
  }

  // The game's rating result against this CPU level (rated once; null when not rated).
  // Started now and collected at the end, so it runs alongside the coins.
  const ratingPromise = (
    run ? ratePlayoffRun(db, userId, gameId, run) : rateCpuGame(db, userId, gameId, difficulty, { moveCpu })
  ).catch((err) => {
    console.warn("[rewards] couldn't rate the game:", err);
    return null;
  });

  // A resigned game is a loss on your rating and pays nothing (or resigning would farm loss coins).
  if (game.resigned === true) return { total: 0, breakdown: [], rating: await ratingPromise, capped: false };

  const breakdown: Breakdown = [];
  const add = (label: string, amount: number) => {
    if (amount > 0) breakdown.push({ label, amount });
  };

  // Game coins: the same against any CPU level (the level moves your rating instead).
  const diff = difficulty;
  const won = game.user_won === true;
  // A Playoff Run is saved once a run ("<rounds won>-<0 champion, 1 out>"): it pays by rounds won and the title.
  const coins =
    game.mode === "playoff-run"
      ? (() => {
          const total = playoffRunCoins(Number(String(game.series_result).split("-")[0]), won);
          return { total, breakdown: [{ label: won ? "Playoff Run title" : "Playoff Run", amount: total }] };
        })()
      : gameCoins({
          won,
          isPvp: false,
          seriesResult: winnerFirst(game.series_result as string),
          mode: game.mode ?? "cpu",
          difficulty: diff,
        });
  const credited = await grant(db, userId, "game", gameId, coins.total);
  if (credited === coins.total) breakdown.push(...coins.breakdown);
  else add("Game", credited);
  // The daily cap took some or all of this game's coins (0 credited for a game already paid is a repeat, not the cap).
  const capped = credited < coins.total && !(await alreadyPaid(db, userId, gameId, credited));

  // Invited by a friend: both of you get coins once, on your first rewarded game.
  add("Invited by a friend", await payReferral(db, userId));

  // Gauntlet: clearing a level (rounds 5, 10, 15… of a run) pays a bonus.
  if (game.mode === "gauntlet" && won) {
    const cleared = await gauntletLevelCleared(db, userId, gameId, gauntletRound);
    if (cleared) add(`Cleared ${cleared}`, await grant(db, userId, "gauntlet_level", gameId, COINS.GAUNTLET_LEVEL));
  }
  // Cinderella: winning the last round is the title. Survivor: every few series survived.
  if (game.mode === "cinderella" && won && gauntletRound === CINDERELLA_ROUND_COUNT) {
    if (
      await runPrizeRound(db, userId, gameId, "cinderella", gauntletRound, CINDERELLA_ROUND_COUNT, "cinderella_title")
    )
      add("Cut down the nets", await grant(db, userId, "cinderella_title", gameId, COINS.CINDERELLA_TITLE));
  }
  if (game.mode === "survivor" && won) {
    const every = COINS.SURVIVOR_MILESTONE_ROUNDS;
    if (await runPrizeRound(db, userId, gameId, "survivor", gauntletRound, every, "survivor_milestone"))
      add(`Survived ${gauntletRound}`, await grant(db, userId, "survivor_milestone", gameId, COINS.SURVIVOR_MILESTONE));
  }

  // Daily streak (and, on the CPU flow, coins for keeping one going).
  const { data: pre } = await db.from("profiles").select("streak_count").eq("id", userId).single();
  const hadStreak = Number(pre?.streak_count ?? 0) > 0;
  await db.rpc("update_daily_streak", { p_user_id: userId });
  if (flow === "mode") return { ...total(breakdown), rating: await ratingPromise, capped };

  if (hadStreak) add("Streak", await grant(db, userId, "streak", currentDay(), COINS.STREAK_DAY));

  // Missions (daily, weekly, monthly): each paid once, from everything played this period.
  const { paid } = await missionStatus(db, userId, true);
  add("Missions", paid.daily);
  add("Weekly Missions", paid.weekly);
  add("Monthly Missions", paid.monthly);

  // Roster-based pool unlocks on a win.
  if (won) await unlockPools(db, userId, [rosterIds(game.user_roster)]);

  return { ...total(breakdown), rating: await ratingPromise, capped };
}

/** Whether a game's coins were already in the ledger before this request (a repeat ask credits 0). */
async function alreadyPaid(db: SupabaseClient, userId: string, gameId: string, credited: number): Promise<boolean> {
  if (credited > 0) return false;
  const { data } = await db
    .from("coin_awards")
    .select("amount")
    .eq("user_id", userId)
    .eq("source", "game")
    .eq("ref", gameId)
    .maybeSingle();
  return !!data;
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
      // Group games' rows are history only: they don't unlock pools.
      .neq("mode", "group")
      .range(from, from + 999);
    for (const g of data ?? []) rosters.push(rosterIds(g.user_roster));
    if (!data || data.length < 1000) break;
  }
  return unlockPools(db, userId, rosters);
}

function total(breakdown: Breakdown) {
  return { total: breakdown.reduce((s, b) => s + b.amount, 0), breakdown };
}

import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { progressFromJson, stepAchievements, totalsToJson, type TotalsJson } from "@/domain/progression/achievements";
import {
  ACHIEVEMENT_BACK_PAY,
  ACHIEVEMENT_PAY_FROM,
  ACHIEVEMENT_PAY_SOURCE,
  achievementCoins,
  backPayPlan,
} from "@/domain/progression/achievementTiers";
import { currentDay } from "@/domain/progression/missions";
import { isBot } from "@/domain/pvp/bots";
import { fetchAchievementEvents, fetchSavedUnlocks } from "@/data/achievementEvents";

/**
 * Achievements, kept on the server. Run by the bot pass (src/server/botTick, from GitHub Actions,
 * never on Vercel): each GM's whole history is replayed once, then only what's new on each pass,
 * carrying the running totals between passes (achievement_progress). Every unlock is saved for good
 * (achievement_unlocks) and paid its tier's coins once (coin_awards, source 'achievement').
 * AI GMs aren't included.
 */

/** How far back to look for players with something new (a pass that misses a day still catches up). */
const RECENT_MS = 2 * 24 * 60 * 60 * 1000;
/** Whole histories replayed per pass at most (the first time for each GM). */
const MAX_FIRST_REPLAYS = 12;

interface ProgressRow {
  user_id: string;
  totals: TotalsJson;
  last_at: string | null;
  back_paid: boolean;
}

/** Each real player and the time of their newest achievement event in the recent window. */
async function recentlyActive(db: SupabaseClient, now: number): Promise<Map<string, string>> {
  const since = new Date(now - RECENT_MS).toISOString();
  const latest = new Map<string, string>();
  const note = (uid: string, at: string) => {
    if (isBot(uid)) return;
    const iso = new Date(at).toISOString();
    if (!latest.has(uid) || iso > latest.get(uid)!) latest.set(uid, iso);
  };
  const { data: games, error } = await db.from("games").select("user_id, played_at").gt("played_at", since);
  if (error) throw new Error(`games: ${error.message}`);
  for (const g of games ?? []) note(g.user_id as string, g.played_at as string);
  const { data: groups, error: groupError } = await db
    .from("group_matches")
    .select("last_move_at, seats:state->seats")
    .eq("status", "done")
    .gt("last_move_at", since);
  if (groupError) throw new Error(`group_matches: ${groupError.message}`);
  for (const g of groups ?? [])
    for (const s of (g.seats ?? []) as { userId?: string }[]) if (s.userId) note(s.userId, g.last_move_at as string);
  const { data: teams, error: teamError } = await db
    .from("franchise_teams")
    .select("user_id, century_at")
    .gt("century_at", since);
  if (teamError) throw new Error(`franchise_teams: ${teamError.message}`);
  for (const t of teams ?? []) note(t.user_id as string, t.century_at as string);
  return latest;
}

/**
 * Pays achievements once each: a coin_awards row per achievement (the primary key stops a second
 * payment) and the balance credited with what was actually new. Returns the coins paid.
 */
async function pay(db: SupabaseClient, userId: string, awards: { id: string; coins: number }[]): Promise<number> {
  const rows = awards
    .filter((a) => a.coins > 0)
    .map((a) => ({ user_id: userId, source: ACHIEVEMENT_PAY_SOURCE, ref: a.id, amount: a.coins, day: currentDay() }));
  if (!rows.length) return 0;
  const { data, error } = await db
    .from("coin_awards")
    .upsert(rows, { onConflict: "user_id,source,ref", ignoreDuplicates: true })
    .select("amount");
  if (error) throw new Error(`coin ledger: ${error.message}`);
  const paid = (data ?? []).reduce((sum, r) => sum + (r.amount as number), 0);
  if (paid > 0) {
    const { error: rpcError } = await db.rpc("award_coins_server", { uid: userId, amount: paid });
    if (rpcError) throw new Error(`award_coins_server: ${rpcError.message}`);
  }
  return paid;
}

/**
 * Brings one GM's achievements up to date: replays the events since the last pass (the whole
 * history the first time), saves new unlocks, pays those from ACHIEVEMENT_PAY_FROM on, and saves
 * the totals. Returns the ids unlocked and the coins paid.
 */
export async function updateAchievements(
  db: SupabaseClient,
  userId: string,
  row: ProgressRow | null,
): Promise<{ unlocked: string[]; coins: number }> {
  const saved = row ? await fetchSavedUnlocks(db, userId) : { ok: true as const, value: new Map<string, string>() };
  if (!saved.ok) throw new Error(`achievement_unlocks: ${saved.error}`);
  const progress = progressFromJson(
    row?.totals ?? null,
    saved.value,
    row?.last_at ? new Date(row.last_at).toISOString() : null,
  );
  const events = await fetchAchievementEvents(db, userId, progress.lastAt);
  if (!events.ok) throw new Error(`achievement events: ${events.error}`);
  const fresh = stepAchievements(progress, events.value);

  if (fresh.length) {
    const { error } = await db.from("achievement_unlocks").upsert(
      fresh.map((id) => ({ user_id: userId, achievement_id: id, unlocked_at: progress.unlocked.get(id)! })),
      { onConflict: "user_id,achievement_id", ignoreDuplicates: true },
    );
    if (error) throw new Error(`achievement_unlocks: ${error.message}`);
  }
  const coins = await pay(
    db,
    userId,
    fresh
      .filter((id) => progress.unlocked.get(id)! >= ACHIEVEMENT_PAY_FROM)
      .map((id) => ({ id, coins: achievementCoins(id) })),
  );
  // Saved last: if anything above failed, the next pass replays the same events again (the
  // unlocks and the ledger ignore what's already there).
  const { error } = await db.from("achievement_progress").upsert({
    user_id: userId,
    totals: totalsToJson(progress.totals),
    last_at: progress.lastAt,
    back_paid: row?.back_paid ?? false,
    updated_at: new Date().toISOString(),
  });
  if (error) throw new Error(`achievement_progress: ${error.message}`);
  return { unlocked: fresh, coins };
}

/**
 * Once each GM, when ACHIEVEMENT_BACK_PAY is on: coins for what they unlocked before
 * achievements paid (ACHIEVEMENT_PAY_FROM), up to its cap. Returns the coins paid.
 */
export async function backPayAchievements(db: SupabaseClient, userId: string): Promise<number> {
  const { data, error } = await db
    .from("achievement_unlocks")
    .select("achievement_id, unlocked_at")
    .eq("user_id", userId)
    .lt("unlocked_at", ACHIEVEMENT_PAY_FROM)
    .order("unlocked_at", { ascending: true });
  if (error) throw new Error(`achievement_unlocks: ${error.message}`);
  const coins = await pay(
    db,
    userId,
    backPayPlan(
      (data ?? []).map((r) => r.achievement_id as string),
      ACHIEVEMENT_BACK_PAY.cap,
    ),
  );
  const { error: markError } = await db.from("achievement_progress").update({ back_paid: true }).eq("user_id", userId);
  if (markError) throw new Error(`achievement_progress: ${markError.message}`);
  return coins;
}

/**
 * Once: everyone is replayed again from the start, after Group Gauntlet finishes (which keep no seat list)
 * started counting. Safe: unlocks and coins already recorded are never recorded twice.
 */
export const REPLAY_AGAIN_ID = "2026-12-17-achievements-replay-gauntlet-groups";

/**
 * One pass: GMs never replayed yet (a few a pass), then everyone with something new, then back pay
 * when it's on. Stops at `deadline`; whatever's left is picked up next pass.
 */
export async function recordAchievements(db: SupabaseClient, deadline: number, now = Date.now()): Promise<string[]> {
  const log: string[] = [];
  const { data: replayedAgain, error: onceError } = await db
    .from("one_time_updates")
    .select("id")
    .eq("id", REPLAY_AGAIN_ID)
    .maybeSingle();
  if (onceError) throw new Error(`one_time_updates: ${onceError.message}`);
  if (!replayedAgain) {
    const { error: clearError } = await db.from("achievement_progress").delete().not("user_id", "is", null);
    if (clearError) throw new Error(`achievement_progress: ${clearError.message}`);
    const { error: markError } = await db.from("one_time_updates").insert({ id: REPLAY_AGAIN_ID });
    if (markError) throw new Error(`one_time_updates: ${markError.message}`);
    log.push("achievements: replaying everyone again (Group Gauntlet finishes now count)");
  }
  const { data: rows, error } = await db
    .from("achievement_progress")
    .select("user_id, totals, last_at, back_paid")
    .limit(100_000);
  if (error) throw new Error(`achievement_progress: ${error.message}`);
  const progress = new Map((rows ?? []).map((r) => [r.user_id as string, r as ProgressRow]));

  // First replays: everyone without progress yet, a few a pass, the most recently active first.
  const recent = await recentlyActive(db, now);
  const { data: people, error: peopleError } = await db.from("profiles").select("id").limit(100_000);
  if (peopleError) throw new Error(`profiles: ${peopleError.message}`);
  const firsts = (people ?? [])
    .map((p) => p.id as string)
    .filter((id) => !isBot(id) && !progress.has(id))
    .sort((a, b) => (recent.get(b) ?? "").localeCompare(recent.get(a) ?? ""));
  let replayed = 0;
  let unlocked = 0;
  let coins = 0;
  for (const id of firsts.slice(0, MAX_FIRST_REPLAYS)) {
    if (Date.now() > deadline) break;
    const r = await updateAchievements(db, id, null);
    replayed++;
    unlocked += r.unlocked.length;
    coins += r.coins;
  }
  if (replayed)
    log.push(`achievements: first replay for ${replayed} GMs (${unlocked} unlocks), ${firsts.length - replayed} to go`);

  // Everyone with progress and something newer than it.
  let updated = 0;
  for (const [id, newest] of Array.from(recent)) {
    if (Date.now() > deadline) break;
    const row = progress.get(id);
    if (!row || (row.last_at && new Date(row.last_at).toISOString() >= newest)) continue;
    const r = await updateAchievements(db, id, row);
    updated++;
    unlocked += r.unlocked.length;
    coins += r.coins;
  }
  if (updated) log.push(`achievements: updated ${updated} GMs`);

  if (ACHIEVEMENT_BACK_PAY.enabled) {
    let backPaid = 0;
    for (const row of Array.from(progress.values())) {
      if (row.back_paid || Date.now() > deadline) continue;
      coins += await backPayAchievements(db, row.user_id);
      backPaid++;
    }
    if (backPaid) log.push(`achievements: back pay for ${backPaid} GMs`);
  }
  if (coins) log.push(`achievements: ${coins} coins paid`);
  return log;
}

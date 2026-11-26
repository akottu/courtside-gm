import { NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabaseServer";
import { dailyTheme } from "@/lib/dailyThemes";
import { currentChallenge } from "@/lib/challenge";
import { getPool } from "@/lib/pools";
import { setSeed, random } from "@/lib/rng";
import { BOT_MODES, playBotGame } from "@/lib/botGames";
import { BOTS } from "@/lib/bots";
import { runBotTick } from "@/lib/botTick";
import { closeExpiredGroups } from "@/lib/groupCron";
import type { CpuDifficulty } from "@/lib/cpu";

export const runtime = "nodejs";

// Bot account IDs — must match supabase/bot-profiles.sql
const BOT_IDS = BOTS.map((b) => b.id);
/** How well each bot drafts in the alternative modes (same order as BOT_IDS). */
const BOT_SKILL: CpuDifficulty[] = BOTS.map((b) => b.skill);

/**
 * Backfill leaderboards with bot entries if not enough humans played.
 * Runs nightly around 11:50 PM ET (before midnight reset).
 *
 * - Daily Draft: fills up to 5 entries (top 5 earn coins)
 * - Weekly Challenge: fills up to 5 entries (top 5 earn coins)
 * - Alternative modes: one real bot game per mode per day, the bot rotating
 *   daily, so each mode's standings fill in gradually (lib/botGames)
 * - Group games past their deadline get closed and settled (lib/groupCron)
 */
export async function GET(request: Request) {
  const authHeader = request.headers.get("authorization");
  const cronSecret = process.env.CRON_SECRET;
  if (cronSecret && authHeader !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const sb = createServiceClient();
  if (!sb) return NextResponse.json({ error: "No service client" }, { status: 500 });

  const results: string[] = [];

  // ── Daily Draft backfill ─────────────────────────────────────────
  try {
    const { theme, dateLabel } = dailyTheme();
    const now = new Date();
    const inEastern = new Date(now.toLocaleString("en-US", { timeZone: "America/New_York" }));
    const diffMs = now.getTime() - inEastern.getTime();
    inEastern.setHours(0, 0, 0, 0);
    const todayStart = new Date(inEastern.getTime() + diffMs);

    // Count existing unique human entries (wins only, like the leaderboard)
    const { data: dailyGames } = await sb
      .from("games")
      .select("user_id")
      .eq("category", theme.id)
      .eq("user_won", true)
      .is("challenge_week", null)
      .gte("played_at", todayStart.toISOString());

    const humanIds = new Set((dailyGames ?? []).map((g) => g.user_id as string));
    // Filter out bots already in there
    for (const bid of BOT_IDS) humanIds.delete(bid);
    const dailyHumans = humanIds.size;
    const dailyNeeded = Math.max(0, 5 - dailyHumans);

    if (dailyNeeded > 0) {
      const pool = getPool(theme.id);
      const availableBots = BOT_IDS.filter((id) => !humanIds.has(id));

      for (let i = 0; i < dailyNeeded && i < availableBots.length; i++) {
        const botId = availableBots[i];
        const seed = `backfill-daily-${dateLabel}-${i}`;
        const game = generateFakeGame(botId, theme.id, pool.length, seed);
        const { error } = await sb.from("games").insert(game);
        if (error) {
          results.push(`daily bot ${i}: ${error.message}`);
        } else {
          results.push(`daily bot ${i}: inserted`);
        }
      }
    } else {
      results.push(`daily: ${dailyHumans} humans, no backfill needed`);
    }
  } catch (e) {
    results.push(`daily error: ${(e as Error).message}`);
  }

  // ── Weekly Challenge backfill ────────────────────────────────────
  try {
    const challenge = currentChallenge();
    const { data: weeklyGames } = await sb
      .from("games")
      .select("user_id")
      .eq("challenge_week", challenge.week)
      .eq("user_won", true);

    const weekHumanIds = new Set((weeklyGames ?? []).map((g) => g.user_id as string));
    for (const bid of BOT_IDS) weekHumanIds.delete(bid);
    const weeklyHumans = weekHumanIds.size;
    const weeklyNeeded = Math.max(0, 5 - weeklyHumans);

    if (weeklyNeeded > 0) {
      const pool = getPool(challenge.category);
      const availableBots = BOT_IDS.filter((id) => !weekHumanIds.has(id));

      for (let i = 0; i < weeklyNeeded && i < availableBots.length; i++) {
        const botId = availableBots[i];
        const seed = `backfill-weekly-${challenge.week}-${i}`;
        const game = generateFakeGame(botId, challenge.category, pool.length, seed, challenge.week);
        const { error } = await sb.from("games").insert(game);
        if (error) {
          results.push(`weekly bot ${i}: ${error.message}`);
        } else {
          results.push(`weekly bot ${i}: inserted`);
        }
      }
    } else {
      results.push(`weekly: ${weeklyHumans} humans, no backfill needed`);
    }
  } catch (e) {
    results.push(`weekly error: ${(e as Error).message}`);
  }

  // ── Alternative modes: one bot game per mode per day ─────────────
  try {
    const now = new Date();
    const dayNumber = Math.floor(now.getTime() / 86_400_000);
    const since = new Date(now.getTime() - 20 * 3_600_000).toISOString();

    for (let m = 0; m < BOT_MODES.length; m++) {
      const mode = BOT_MODES[m];
      // Already ran today (the cron retried)? Skip this mode.
      const { data: recent } = await sb
        .from("games")
        .select("id")
        .eq("mode", mode)
        .in("user_id", BOT_IDS)
        .gte("played_at", since)
        .limit(1);
      if (recent && recent.length > 0) {
        results.push(`${mode}: bot already played today`);
        continue;
      }

      const b = (dayNumber + m) % BOT_IDS.length;
      const botId = BOT_IDS[b];

      // Gauntlet: the bot's next round is its current streak + 1.
      let gauntletRound = 1;
      if (mode === "gauntlet") {
        const { data: past } = await sb
          .from("games")
          .select("user_won")
          .eq("mode", "gauntlet")
          .eq("user_id", botId)
          .order("played_at", { ascending: false })
          .limit(50);
        const streak = (past ?? []).findIndex((g) => !g.user_won);
        gauntletRound = 1 + (streak === -1 ? (past ?? []).length : streak);
      }

      const game = playBotGame(mode, botId, BOT_SKILL[b], `bot-${mode}-${dayNumber}`, gauntletRound);
      if (!game) {
        results.push(`${mode}: no pool fit`);
        continue;
      }
      // Spread over the day rather than all at 11:50 PM.
      game.played_at = new Date(now.getTime() - (1 + Math.random() * 18) * 3_600_000).toISOString();
      const { error } = await sb.from("games").insert(game);
      results.push(`${mode}: ${error ? error.message : `${game.user_won ? "won" : "lost"} (${game.series_result})`}`);
    }
  } catch (e) {
    results.push(`alt modes error: ${(e as Error).message}`);
  }

  // ── The bots' activity (also run all day by /api/bots/tick) ──────
  try {
    results.push(...(await runBotTick(sb)));
  } catch (e) {
    results.push(`bot tick error: ${(e as Error).message}`);
  }

  // ── Group games whose clock ran out ──────────────────────────────
  try {
    results.push(...(await closeExpiredGroups(sb)));
  } catch (e) {
    results.push(`expired groups error: ${(e as Error).message}`);
  }

  return NextResponse.json({ ok: true, results });
}

/**
 * Generate a realistic-looking fake game record for a bot account.
 * The bot always "wins" (user_won: true) since we only backfill winning entries
 * on the leaderboard. Team ratings are randomized but realistic (78-88 range).
 */
function generateFakeGame(botId: string, category: string, poolSize: number, seed: string, challengeWeek?: string) {
  setSeed(seed);

  // Random team rating between 78 and 88 (realistic winning range)
  const userRating = 78 + random("rating") * 10;
  const cpuRating = 74 + random("cpu-rating") * 10;

  // Random series result (always a win: 4-0, 4-1, 4-2, 4-3)
  const losses = Math.floor(random("losses") * 4); // 0-3
  const seriesResult = `4-${losses}`;

  // Build minimal roster data (5 slots with plausible values)
  const userRoster = Array.from({ length: 5 }, (_, i) => ({
    player_id: 1000 + Math.floor(random(`p${i}`) * 500),
    name: "Player",
    rating: Math.round(70 + random(`r${i}`) * 25),
    position_assigned: ["PG", "SG", "SF", "PF", "C"][i],
    bid_amount: Math.round(random(`b${i}`) * 10),
    effective_rating: Math.round(70 + random(`er${i}`) * 25),
    team: null,
    number: null,
  }));

  const cpuRoster = Array.from({ length: 5 }, (_, i) => ({
    player_id: 2000 + Math.floor(random(`cp${i}`) * 500),
    name: "CPU Player",
    rating: Math.round(70 + random(`cr${i}`) * 20),
    position_assigned: ["PG", "SG", "SF", "PF", "C"][i],
    bid_amount: Math.round(random(`cb${i}`) * 10),
    effective_rating: Math.round(70 + random(`cer${i}`) * 20),
    team: null,
    number: null,
  }));

  return {
    user_id: botId,
    category,
    mode: "cpu",
    user_roster: userRoster,
    cpu_roster: cpuRoster,
    user_avg_rating: Number(userRating.toFixed(2)),
    cpu_avg_rating: Number(cpuRating.toFixed(2)),
    series_result: seriesResult,
    user_won: true,
    draft_history: [],
    series_log: [],
    recap_text: null,
    recap_source: null,
    ...(challengeWeek ? { challenge_week: challengeWeek } : {}),
  };
}

import { NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabaseServer";
import { dailyTheme } from "@/lib/dailyThemes";
import { currentChallenge } from "@/lib/challenge";
import { getPool } from "@/lib/pools";
import { setSeed, random } from "@/lib/rng";

export const runtime = "nodejs";

// Bot account IDs — must match supabase/bot-profiles.sql
const BOT_IDS = [
  "b0100000-0000-0000-0000-000000000001", // marcusr
  "b0100000-0000-0000-0000-000000000002", // jalenw
  "b0100000-0000-0000-0000-000000000003", // tylerb
  "b0100000-0000-0000-0000-000000000004", // noahk
  "b0100000-0000-0000-0000-000000000005", // devonj
];

/**
 * Backfill leaderboards with bot entries if not enough humans played.
 * Runs nightly around 11:50 PM ET (before midnight reset).
 *
 * - Daily Draft: fills up to 3 entries (top 3 earn coins)
 * - Weekly Challenge: fills up to 5 entries (top 5 earn coins)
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
    const dailyNeeded = Math.max(0, 3 - dailyHumans);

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

  return NextResponse.json({ ok: true, results });
}

/**
 * Generate a realistic-looking fake game record for a bot account.
 * The bot always "wins" (user_won: true) since we only backfill winning entries
 * on the leaderboard. Team ratings are randomized but realistic (78-88 range).
 */
function generateFakeGame(
  botId: string,
  category: string,
  poolSize: number,
  seed: string,
  challengeWeek?: string
) {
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

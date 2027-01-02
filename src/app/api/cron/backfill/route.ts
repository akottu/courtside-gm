import { NextResponse } from "next/server";
import { cronAuthError } from "@/server/apiServer";
import { createServiceClient } from "@/server/supabaseServer";
import { dailyTheme } from "@/domain/progression/dailyThemes";
import { currentChallenge } from "@/domain/progression/weeklyChallenge";
import { BOT_MODES } from "@/domain/pvp/botModeKinds";
import { botPlayModeWeek, playAndSaveBotGame, playBotBoardGame } from "@/server/botGames";
import { currentModeWeek, easternDay, modeWeekDay } from "@/domain/progression/modeOfTheWeek";
import { rewardGame } from "@/server/rewards";
import { BOTS, type Bot } from "@/domain/pvp/bots";
import type { SupabaseClient } from "@supabase/supabase-js";
import { runBotTick } from "@/server/botTick";
import { closeExpiredGroups } from "@/server/groupCron";

// Every database read here is fresh: Next would otherwise keep a fetch whose URL repeats.
export const fetchCache = "force-no-store";

export const runtime = "nodejs";

// Bot account IDs — must match db/seed/bots.sql
const BOT_IDS = BOTS.map((b) => b.id);

/**
 * Backfill leaderboards with bot entries if not enough humans played.
 * Runs nightly around 11:50 PM ET (before midnight reset).
 *
 * - Daily Draft and Weekly Challenge: until 5 GMs have won, bots play the
 *   real draft (saved win or lose; only wins reach the board)
 * - Alternative modes: at least one real, rated bot game per mode per day,
 *   the bot rotating daily (src/server/botGames); the online bots play more through
 *   the day (src/server/botTick)
 * - Daily Mode: until 5 GMs have played today's ranked try, bots play it
 *   (the online bots also play theirs through the day)
 * - Group games past their deadline get closed and settled (src/server/groupCron)
 */
export async function GET(request: Request) {
  const denied = cronAuthError(request);
  if (denied) return denied;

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

    // Everyone who has won today's draft (people and bots; the board shows only wins)
    const { data: dailyGames } = await sb
      .from("games")
      .select("user_id")
      .eq("category", theme.id)
      .eq("user_won", true)
      .neq("mode", "group")
      .is("challenge_week", null)
      .gte("played_at", todayStart.toISOString());

    const dailyWinners = new Set((dailyGames ?? []).map((g) => g.user_id as string));
    const dailyNeeded = Math.max(0, 5 - dailyWinners.size);

    if (dailyNeeded > 0) {
      const availableBots = BOTS.filter((b) => !dailyWinners.has(b.id));
      results.push(
        ...(await playBoard(sb, availableBots, dailyNeeded, todayStart, (bot, attempt) =>
          playBotBoardGame(bot.id, bot.skill, `backfill-daily-${dateLabel}-${bot.id}-${attempt}`, { kind: "daily" }),
        )),
      );
    } else {
      results.push(`daily: ${dailyWinners.size} winners, no backfill needed`);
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

    const weekWinners = new Set((weeklyGames ?? []).map((g) => g.user_id as string));
    const weeklyNeeded = Math.max(0, 5 - weekWinners.size);

    if (weeklyNeeded > 0) {
      const availableBots = BOTS.filter((b) => !weekWinners.has(b.id));
      results.push(
        ...(await playBoard(sb, availableBots, weeklyNeeded, null, (bot, attempt) =>
          playBotBoardGame(bot.id, bot.skill, `backfill-weekly-${challenge.week}-${bot.id}-${attempt}`, {
            kind: "weekly",
            week: challenge.week,
            category: challenge.category,
          }),
        )),
      );
    } else {
      results.push(`weekly: ${weekWinners.size} winners, no backfill needed`);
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

      const bot = BOTS[(dayNumber + m) % BOTS.length];
      // Spread over the day rather than all at 11:50 PM.
      const playedAt = new Date(now.getTime() - (1 + Math.random() * 18) * 3_600_000).toISOString();
      results.push(await playAndSaveBotGame(sb, bot, mode, `bot-${mode}-${dayNumber}`, playedAt));
    }
  } catch (e) {
    results.push(`alt modes error: ${(e as Error).message}`);
  }

  // ── Daily Mode: until 5 GMs have played today's try, bots play it ──
  try {
    const now = new Date();
    const run = modeWeekDay(currentModeWeek(now), easternDay(now));
    const { data: tries } = await sb
      .from("mode_week_entries")
      .select("user_id")
      .eq("week", run.id)
      .eq("day", run.day)
      .not("game_id", "is", null);
    const played = new Set((tries ?? []).map((t) => t.user_id as string));
    for (const bot of BOTS.filter((b) => !played.has(b.id)).slice(0, Math.max(0, 5 - played.size))) {
      results.push((await botPlayModeWeek(sb, bot, now)) ?? `${bot.name} daily mode: already played`);
    }
    if (played.size >= 5) results.push(`daily mode: ${played.size} tries today, no backfill needed`);
  } catch (e) {
    results.push(`daily mode error: ${(e as Error).message}`);
  }

  // ── The bots' activity (also run all day by scripts/bots/tick.ts) ──────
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
 * Bots play the board's real draft, one after another, until `needed` of them
 * have won (or every bot has had its tries). Every game is saved, losses
 * included, exactly like a person's: the board shows only winners, but a
 * bot's record shows everything it played.
 */
async function playBoard(
  sb: SupabaseClient,
  bots: Bot[],
  needed: number,
  /** Spread the games over today (from this time) rather than all at 11:50 PM. */
  dayStart: Date | null,
  play: (bot: Bot, attempt: number) => ReturnType<typeof playBotBoardGame>,
): Promise<string[]> {
  const log: string[] = [];
  let winners = 0;
  for (const bot of bots) {
    if (winners >= needed) break;
    for (let attempt = 0; attempt < TRIES_PER_BOT; attempt++) {
      const game = play(bot, attempt);
      if (!game) {
        log.push(`${bot.name}: no draft`);
        break;
      }
      const now = Date.now();
      const from = dayStart ? dayStart.getTime() : now - 6 * 3_600_000;
      game.played_at = new Date(from + Math.random() * (now - from)).toISOString();
      const { data: saved, error } = await sb.from("games").insert(game).select("id").single();
      if (error || !saved) {
        log.push(`${bot.name}: ${error?.message ?? "not saved"}`);
        break;
      }
      // Paid like anyone's Daily or Weekly game (no rating: those boards aren't rated).
      await rewardGame(sb, bot.id, saved.id as string, "cpu", undefined, undefined, undefined, {
        moveCpu: false,
        aiGm: true,
      }).catch((e: Error) => log.push(`${bot.name}: not rewarded (${e.message})`));
      log.push(`${bot.name}: ${game.user_won ? "won" : "lost"} ${game.series_result} (${game.user_avg_rating})`);
      if (game.user_won) {
        winners++;
        break;
      }
    }
  }
  return log;
}

/** How many times a bot replays the board's draft trying to win it (a person can replay too). */
const TRIES_PER_BOT = 3;

import "server-only";
/**
 * An online AI GM's daily rounds, as a person would play them: today's Daily
 * Draft and this week's Weekly Challenge (one try each, win or lose, on the
 * boards like anyone's). Each is played once, at the bot's own time of day
 * (botTick), and skipped if it's already done. Bots don't play the daily
 * puzzles (Higher or Lower, Power Golf, Rescue Job): those boards are people only.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { dailyTheme } from "@/domain/progression/dailyThemes";
import { currentDay, dayStartUtc } from "@/domain/progression/missions";
import { currentChallenge } from "@/domain/progression/weeklyChallenge";
import type { Bot } from "@/domain/pvp/bots";
import { playBotBoardGame } from "./botGames";
import { rewardGame } from "./rewards";

/** Saves a bot's Daily Draft or Weekly Challenge game and pays it like a person's (those boards aren't rated). */
async function saveBoardGame(
  db: SupabaseClient,
  bot: Bot,
  what: string,
  game: ReturnType<typeof playBotBoardGame>,
): Promise<string> {
  if (!game) return `${bot.name} ${what}: no draft`;
  const { data, error } = await db.from("games").insert(game).select("id").single();
  if (error || !data) return `${bot.name} ${what}: ${error?.message ?? "not saved"}`;
  const paid = await rewardGame(db, bot.id, data.id as string, "cpu", undefined, undefined, undefined, {
    moveCpu: false,
    aiGm: true,
  }).catch((e: Error) => e);
  return `${bot.name} ${what}: ${game.user_won ? "won" : "lost"} ${game.series_result} (${game.user_avg_rating})${
    paid instanceof Error ? `, not paid (${paid.message})` : ` +${paid.total}c`
  }`;
}

/** Plays whatever of the bot's daily rounds it hasn't played yet. Returns what it did. */
export async function botPlayDailies(db: SupabaseClient, bot: Bot, now: Date): Promise<string[]> {
  const log: string[] = [];
  const day = currentDay();
  const { theme } = dailyTheme(now);
  const challenge = currentChallenge(now);

  const [daily, weekly] = await Promise.all([
    db
      .from("games")
      .select("id", { count: "exact", head: true })
      .eq("user_id", bot.id)
      .eq("category", theme.id)
      .eq("mode", "cpu")
      .is("challenge_week", null)
      .gte("played_at", dayStartUtc(now).toISOString()),
    db
      .from("games")
      .select("id", { count: "exact", head: true })
      .eq("user_id", bot.id)
      .eq("challenge_week", challenge.week),
  ]);
  if (daily.error || weekly.error) return [`${bot.name} dailies: ${(daily.error ?? weekly.error)!.message}`];

  if ((daily.count ?? 0) === 0)
    log.push(
      await saveBoardGame(
        db,
        bot,
        "Daily Draft",
        playBotBoardGame(bot.id, bot.skill, `daily-${day}-${bot.id}`, { kind: "daily" }),
      ),
    );
  if ((weekly.count ?? 0) === 0)
    log.push(
      await saveBoardGame(
        db,
        bot,
        "Weekly Challenge",
        playBotBoardGame(bot.id, bot.skill, `weekly-${challenge.week}-${bot.id}`, {
          kind: "weekly",
          week: challenge.week,
          category: challenge.category,
        }),
      ),
    );

  return log;
}

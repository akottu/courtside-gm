import "server-only";
/**
 * An online AI GM's daily rounds, as a person would play them: today's Daily
 * Draft and this week's Weekly Challenge (one try each, win or lose, on the
 * boards like anyone's), and the three daily puzzles (Higher or Lower, Beat
 * the Number, Rescue Job: rated and paid like anyone's first try). Each is
 * played once, at the bot's own time of day (botTick), and skipped if it's
 * already done.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { dailyBeatId, makeBeatPuzzle, type BeatPuzzle } from "@/domain/modes/beatTheNumber";
import { dailyRatedId } from "@/domain/modes/dailyRatings";
import { dailyRunSeed, higherLowerRun } from "@/domain/modes/higherLower";
import { dailyPuzzleId } from "@/domain/modes/puzzleIds";
import { makeRescuePuzzle, rescueMovesAs, type RescuePuzzle } from "@/domain/modes/rescueJob";
import { dailyTheme } from "@/domain/progression/dailyThemes";
import { currentDay, dayStartUtc } from "@/domain/progression/missions";
import { currentChallenge } from "@/domain/progression/weeklyChallenge";
import { botBeatPicks, botHigherLowerGuesses } from "@/domain/pvp/botPuzzles";
import type { Bot } from "@/domain/pvp/bots";
import type { Player } from "@/domain/types";
import { recordBeat } from "./beatTheNumber";
import { playBotBoardGame } from "./botGames";
import { recordRun } from "./higherLower";
import { recordRescue } from "./rescueJob";
import { rewardGame } from "./rewards";

/** The day's puzzles, built once per pass however many bots play them (building one runs many series). */
const built = new Map<string, { hl: Player[]; beat: BeatPuzzle; rescue: RescuePuzzle }>();
function puzzlesFor(day: string) {
  let p = built.get(day);
  if (!p) {
    built.clear();
    p = {
      hl: higherLowerRun(dailyRunSeed(day)),
      beat: makeBeatPuzzle(dailyBeatId(day)),
      rescue: makeRescuePuzzle(dailyPuzzleId(day)),
    };
    built.set(day, p);
  }
  return p;
}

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
  const puzzleIds = (["higher-lower", "beat-the-number", "rescue-job"] as const).map((f) => dailyRatedId(f, day));

  const [daily, weekly, puzzles] = await Promise.all([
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
    db.from("puzzle_attempts").select("puzzle_id").eq("user_id", bot.id).in("puzzle_id", puzzleIds),
  ]);
  if (daily.error || weekly.error || puzzles.error)
    return [`${bot.name} dailies: ${(daily.error ?? weekly.error ?? puzzles.error)!.message}`];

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

  const done = new Set((puzzles.data ?? []).map((r) => r.puzzle_id as string));
  if (done.size === puzzleIds.length) return log;
  const p = puzzlesFor(day);
  const seed = `bot-puzzle-${day}-${bot.id}`;
  if (!done.has(puzzleIds[0])) {
    const out = await recordRun(
      db,
      bot.id,
      dailyRunSeed(day),
      botHigherLowerGuesses(dailyRunSeed(day), bot.skill, seed, p.hl),
    ).catch((e: Error) => e);
    log.push(`${bot.name} Higher or Lower: ${out instanceof Error ? out.message : `streak ${out.streak}`}`);
  }
  if (!done.has(puzzleIds[1])) {
    const out = await recordBeat(db, bot.id, day, botBeatPicks(p.beat, bot.skill, seed)).catch((e: Error) => e);
    log.push(
      `${bot.name} Beat the Number: ${out instanceof Error ? out.message : out.won ? `won for $${out.cost} (par ${out.par})` : "lost"}`,
    );
  }
  if (!done.has(puzzleIds[2])) {
    const moves = rescueMovesAs(p.rescue, bot.skill, seed);
    const out = moves ? await recordRescue(db, bot.id, day, moves).catch((e: Error) => e) : new Error("no line");
    log.push(
      `${bot.name} Rescue Job: ${out instanceof Error ? out.message : out.won ? "rescued" : "lost"} ${out instanceof Error ? "" : out.seriesResult}`.trim(),
    );
  }
  return log;
}

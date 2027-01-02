/**
 * The AI GMs' games, saved and rated: each bot plays a mode as its entry in BOT_MODE_PLAYS plays it
 * (src/domain/pvp/botModes.ts), and the row is saved like any other game, so a bot's game opens as a full recap,
 * then paid and rated like a person's (src/server/rewards). Also the bots' Daily Draft and Weekly Challenge
 * (playBotBoardGame) and their try at the Daily Mode.
 *
 * Run from GitHub Actions (src/server/botTick, the nightly backfill), never from a Vercel route on a timer.
 */
import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { CpuDifficulty } from "@/domain/cpu/cpu";
import { createDraft, createDraftFromPool, type DraftState } from "@/domain/draft/draft";
import { getPool } from "@/domain/players/pools";
import { challengeCpu, dailyCpu } from "@/domain/progression/boardLevels";
import { dailyTheme } from "@/domain/progression/dailyThemes";
import { currentModeWeek, easternDay, modeWeekDay } from "@/domain/progression/modeOfTheWeek";
import { challengeSeed } from "@/domain/progression/weeklyChallenge";
import { BOT_MODES, type BotMode, type BotModePlay } from "@/domain/pvp/botModeKinds";
import { BOT_MODE_PLAYS } from "@/domain/pvp/botModes";
import { botCpuGameRow, opponentFor, playBotDraft, type BotCpuGameRow, type PoolCheck } from "@/domain/pvp/botPlay";
import type { Bot } from "@/domain/pvp/bots";
import { random, withSeed } from "@/domain/rng";
import { rewardGame } from "./rewards";
import { playablePools } from "./serverPoolCheck";

/**
 * A bot's own Daily Draft or Weekly Challenge: the draft a person gets (the
 * day's pool; or the week's seeded draw of 80+ players against an All-NBA
 * CPU), played out by the bot and saved exactly like a person's game, win or
 * lose. Returns null if today's pool is too small.
 */
export function playBotBoardGame(
  botId: string,
  botSkill: CpuDifficulty,
  seed: string,
  board: { kind: "daily" } | { kind: "weekly"; week: string; category: string },
): BotCpuGameRow | null {
  let start: DraftState;
  if (board.kind === "daily") {
    const daily = dailyTheme();
    if (daily.pool.length < 10) return null;
    start = withSeed(seed, () =>
      createDraftFromPool(daily.theme.id, daily.pool, ["user"], false, dailyCpu(daily.dateLabel)),
    );
  } else {
    // The week's draw, as everyone gets it; then the bot's own choices.
    start = withSeed(challengeSeed(board.week), () =>
      createDraft(
        board.category,
        getPool(board.category).filter((p) => p.rating >= 80),
      ),
    );
    start.difficulty = challengeCpu(board.week);
  }
  return withSeed(seed, () => finishBoardGame(botId, botSkill, seed, start, board));
}

function finishBoardGame(
  botId: string,
  botSkill: CpuDifficulty,
  seed: string,
  start: DraftState,
  board: { kind: "daily" } | { kind: "weekly"; week: string },
): BotCpuGameRow | null {
  const d = playBotDraft(start, botSkill);
  if (d.phase !== "done") return null;
  return botCpuGameRow(botId, d, `bot-board-${seed}`, board.kind === "weekly" ? board.week : null);
}

/** A run's next round for a bot: its wins in a row in `mode` since its last loss, plus one. */
async function nextRunRound(db: SupabaseClient, botId: string, mode: string): Promise<number> {
  const { data: past } = await db
    .from("games")
    .select("user_won")
    .eq("mode", mode)
    .eq("user_id", botId)
    .order("played_at", { ascending: false })
    .limit(50);
  const streak = (past ?? []).findIndex((g) => !g.user_won);
  return 1 + (streak === -1 ? (past ?? []).length : streak);
}

/** Plays and saves a bot's whole run (Survivor), each round rated against that round's CPU level. */
async function playAndSaveBotRun(
  db: SupabaseClient,
  bot: Bot,
  mode: string,
  run: NonNullable<BotModePlay["run"]>,
  seed: string,
  canPlay: PoolCheck,
  playedAt?: string,
): Promise<string> {
  const rounds = run(bot.id, bot.skill, seed, canPlay);
  if (!rounds) return `${bot.name} ${mode}: no pool fit`;
  let coins = 0;
  for (const { level, game } of rounds) {
    if (playedAt) game.played_at = playedAt;
    const { data, error } = await db
      .from("games")
      .insert(game as unknown as Record<string, unknown>)
      .select("id")
      .single();
    if (error || !data) return `${bot.name} ${mode}: ${error?.message ?? "not saved"}`;
    const reward = await rewardGame(db, bot.id, data.id as string, "mode", level, undefined, undefined, {
      moveCpu: false,
      aiGm: true,
    }).catch((e: Error) => e);
    if (reward instanceof Error) return `${bot.name} ${mode}: saved, not rewarded (${reward.message})`;
    coins += reward.total;
  }
  const last = rounds[rounds.length - 1];
  return `${bot.name} ${mode}: ${last.game.user_won ? `survived ${rounds.length}` : `out in round ${last.round}`} +${coins}c`;
}

/**
 * A bot plays one game of `mode` against a CPU near its level (or the level its round of a run plays), saves it
 * like anyone's game, and rates it (its rating moves; the CPU's doesn't, since only games against people move a
 * CPU's rating). Returns a line for the log.
 */
export async function playAndSaveBotGame(
  db: SupabaseClient,
  bot: Bot,
  mode: BotMode | "standard",
  seed: string,
  playedAt?: string,
  /** Daily Mode: the day's pool and CPU level, and the try the game counts as. */
  week?: { id: string; day: string; pool: string; cpu: CpuDifficulty },
): Promise<string> {
  const play: BotModePlay = BOT_MODE_PLAYS[mode];
  const round = play.runRound ? play.runRound(await nextRunRound(db, bot.id, mode)) : 1;
  // Bots draft only in pools they own, as people do: buying pools (botShop) opens more.
  const canPlay = await playablePools(db, bot.id);
  if (play.run) return playAndSaveBotRun(db, bot, mode, play.run, seed, canPlay, playedAt);
  // A run's round plays its own CPU level (and is rated against it); the 1v1 modes one near the bot's.
  const opponent =
    week?.cpu ?? (play.opponent ? play.opponent(round) : opponentFor(bot.skill, random(`${seed}:opponent`)));
  const game = play.play({
    botId: bot.id,
    botSkill: bot.skill,
    seed,
    round,
    opponent,
    pool: week?.pool,
    canPlay,
  });
  if (!game) return `${bot.name} ${mode}: no pool fit`;
  if (playedAt) game.played_at = playedAt;
  const { data, error } = await db
    .from("games")
    .insert(game as Record<string, unknown>)
    .select("id")
    .single();
  if (error || !data) return `${bot.name} ${mode}: ${error?.message ?? "not saved"}`;
  if (week) {
    // The bot's try today, already played: it goes on the day's board like anyone's.
    const entry = await db
      .from("mode_week_entries")
      .insert({ week: week.id, day: week.day, user_id: bot.id, game_id: data.id });
    if (entry.error) return `${bot.name} ${mode}: saved, not on the week's board (${entry.error.message})`;
  }
  // Paid and rated like anyone's game: game coins, Gauntlet levels, streak and
  // missions (src/server/rewards). Its rating moves; the CPU's doesn't.
  const reward = await rewardGame(
    db,
    bot.id,
    data.id as string,
    play.flow ?? "mode",
    opponent,
    play.ratedRun?.(game),
    play.ratesRound ? round : undefined,
    { moveCpu: false, aiGm: true },
  ).catch((e: Error) => e);
  if (reward instanceof Error) return `${bot.name} ${mode}: saved, not rewarded (${reward.message})`;
  const rated = reward.rating;
  return `${bot.name} ${mode} vs ${opponent}: ${game.user_won ? "won" : "lost"} ${game.series_result}${
    rated ? ` (${rated.change >= 0 ? "+" : ""}${rated.change})` : ""
  } +${reward.total}c`;
}

const isBotMode = (m: string): m is BotMode => (BOT_MODES as readonly string[]).includes(m);

/**
 * A bot's try at today's Daily Mode, once a day: the day's mode, pool and CPU
 * level, saved and put on the day's board like a person's try.
 * Null when it has already played today (or the week's mode isn't one bots play).
 */
export async function botPlayModeWeek(db: SupabaseClient, bot: Bot, now: Date): Promise<string | null> {
  const week = currentModeWeek(now);
  const run = modeWeekDay(week, easternDay(now));
  if (!isBotMode(run.mode)) return null;
  const { data: had, error } = await db
    .from("mode_week_entries")
    .select("game_id")
    .eq("week", week.id)
    .eq("day", run.day)
    .eq("user_id", bot.id)
    .limit(1);
  if (error) return `${bot.name} daily mode: ${error.message}`;
  if ((had ?? []).length > 0) return null;
  const line = await playAndSaveBotGame(db, bot, run.mode, `${run.seed}:${bot.id}`, now.toISOString(), {
    id: week.id,
    day: run.day,
    pool: run.pool,
    cpu: run.cpu,
  });
  return `daily mode: ${line}`;
}

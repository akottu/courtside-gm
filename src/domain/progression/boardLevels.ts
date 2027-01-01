import type { CpuTier } from "@/domain/cpu/cpu";
import { random, withSeed } from "@/domain/rng";

/**
 * The CPU level each prize board plays, drawn from its range once per day
 * (Daily Draft; Daily Mode from DAILY_MODE_FROM) or week (Weekly Challenge; the
 * Weekly Mode before it), so everyone on
 * one board faces the same CPU. Each board's range starts at its first new
 * day or week; before it, the board's old level stands.
 */
export const BOARD_LEVELS = {
  /** Starter, All-Star or All-NBA (3-5). */
  daily: ["starter", "all-star", "superstar"],
  /** All-Star, All-NBA or Hall of Fame (4-6). */
  challenge: ["all-star", "superstar", "hall-of-fame"],
  /** All-NBA, Hall of Fame or Legend (5-7). */
  modeWeek: ["superstar", "hall-of-fame", "legend"],
} as const satisfies Record<string, readonly CpuTier[]>;

export type Board = keyof typeof BOARD_LEVELS;

/** The first Eastern day of the new board rules: Sunday Dec 13, 2026, when that week's Weekly Challenge starts. */
export const BOARD_RULES_FROM = "2026-12-13";
/** The first Weekly Challenge on the new rules: its range, and a fresh roll each try. */
export const CHALLENGE_RULES_FROM = "2026-W51";
/** The first Weekly Mode (weeks start Thursdays) on its range. */
export const MODE_WEEK_LEVELS_FROM = "2026-12-17";

/** A board's level for one day or week (`id`: "2026-12-13", "2026-W51"), the same for everyone. */
export function boardLevel(board: Board, id: string): CpuTier {
  const levels: readonly CpuTier[] = BOARD_LEVELS[board];
  return withSeed(`board-level:${board}:${id}`, () => levels[Math.floor(random("level") * levels.length)]);
}

/** The Daily Draft's CPU on an Eastern day ("2026-12-13"): Starter until the new rules. */
export const dailyCpu = (day: string): CpuTier => (day >= BOARD_RULES_FROM ? boardLevel("daily", day) : "starter");

/** A Weekly Challenge's CPU ("2026-W51"): All-NBA until the new rules. */
export const challengeCpu = (week: string): CpuTier =>
  week >= CHALLENGE_RULES_FROM ? boardLevel("challenge", week) : "superstar";

/**
 * Whether a Weekly Challenge gives each try its own roll: the pool stays the
 * week's, but the CPU's bids and the series are drawn fresh, so trying again
 * is practice, not a search for the lineup that wins the same series.
 */
export const challengeFreshRolls = (week: string): boolean => week >= CHALLENGE_RULES_FROM;

/** The Weekly Mode's CPU for a week that starts on or after its new rules (`id`: its Thursday, "2026-12-17"). */
export const modeWeekCpu = (id: string): CpuTier | null =>
  id >= MODE_WEEK_LEVELS_FROM ? boardLevel("modeWeek", id) : null;

/** Whether the Daily Draft of an Eastern day ranks every game (wins, then margin), not only wins. */
export const dailyRanksLosses = (day: string): boolean => day >= BOARD_RULES_FROM;

/**
 * A series' margin from the player's side: +3 for a 4-1 win, -3 for a 1-4 loss
 * (results are saved winner first, "4-1"). How the prize boards rank a game.
 */
export function seriesMargin(seriesResult: string, won: boolean): number {
  const [a, b] = seriesResult.split("-").map(Number);
  const gap = Math.abs((a || 0) - (b || 0));
  return won ? gap : 0 - gap;
}

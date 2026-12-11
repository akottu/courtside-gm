/**
 * Pools a game may be played in without owning them, because everyone plays
 * them that day: the daily draft's pool (Standard), this week's challenge pool
 * (a game saved with its week), and the Mode of the Week's pool in that mode.
 * The server lets a game in a locked pool through when one of these holds
 * (src/server/gameSave.ts).
 */
import { dailyTheme } from "./dailyThemes";
import { currentModeWeekDay } from "./modeOfTheWeek";
import { currentChallenge } from "./weeklyChallenge";

/**
 * Whether a game of `mode` ("standard" for Standard) in `pool`, saved with
 * `challengeWeek` (or null), is one everyone could play at `at`.
 */
export function poolOpenToEveryone(mode: string, pool: string, challengeWeek: string | null, at: Date): boolean {
  if (mode === "standard") {
    if (dailyTheme(at).theme.id === pool) return true;
    const challenge = currentChallenge(at);
    if (challengeWeek !== null && challenge.week === challengeWeek && challenge.category === pool) return true;
  }
  const week = currentModeWeekDay(at);
  return week.mode === mode && week.pool === pool;
}

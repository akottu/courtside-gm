/**
 * How many players a pool needs for a game of each mode against the CPU:
 * every side's roster has to be fillable from it. A pool that's too small
 * leaves someone short (Package Deal once drew 5 pairs from an 11-player
 * pool, so one side only got two pairs).
 */
import { gameMode } from "./modes";

/**
 * Players a pool needs for `modeId`: the rated mode's own pool size (GAME_MODES: Full GM's 26, Blacktop's 6, the
 * pair modes' and Snake Draft's 12), and a 5-a-side game's 10 for any other mode (Standard's, which gameMode
 * falls back to).
 */
export function poolPlayersNeeded(modeId: string): number {
  return gameMode(modeId).poolSize;
}

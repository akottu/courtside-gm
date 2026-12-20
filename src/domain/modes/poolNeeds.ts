/**
 * How many players a pool needs for a game of each mode against the CPU:
 * every side's roster has to be fillable from it. A pool that's too small
 * leaves someone short (Package Deal once drew 5 pairs from an 11-player
 * pool, so one side only got two pairs).
 */
import { BLACKTOP_POOL_SIZE } from "./blacktop";
import { GM_POOL_SIZE } from "./fullGm";
import { PACKAGE_PAIRS } from "./packageDeal";
import { GIVE_TAKE_PAIRS } from "./giveAndTake";
import { SNAKE_POOL_SIZE } from "./snakeDraft";

/** Players a pool needs for `modeId` (5-a-side modes need 10). */
export function poolPlayersNeeded(modeId: string): number {
  if (modeId === "full-gm") return GM_POOL_SIZE;
  if (modeId === "package-deal") return PACKAGE_PAIRS * 2;
  if (modeId === "give-and-take") return GIVE_TAKE_PAIRS * 2;
  if (modeId === "blacktop") return BLACKTOP_POOL_SIZE;
  if (modeId === "snake-draft") return SNAKE_POOL_SIZE;
  return 10;
}

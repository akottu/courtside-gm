/**
 * Falling Price: the standard 5-man, $25 draft as a live Dutch auction. Each
 * player opens at a price (a 3-2-1 countdown at that price first), then the
 * price drops $1 a tick; the first GM to grab him pays the price on the clock.
 * Nobody by $0 and he goes to the back. Against the CPU the clock runs in the
 * browser; head-to-head (live only) the server keeps it, from when the player
 * came up (src/server/matchServer.ts, op "grab").
 */

/** How often the price drops a dollar. */
export const FALLING_TICK_MS = 750;
/** Highest a player opens at. */
export const FALLING_MAX_START = 15;
/** The countdown before the price starts falling: 3, 2, 1, a beat each. */
export const FALLING_COUNTDOWN = 3;
export const FALLING_COUNT_MS = 800;
/** Head-to-head: a moment to see who's up before the countdown starts (and for the network). */
export const FALLING_LEAD_IN_MS = 1200;

/** What a player opens at: the richer side's money, up to FALLING_MAX_START. */
export const fallingOpenPrice = (budgetA: number, budgetB: number) =>
  Math.max(0, Math.min(FALLING_MAX_START, Math.max(budgetA, budgetB)));

/**
 * The price `elapsedMs` after the player came up, head-to-head: the opening
 * price through the lead-in and the countdown, then a dollar a tick down to $0.
 */
export function fallingPriceAt(elapsedMs: number, start: number): number {
  const falling = elapsedMs - FALLING_LEAD_IN_MS - FALLING_COUNTDOWN * FALLING_COUNT_MS;
  if (falling < 0) return start;
  return Math.max(0, start - Math.floor(falling / FALLING_TICK_MS));
}

/** Where the countdown is (3, 2, 1), or 0 once the price is falling; null during the lead-in. */
export function fallingCountAt(elapsedMs: number): number | null {
  if (elapsedMs < FALLING_LEAD_IN_MS) return null;
  const into = elapsedMs - FALLING_LEAD_IN_MS;
  return Math.max(0, FALLING_COUNTDOWN - Math.floor(into / FALLING_COUNT_MS));
}

/** How long a player stays up head-to-head: lead-in, countdown, every dollar down to $0, then one more tick at $0. */
export const fallingRoundMs = (start: number) =>
  FALLING_LEAD_IN_MS + FALLING_COUNTDOWN * FALLING_COUNT_MS + (start + 1) * FALLING_TICK_MS;

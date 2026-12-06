import type { CpuTier } from "@/domain/cpu/cpu";
import { STARTING_BUDGET } from "@/domain/types";

/**
 * Cinderella: you're the 16 seed in a six-round tournament. Every round is a
 * fresh draft and a best-of-7 against a better-seeded CPU GM, who always has
 * the full budget; you start with far less and each win adds a little. One
 * loss and the run is over; win all six and you've cut down the nets. Upsets
 * are the point, so the series is played with the usual luck.
 */

/** Your budget in the first round. */
export const CINDERELLA_START_BUDGET = 10;
/** What each win adds to it, up to the full budget. */
export const CINDERELLA_RAISE = 3;

/** The six rounds: their names and the CPU level faced in each. */
export const CINDERELLA_ROUNDS: { name: string; short: string; difficulty: CpuTier }[] = [
  { name: "Round of 64", short: "R64", difficulty: "pro" },
  { name: "Round of 32", short: "R32", difficulty: "starter" },
  { name: "Sweet 16", short: "S16", difficulty: "all-star" },
  { name: "Elite Eight", short: "E8", difficulty: "superstar" },
  { name: "Final Four", short: "F4", difficulty: "hall-of-fame" },
  { name: "Championship", short: "Final", difficulty: "legend" },
];

/** Rounds in a full run (win them all to take the title). */
export const CINDERELLA_ROUND_COUNT = CINDERELLA_ROUNDS.length;

/** The round (1 = the first) clamped into the tournament. */
const clampRound = (round: number) => Math.min(Math.max(Math.floor(round) || 1, 1), CINDERELLA_ROUND_COUNT);

/** Round `round`'s name and CPU level. */
export function cinderellaRound(round: number): { name: string; short: string; difficulty: CpuTier } {
  return CINDERELLA_ROUNDS[clampRound(round) - 1];
}

/** Your budget in round `round`: the start, plus the raise for every win before it, never past the full budget. */
export function cinderellaBudget(round: number): number {
  return Math.min(STARTING_BUDGET, CINDERELLA_START_BUDGET + CINDERELLA_RAISE * (clampRound(round) - 1));
}

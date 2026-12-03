/**
 * The result of a rated game against a CPU level, as the server returns it
 * and the results screen shows it. The rating itself is worked out on the
 * server (server/cpuRating.ts).
 */
import type { CpuTier } from "./cpu";

export interface CpuRatingResult {
  /** The rating (mode) it moved. */
  format: string;
  tier: CpuTier;
  before: number;
  after: number;
  change: number;
  /** The CPU level's rating going in. */
  cpuRating: number;
  /** Playoff Run: each series you played, in order, and what it did to your rating. */
  steps?: { tier: CpuTier; won: boolean; change: number; cpuRating: number }[];
}

/** One series of a Playoff Run against the CPUs: who it was against and whether you won it. */
export interface RunSeries {
  tier: CpuTier;
  won: boolean;
}

/**
 * A Playoff Run's series from its saved result ("rounds won"-"0 champion / 1 out")
 * when every round was against one CPU level, as an AI GM's run is: each round
 * won, then the one lost (none for a champion).
 */
export function runAgainstOneLevel(seriesResult: string, champion: boolean, tier: CpuTier): RunSeries[] {
  const won = Math.max(0, Number(seriesResult.split("-")[0]) || 0);
  return [...Array.from({ length: won }, () => ({ tier, won: true })), ...(champion ? [] : [{ tier, won: false }])];
}

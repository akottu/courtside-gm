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

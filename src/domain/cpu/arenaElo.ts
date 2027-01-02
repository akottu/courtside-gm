/**
 * Ratings for the CPU levels from the arena's head-to-head results (src/domain/cpu/cpuArena arena): the ratings
 * each level is aimed at, the win chance a rating edge means, and fitting the ratings that best explain a matrix
 * of results. Used by scripts/cpu/cpu-elo.ts and fit-ratings.ts.
 */
import type { CpuTier } from "./cpu";

export const ELO_TARGETS: Record<CpuTier, number> = {
  rookie: 300,
  pro: 600,
  starter: 900,
  "all-star": 1200,
  superstar: 1500,
  "hall-of-fame": 1800,
  legend: 2100,
};

/** The win chance a rating edge means on a scale (src/domain/pvp/rating: 400 is classic Elo). */
export const expected = (edge: number, scale: number) => 1 / (1 + Math.pow(10, -edge / scale));

/**
 * Ratings that best explain the head-to-head matrix (Bradley–Terry by
 * gradient ascent on the log-likelihood). Ratings only measure differences,
 * so the mean is pinned to the targets' mean (1200).
 */
export function fitElo(p: number[][], scale: number): number[] {
  const n = p.length;
  const r = new Array(n).fill(0);
  const clamp = (x: number) => Math.min(1 - 1e-6, Math.max(1e-6, x));
  for (let it = 0; it < 20000; it++) {
    const grad = new Array(n).fill(0);
    for (let i = 0; i < n; i++)
      for (let j = 0; j < n; j++) {
        if (i === j) continue;
        grad[i] += clamp(p[i][j]) - expected(r[i] - r[j], scale);
      }
    for (let i = 0; i < n; i++) r[i] += (scale / 10) * grad[i];
  }
  const mean = r.reduce((a, b) => a + b, 0) / n;
  const targetMean = Object.values(ELO_TARGETS).reduce((a, b) => a + b, 0) / n;
  return r.map((x) => Math.round(x - mean + targetMean));
}

/**
 * The solo Gauntlet's CPU levels' starting ratings ("solo-gauntlet"): each
 * round is a Standard draft against a level, but the series goes to the
 * higher team score, no luck (src/domain/simulation/simulation
 * simulateScoredSeries). So every pair of levels drafts Standard in the CPU
 * arena, the higher team score wins (chemistry, then the first side, on a
 * tie), and ratings are fitted to that with Legend pinned at 2100, like every
 * head-to-head mode's.
 *
 *   N=60 npx tsx scripts/cpu/gauntlet-ratings.ts
 */
import { CPU_TIER_IDS } from "@/domain/cpu/cpu";
import { duelDraft, ELO_TARGETS } from "@/domain/cpu/cpuArena";
import { chemistryBoost } from "@/domain/draft/chemistry";
import { RATING_SCALE } from "@/domain/pvp/rating";
import { teamStrength } from "@/domain/simulation/simulation";

const N = Number(process.env.N ?? 60);
const n = CPU_TIER_IDS.length;
const tenths = (x: number) => Math.round(x * 10);

/** 1 when the user side's team takes a no-luck series, else 0. */
function userTakesIt(i: number, j: number, seed: string): number {
  const s = duelDraft("standard", CPU_TIER_IDS[i], CPU_TIER_IDS[j], seed);
  const uc = chemistryBoost(s.userRoster, s.category);
  const cc = chemistryBoost(s.cpuRoster, s.category);
  const u = tenths(teamStrength(s.userRoster) + uc);
  const c = tenths(teamStrength(s.cpuRoster) + cc);
  return u !== c ? Number(u > c) : tenths(uc) !== tenths(cc) ? Number(tenths(uc) > tenths(cc)) : 1;
}

const p = Array.from({ length: n }, () => new Array(n).fill(0.5));
for (let i = 0; i < n; i++)
  for (let j = i + 1; j < n; j++) {
    let won = 0;
    for (let g = 0; g < N; g++) {
      const seed = `gr:${i}:${j}:${g}`;
      won += g % 2 === 0 ? userTakesIt(i, j, seed) : 1 - userTakesIt(j, i, seed);
    }
    p[i][j] = won / N;
    p[j][i] = 1 - p[i][j];
    process.stderr.write(`${CPU_TIER_IDS[i]} v ${CPU_TIER_IDS[j]}: ${(p[i][j] * 100).toFixed(0)}%\n`);
  }

// Fit ratings to the pair results (clipped away from 0 and 1 so a sweep doesn't run off), Legend at 2100.
const r = new Array(n).fill(0);
for (let it = 0; it < 4000; it++) {
  const grad = new Array(n).fill(0);
  for (let i = 0; i < n; i++)
    for (let j = 0; j < n; j++) {
      if (i === j) continue;
      const want = Math.min(0.97, Math.max(0.03, p[i][j]));
      grad[i] += want - 1 / (1 + 10 ** ((r[j] - r[i]) / RATING_SCALE));
    }
  for (let i = 0; i < n; i++) r[i] += 40 * grad[i];
}
const out = Object.fromEntries(
  CPU_TIER_IDS.map((t, i) => [t, Math.round(r[i] - r[n - 1] + ELO_TARGETS.legend)]),
);
console.log(JSON.stringify({ "solo-gauntlet": out }));

/**
 * Sets how sharp each CPU level is in each mode, so the levels play at their
 * target ratings (Rookie 300 … Legend 2100, 300 apart on src/domain/pvp/rating's scale).
 *
 *   npx tsx scripts/cpu/cpu-tune.ts <games per pairing> <mode> [mode ...]
 *
 * For each mode:
 *  1. Eleven sharpness settings (0, 0.1 … 1) play a round robin, and
 *     ratings are fitted to the results, giving rating as a function of
 *     sharpness (smoothed so more sharpness is never rated lower).
 *  2. Legend is full sharpness, pinned at 2100. Every other level gets the
 *     sharpness whose rating is its target. A target below what sharpness 0
 *     reaches can't be met: that level plays at 0 and the shortfall is
 *     reported.
 *  3. The seven levels play their own round robin to check, and everything
 *     is written to scripts/cpu/tuning/<mode>.json.
 *
 * scripts/cpu/cpu-tuning-apply.ts copies the sharpness values into src/domain/cpu/cpuTuning.ts.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { CPU_TIER_IDS } from "@/domain/cpu/cpu";
import { skillAt } from "@/domain/cpu/cpuBrain";
import { ELO_TARGETS, fitElo, matchup, type ArenaMode } from "@/domain/cpu/cpuArena";
import { RATING_SCALE } from "@/domain/pvp/rating";

const games = Number(process.argv[2] ?? 16);
const modes = process.argv.slice(3) as ArenaMode[];
const GRID = [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1];
const LEGEND = ELO_TARGETS.legend;

mkdirSync("scripts/cpu/tuning", { recursive: true });
const who = (x: number) => ({ skill: skillAt(x), name: `s${x.toFixed(3)}` });

function roundRobin(mode: ArenaMode, xs: number[], tag: string): number[][] {
  const n = xs.length;
  const p = Array.from({ length: n }, () => new Array(n).fill(0.5));
  for (let i = 0; i < n; i++)
    for (let j = i + 1; j < n; j++) {
      p[i][j] = matchup(mode, who(xs[i]), who(xs[j]), games, `${tag}:${mode}:${i}:${j}`);
      p[j][i] = 1 - p[i][j];
    }
  return p;
}

/** Pool-adjacent-violators: the closest never-decreasing sequence. */
function monotone(ys: number[]): number[] {
  const blocks: { sum: number; n: number }[] = [];
  for (const y of ys) {
    blocks.push({ sum: y, n: 1 });
    while (
      blocks.length > 1 &&
      blocks[blocks.length - 2].sum / blocks[blocks.length - 2].n >
        blocks[blocks.length - 1].sum / blocks[blocks.length - 1].n
    ) {
      const b = blocks.pop()!;
      blocks[blocks.length - 1].sum += b.sum;
      blocks[blocks.length - 1].n += b.n;
    }
  }
  return blocks.flatMap((b) => new Array(b.n).fill(b.sum / b.n));
}

for (const mode of modes) {
  const t0 = Date.now();
  // 1. Rating by sharpness.
  const gp = roundRobin(mode, GRID, "grid");
  const raw = fitElo(gp, RATING_SCALE);
  const smooth = monotone(raw);
  const shift = LEGEND - smooth[smooth.length - 1];
  const curve = smooth.map((r) => r + shift);

  // 2. Each level's sharpness.
  const sharpness: Record<string, number> = {};
  const notes: string[] = [];
  for (const tier of CPU_TIER_IDS) {
    const goal = ELO_TARGETS[tier];
    if (goal >= curve[curve.length - 1]) {
      sharpness[tier] = 1;
      continue;
    }
    if (goal <= curve[0]) {
      sharpness[tier] = 0;
      if (goal < curve[0] - 25)
        notes.push(`${tier}: can't get down to ${goal}; the weakest setting rates ${Math.round(curve[0])}`);
      continue;
    }
    let k = 0;
    while (k < curve.length - 1 && !(curve[k] <= goal && goal <= curve[k + 1])) k++;
    const span = curve[k + 1] - curve[k];
    const f = span > 0 ? (goal - curve[k]) / span : 0;
    sharpness[tier] = Math.round((GRID[k] + f * (GRID[k + 1] - GRID[k])) * 1000) / 1000;
  }

  // 3. Check the levels against each other.
  const xs = CPU_TIER_IDS.map((t) => sharpness[t]);
  const p = roundRobin(mode, xs, "check");
  const fitted = fitElo(p, RATING_SCALE);
  const top = LEGEND - fitted[fitted.length - 1];
  const elo = fitted.map((r) => r + top); // Legend pinned at 2100
  const result = {
    mode,
    games,
    scale: RATING_SCALE,
    grid: GRID.map((x, i) => ({ sharpness: x, rating: Math.round(curve[i]) })),
    sharpness,
    elo: Object.fromEntries(CPU_TIER_IDS.map((t, i) => [t, elo[i]])),
    beatsNextUp: Object.fromEntries(CPU_TIER_IDS.slice(0, -1).map((t, i) => [t, Math.round(p[i][i + 1] * 1000) / 10])),
    legendBeatsRookie: Math.round(p[CPU_TIER_IDS.length - 1][0] * 1000) / 10,
    notes,
    seconds: Math.round((Date.now() - t0) / 1000),
  };
  writeFileSync(`scripts/cpu/tuning/${mode}.json`, JSON.stringify(result, null, 2));
  console.log(`\n== ${mode} (${result.seconds}s)`);
  console.log("  rating by sharpness: " + result.grid.map((g) => `${g.sharpness}:${g.rating}`).join("  "));
  notes.forEach((n) => console.log("  " + n));
  CPU_TIER_IDS.forEach((t, i) =>
    console.log(
      `  ${t.padEnd(13)} sharpness ${String(sharpness[t]).padEnd(5)} target ${String(ELO_TARGETS[t]).padStart(4)}  got ${String(elo[i]).padStart(5)}  ${i < CPU_TIER_IDS.length - 1 ? `beats next-up ${(p[i][i + 1] * 100).toFixed(0)}% (want 36%)` : ""}`,
    ),
  );
  console.log(`  legend beats rookie ${result.legendBeatsRookie}%`);
}

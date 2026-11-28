/**
 * Sets each level's sharpness in src/domain/cpu/cpuTuning.ts from the rating-by-sharpness
 * curves scripts/cpu/cpu-tune.ts measured (scripts/cpu/tuning/<mode>.json).
 *
 *   npx tsx scripts/cpu/cpu-tuning-apply.ts
 */
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { CPU_TIER_IDS } from "@/domain/cpu/cpu";

const dir = "scripts/cpu/tuning";
const TARGET: Record<string, number> = {
  rookie: 300,
  pro: 600,
  starter: 900,
  "all-star": 1200,
  superstar: 1500,
  "hall-of-fame": 1800,
  legend: 2100,
};

/**
 * Each level's sharpness, read off the mode's rating-by-sharpness curve. When
 * even sharpness 0 rates above Rookie's 300, the mode has less room (more of
 * it is luck), so the seven levels are spread evenly over the room there is,
 * rather than several of them stuck at 0 and playing identically.
 */
function sharpnessFor(grid: { sharpness: number; rating: number }[]): Record<string, number> {
  const floor = grid[0].rating;
  const top = TARGET.legend;
  const goal = (t: string) =>
    floor <= TARGET.rookie ? TARGET[t] : floor + ((TARGET[t] - TARGET.rookie) / (top - TARGET.rookie)) * (top - floor);
  return Object.fromEntries(
    CPU_TIER_IDS.map((t) => {
      const g = goal(t);
      if (t === "legend" || g >= grid[grid.length - 1].rating) return [t, 1];
      if (g <= floor) return [t, 0];
      let k = 0;
      while (k < grid.length - 1 && !(grid[k].rating <= g && g < grid[k + 1].rating)) k++;
      const span = grid[k + 1].rating - grid[k].rating;
      const f = span > 0 ? (g - grid[k].rating) / span : 0;
      const x = grid[k].sharpness + f * (grid[k + 1].sharpness - grid[k].sharpness);
      return [t, Math.round(x * 1000) / 1000];
    }),
  );
}

const modes = readdirSync(dir)
  .filter((f) => f.endsWith(".json") && f !== "report.json")
  .map(
    (f) =>
      JSON.parse(readFileSync(`${dir}/${f}`, "utf8")) as {
        mode: string;
        grid: { sharpness: number; rating: number }[];
      },
  )
  .map((m) => ({ mode: m.mode, sharpness: sharpnessFor(m.grid) }))
  .sort((a, b) => a.mode.localeCompare(b.mode));

const table = (s: Record<string, number>) =>
  `{ ${CPU_TIER_IDS.map((t) => `${t.includes("-") ? `"${t}"` : t}: ${s[t]}`).join(", ")} }`;

writeFileSync(
  "src/domain/cpu/cpuTuning.ts",
  `/**
 * How sharp each CPU level is in each mode, 0 (hopeless) to 1 (the brain at
 * its best): see src/domain/cpu/cpuBrain skillAt for what that means in habits.
 * Written by scripts/cpu/cpu-tuning-apply.ts from the CPU arena's results
 * (scripts/cpu/cpu-tune.ts), so each level plays as close to its target rating
 * (Rookie 300 … Legend 2100) as the mode allows.
 */
import type { CpuTier } from "./cpu";

export type SkillTable = Record<CpuTier, number>;

export const CPU_SKILL: Record<string, SkillTable> = {
${modes.map((m) => `  "${m.mode}": ${table(m.sharpness)},`).join("\n")}
};
`,
);
console.log(`wrote ${modes.length} modes`);

// Where each level's rating starts in each mode: the arena's check
// (scripts/cpu/cpu-elo.ts → report.json), so a mode whose weakest CPU can't get
// down to its target starts that CPU where it really plays. Only CPU levels
// that haven't played anyone yet are moved.
const REPORT = `${dir}/report.json`;
try {
  const report = JSON.parse(readFileSync(REPORT, "utf8")) as Record<string, { rating: Record<string, number> }>;
  // Smoothed so a level never starts below the one beneath it (the check is noisy).
  const start = (r: Record<string, number>) => {
    const blocks: { sum: number; n: number }[] = [];
    for (const t of CPU_TIER_IDS) {
      blocks.push({ sum: r[t], n: 1 });
      while (
        blocks.length > 1 &&
        blocks[blocks.length - 2].sum / blocks[blocks.length - 2].n >
          blocks[blocks.length - 1].sum / blocks[blocks.length - 1].n
      ) {
        const last = blocks.pop()!;
        blocks[blocks.length - 1].sum += last.sum;
        blocks[blocks.length - 1].n += last.n;
      }
    }
    // Levels pooled to one value are spread 25 apart around it, in order.
    return blocks.flatMap((b) =>
      Array.from({ length: b.n }, (_, j) => Math.round(b.sum / b.n + 25 * (j - (b.n - 1) / 2))),
    );
  };
  const rows = Object.entries(report).flatMap(([mode, r]) => {
    const s = start(r.rating);
    return CPU_TIER_IDS.map((t, i) => `  ('${mode}', '${t}', ${s[i]})`);
  });
  // Mystery plays like Standard (the CPU sees every rating).
  if (report.standard) {
    const s = start(report.standard.rating);
    rows.push(...CPU_TIER_IDS.map((t, i) => `  ('mystery', '${t}', ${s[i]})`));
  }
  writeFileSync(
    "db/seed/cpu-ratings-tuned.sql",
    `-- Each CPU level's starting rating in each mode, from the CPU arena
-- (scripts/cpu/cpu-tuning-apply.ts). Run after db/seed/cpu-ratings.sql.
-- Only levels that haven't played anyone yet are moved. Safe to run again.
update public.cpu_ratings c
set rating = v.rating, updated_at = now()
from (values
${rows.join(",\n")}
) as v(mode, tier, rating)
where c.mode = v.mode and c.tier = v.tier and c.wins = 0 and c.losses = 0;
`,
  );
  console.log(`wrote db/seed/cpu-ratings-tuned.sql (${rows.length} rows)`);
} catch {
  console.log("no report.json yet: run scripts/cpu/cpu-elo.ts first for starting ratings");
}

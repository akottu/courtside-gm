/**
 * Places each CPU level on its sealed group mode's learned style, so the
 * levels really are stronger in order, and fits their starting ratings.
 *
 *   N=2000 npx tsx scripts/cpu/sealed-tune.ts sealed-list read-the-room
 *
 * A level's style is a mix of a beginner's habits and the mode's learned
 * style (src/domain/cpu/cpu sealedStyleFor, mix 0 to 1). Groups of eight
 * seats, each at a random mix from 0, 0.1 … 1, draft the mode's real way
 * and play its round robin; ratings are fitted to who finished above whom
 * (Elo, RATING_SCALE), smoothed so more mix never rates lower. Each level
 * then gets the mix whose rating sits at its share of the way from the
 * weakest mix to the strongest (Rookie at the bottom, Legend at the top,
 * evenly between), and its rating there, the Starter anchored at 900.
 * Writes scripts/cpu/tuning/sealed/tune-<mode>.json.
 */
import { writeFileSync } from "node:fs";
import { CPU_TIER_IDS, SEALED_LEARNED, sealedListWith, type SealedStyle } from "@/domain/cpu/cpu";
import { createGroupDraft, resolveGroupDraft } from "@/domain/pvp/groupDraft";
import { playRoundRobin } from "@/domain/pvp/groupRoundRobin";
import { getPool } from "@/domain/players/pools";
import { pickRandomPool } from "@/domain/players/randomPool";
import { RATING_SCALE } from "@/domain/pvp/rating";
import { random, withSeed } from "@/domain/rng";
import type { CategoryId } from "@/domain/types";

const N = Number(process.env.N ?? 600);
const GRID = [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1];
const SEATS = 8;
const modes = (process.argv.slice(2).length ? process.argv.slice(2) : ["sealed-list", "read-the-room"]) as (
  | "sealed-list"
  | "read-the-room"
)[];

/** The style at mix `x` (sealedStyleFor's blend, without the levels' scrub and steadiness habits). */
function styleAt(mode: "sealed-list" | "read-the-room", x: number): SealedStyle {
  const from = { star: 1, role: 1.3, scale: 1, passBelow: 8 };
  const to = SEALED_LEARNED[mode];
  const mix = (k: keyof typeof from) => from[k] + (to[k] - from[k]) * x;
  return { star: mix("star"), role: mix("role"), scale: mix("scale"), passBelow: mix("passBelow"), steady: x >= 0.8 };
}

const out: Record<string, unknown> = {};
for (const mode of modes) {
  const n = GRID.length;
  const wins = GRID.map(() => GRID.map(() => 0));
  const games = GRID.map(() => GRID.map(() => 0));
  for (let g = 0; g < N; g++) {
    withSeed(`stune:${mode}:${g}`, () => {
      const xs = Array.from({ length: SEATS }, (_, i) => Math.floor(random(`stune:${mode}:${g}:x${i}`) * n));
      const category = pickRandomPool(SEATS * 5) as CategoryId;
      const members = xs.map((_, i) => ({ userId: `s${i}`, name: `s${i}` }));
      const start = createGroupDraft(category, getPool(category), members, mode === "read-the-room" ? "median" : undefined);
      const lists = start.seats.map((_, seat) => sealedListWith(start, seat, styleAt(mode, GRID[xs[seat]])));
      const place = playRoundRobin(resolveGroupDraft(start, lists)).place;
      for (let i = 0; i < SEATS; i++)
        for (let j = 0; j < SEATS; j++) {
          if (i === j || xs[i] === xs[j]) continue;
          games[xs[i]][xs[j]] += 1;
          wins[xs[i]][xs[j]] += place[i] < place[j] ? 1 : place[i] === place[j] ? 0.5 : 0;
        }
    });
    process.stderr.write(`${mode} ${g + 1}/${N}\r`);
  }
  // Fit ratings to the pairwise results.
  const r = GRID.map(() => 0);
  for (let it = 0; it < 3000; it++) {
    const grad = GRID.map(() => 0);
    for (let i = 0; i < n; i++)
      for (let j = 0; j < n; j++) {
        if (i === j || games[i][j] === 0) continue;
        const p = 1 / (1 + 10 ** ((r[j] - r[i]) / RATING_SCALE));
        grad[i] += (wins[i][j] - games[i][j] * p) / Math.max(1, games[i][j]);
      }
    for (let i = 0; i < n; i++) r[i] += 20 * grad[i];
  }
  // More mix is never rated lower (running max from the bottom).
  const smooth = r.map((_, i) => Math.max(...r.slice(0, i + 1)));
  const lo = smooth[0];
  const hi = smooth[n - 1];
  const mixFor = (share: number) => {
    const want = lo + share * (hi - lo);
    let k = 0;
    while (k < n - 1 && smooth[k + 1] < want) k++;
    if (k >= n - 1) return { x: 1, rating: hi };
    const span = smooth[k + 1] - smooth[k];
    const f = span > 0 ? (want - smooth[k]) / span : 0;
    return { x: +(GRID[k] + f * (GRID[k + 1] - GRID[k])).toFixed(3), rating: want };
  };
  const levels = CPU_TIER_IDS.map((t, i) => ({ tier: t, ...mixFor(i / (CPU_TIER_IDS.length - 1)) }));
  const anchor = levels.find((l) => l.tier === "starter")!.rating;
  const result = Object.fromEntries(levels.map((l) => [l.tier, { mix: l.x, rating: Math.round(l.rating - anchor + 900) }]));
  out[mode] = { curve: GRID.map((x, i) => [x, Math.round(smooth[i] - anchor + 900)]), levels: result };
  writeFileSync(`scripts/cpu/tuning/sealed/tune-${mode}.json`, JSON.stringify(out[mode], null, 2) + "\n");
  console.log(`\n== ${mode} (${N} groups)`);
  console.log("  rating by mix:", GRID.map((x, i) => `${x}:${Math.round(smooth[i] - anchor + 900)}`).join("  "));
  for (const l of levels) console.log(`  ${l.tier.padEnd(13)} mix ${l.x}  rating ${result[l.tier].rating}`);
}

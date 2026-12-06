/**
 * Teaches the group sealed modes' CPUs what works in each mode, by self-play.
 *
 *   ROUNDS=40 NGROUPS=60 npx tsx scripts/cpu/sealed-learn.ts sealed-list read-the-room
 *
 * For each mode, a list style (src/domain/cpu/cpu SealedStyle: how hard it
 * leans on stars, what it pays role players, how it scales every bid, which
 * players it skips) starts at the Legend's current style. Each round it tries
 * a nudged style in one seat against seven seats of the current best, over
 * GROUPS seeded groups drafted the mode's real way (highest bid in Sealed
 * List, median bid in Read the Room), and keeps the nudge when that seat's
 * team scores higher among the eight on average. The result is the mode's sharpest style;
 * scripts/cpu/tuning/sealed/learn-<mode>.json keeps it with the levels between a
 * beginner's style and it.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { SEALED_STYLES, sealedListWith, type SealedStyle } from "@/domain/cpu/cpu";
import { createGroupDraft, resolveGroupDraft } from "@/domain/pvp/groupDraft";
import { teamStrength } from "@/domain/simulation/simulation";
import { chemistryBoost } from "@/domain/draft/chemistry";
import { getPool } from "@/domain/players/pools";
import { pickRandomPool } from "@/domain/players/randomPool";
import { random, withSeed } from "@/domain/rng";
import type { CategoryId } from "@/domain/types";

const ROUNDS = Number(process.env.ROUNDS ?? 40);
const GROUPS = Number(process.env.NGROUPS ?? 60);
const SEATS = 8;
const modes = process.argv.slice(2).length ? process.argv.slice(2) : ["sealed-list", "read-the-room"];

type Knobs = Required<Pick<SealedStyle, "star" | "role" | "scale" | "passBelow">>;
const KEYS: (keyof Knobs)[] = ["star", "role", "scale", "passBelow"];
const LIMITS: Record<keyof Knobs, [number, number]> = {
  star: [0.5, 3],
  role: [0.2, 2],
  scale: [0.3, 2.5],
  passBelow: [0, 20],
};
const styleOf = (k: Knobs): SealedStyle => ({ ...k, steady: true });

/** The average place (1 best) of a seat playing `test` against seven seats playing `field`. */
function averagePlace(mode: string, test: Knobs, field: Knobs, tag: string): number {
  let total = 0;
  for (let g = 0; g < GROUPS; g++) {
    total += withSeed(`learn:${mode}:${tag}:${g}`, () => {
      const category = pickRandomPool(SEATS * 5) as CategoryId;
      const members = Array.from({ length: SEATS }, (_, i) => ({ userId: `s${i}`, name: `s${i}` }));
      const start = createGroupDraft(category, getPool(category), members, mode === "read-the-room" ? "median" : undefined);
      // The tested seat moves around the table, so it isn't always first in priority.
      const testSeat = g % SEATS;
      const lists = start.seats.map((_, seat) => sealedListWith(start, seat, styleOf(seat === testSeat ? test : field)));
      // Place by team score (what decides most series), not a played-out round robin: far
      // quicker, and free of the series' luck, so small differences between styles show.
      const done = resolveGroupDraft(start, lists);
      const score = done.seats.map((s) => teamStrength(s.roster) + chemistryBoost(s.roster, category));
      return 1 + score.filter((x) => x > score[testSeat]).length + 0.5 * (score.filter((x) => x === score[testSeat]).length - 1);
    });
  }
  return total / GROUPS;
}

mkdirSync("scripts/cpu/tuning", { recursive: true });
for (const mode of modes) {
  const legend = SEALED_STYLES.legend;
  let best: Knobs = { star: legend.star, role: legend.role, scale: legend.scale ?? 1, passBelow: legend.passBelow ?? 8 };
  let step = 0.35;
  const t0 = Date.now();
  for (let round = 0; round < ROUNDS; round++) {
    const key = KEYS[Math.floor(random(`learn:${mode}:key:${round}`) * KEYS.length)];
    const sign = random(`learn:${mode}:sign:${round}`) < 0.5 ? -1 : 1;
    const [lo, hi] = LIMITS[key];
    const span = key === "passBelow" ? 8 : 1;
    const tried: Knobs = { ...best, [key]: Math.min(hi, Math.max(lo, best[key] + sign * step * span)) };
    // Both sides of the comparison see the same groups, so luck cancels out.
    const mine = averagePlace(mode, tried, best, `r${round}`);
    const theirs = averagePlace(mode, best, best, `r${round}`);
    if (mine < theirs - 0.05) best = tried;
    if (round % 10 === 9) step *= 0.7;
    process.stderr.write(`${mode} round ${round + 1}/${ROUNDS}: ${key} ${sign > 0 ? "+" : "-"} → ${mine.toFixed(2)} vs ${theirs.toFixed(2)}\n`);
  }
  // The beginner's habits: Rookie's style. Levels between are mixes of the two.
  const rookie = SEALED_STYLES.rookie;
  const beginner: Knobs = { star: rookie.star, role: rookie.role, scale: rookie.scale ?? 1, passBelow: rookie.passBelow ?? 8 };
  const out = { mode, learned: best, beginner, minutes: (Date.now() - t0) / 60000 };
  writeFileSync(`scripts/cpu/tuning/sealed/learn-${mode}.json`, JSON.stringify(out, null, 2) + "\n");
  console.log(JSON.stringify(out));
}

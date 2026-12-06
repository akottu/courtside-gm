/**
 * Where should each CPU level's rating start in a sealed group mode (Sealed
 * List, Read the Room)? Plays groups of the seven CPU levels plus an eighth
 * Starter seat: every seat hands in the list its level would, the lists
 * settle the draft, the round robin decides the places. Every pair of seats
 * is scored by who finished higher (ties as draws), and Elo ratings
 * (RATING_SCALE) are fitted to it, with the Starter anchored at 900, its
 * head-to-head target, so each mode's levels sit on the scale people are rated on.
 *
 *   N=60 npx tsx scripts/cpu/group-cpu-ratings.ts sealed-list read-the-room
 */
import { CPU_TIER_IDS, generateCpuSealedList, type CpuTier } from "@/domain/cpu/cpu";
import { createGroupDraft, resolveGroupDraft } from "@/domain/pvp/groupDraft";
import { playRoundRobin } from "@/domain/pvp/groupRoundRobin";
import { getPool } from "@/domain/players/pools";
import { pickRandomPool } from "@/domain/players/randomPool";
import { RATING_SCALE } from "@/domain/pvp/rating";
import { withSeed } from "@/domain/rng";
import type { CategoryId } from "@/domain/types";

const SEATS: CpuTier[] = ["starter", ...CPU_TIER_IDS];
const N = Number(process.env.N ?? 40);
const ANCHOR = 900;
const modes = process.argv.slice(2).length ? process.argv.slice(2) : ["sealed-list", "read-the-room"];

/** Each seat's place (1 = best) in one simulated group. */
function placesFor(mode: string, g: number): number[] {
  return withSeed(`gcr-${mode}-${process.env.SEED ?? ""}-${g}`, () => {
    const category = pickRandomPool(SEATS.length * 5) as CategoryId;
    const members = SEATS.map((t, i) => ({ userId: `s${i}`, name: t }));
    const start = createGroupDraft(
      category,
      getPool(category),
      members,
      mode === "read-the-room" ? "median" : undefined,
    );
    const lists = start.seats.map((_, seat) => generateCpuSealedList(start, seat, SEATS[seat]));
    return playRoundRobin(resolveGroupDraft(start, lists)).place;
  });
}

/** Fits ratings to how often each seat finished above each other one. */
function fit(score: number[][]): number[] {
  const r = SEATS.map(() => 0);
  for (let it = 0; it < 4000; it++) {
    const grad = SEATS.map(() => 0);
    for (let i = 0; i < SEATS.length; i++)
      for (let j = 0; j < SEATS.length; j++) {
        if (i === j) continue;
        const p = 1 / (1 + 10 ** ((r[j] - r[i]) / RATING_SCALE));
        grad[i] += score[i][j] / N - p;
      }
    for (let i = 0; i < SEATS.length; i++) r[i] += 40 * grad[i];
    const anchor = r[1 + CPU_TIER_IDS.indexOf("starter")];
    for (let i = 0; i < SEATS.length; i++) r[i] -= anchor;
  }
  return r.map((x) => Math.round(x + ANCHOR));
}

const out: Record<string, Record<string, number>> = {};
for (const mode of modes) {
  const score = SEATS.map(() => SEATS.map(() => 0));
  for (let g = 0; g < N; g++) {
    const place = placesFor(mode, g);
    for (let i = 0; i < SEATS.length; i++)
      for (let j = 0; j < SEATS.length; j++)
        if (i !== j) score[i][j] += place[i] < place[j] ? 1 : place[i] === place[j] ? 0.5 : 0;
    process.stderr.write(`${mode} ${g + 1}/${N}\r`);
  }
  const r = fit(score);
  out[mode] = Object.fromEntries(CPU_TIER_IDS.map((t, i) => [t, r[i + 1]]));
  console.log(`\n== ${mode} (${N} groups)`);
  for (const t of CPU_TIER_IDS) console.log(`  ${t.padEnd(13)} ${out[mode][t]}`);
}
console.log(JSON.stringify(out));

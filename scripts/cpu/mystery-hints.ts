/**
 * Does buying hints help a Mystery CPU? Plays the same CPU level against
 * itself, one side buying hints (src/domain/cpu/mysteryBrain HINT_POLICY), the other
 * not, sides swapped every other draft, and prints the hint buyer's average
 * series win chance and its hint spending.
 *
 *   N=100 T=legend AH=1 BH=0 npx tsx scripts/cpu/mystery-hints.ts
 *   P='{"keepPerSlot":2}' ...   tries another policy
 *   AB=0                        side A sees every player (no Mystery)
 */
import {
  createModeDraft,
  cpuActionFor,
  flipPerspective,
  resolveRound,
  settle,
  type DraftState,
} from "@/domain/draft/draft";
import { brainHints, cpuWinChance } from "@/domain/cpu/cpuBrain";
import { withHints, hintSpend, HINT_POLICY } from "@/domain/cpu/mysteryBrain";
import { drawPool } from "@/domain/players/pools";
import { random, withSeed } from "@/domain/rng";
import type { CpuTier } from "@/domain/cpu/cpu";
const POOLS = ["modern-day", "all-stars", "hall-of-fame", "espn-100", "fan-favorites", "athletic-freaks"];
type Who = { tier: CpuTier; hints: boolean; blind: boolean };
function duel(a: Who, b: Who, seed: string): { p: number; spentA: number; spentB: number } {
  return withSeed(seed, () => {
    const pool = POOLS[Math.floor(random("pool") * POOLS.length)];
    let s: DraftState = {
      ...createModeDraft({ category: pool, pool: drawPool(pool), difficulty: "starter" }),
      humans: [],
    };
    const modeFor = (w: Who) => (w.blind ? "mystery" : undefined);
    for (let g = 0; g < 400 && s.phase !== "done"; g++) {
      if (s.phase === "bidding") {
        // user side = a
        s = { ...s, mode: "mystery" };
        if (a.hints) {
          const f = flipPerspective(s);
          s = flipPerspective(withHints(f, "cpu", brainHints(f, a.tier)));
        }
        if (b.hints) s = withHints(s, "cpu", brainHints(s, b.tier));
        const ua = cpuActionFor({ ...flipPerspective(s), mode: modeFor(a) }, a.tier);
        const cb = cpuActionFor({ ...s, mode: modeFor(b) }, b.tier);
        s = resolveRound(s, ua, cb);
      }
      s = settle(s);
    }
    return { p: 1 - cpuWinChance(s), spentA: hintSpend(s, "user"), spentB: hintSpend(s, "cpu") };
  });
}
if (process.env.P) Object.assign(HINT_POLICY, JSON.parse(process.env.P));
const N = Number(process.env.N ?? 200);
const tier = (process.env.T ?? "legend") as CpuTier;
const A: Who = { tier, hints: process.env.AH === "1", blind: process.env.AB !== "0" };
const B: Who = { tier, hints: process.env.BH === "1", blind: process.env.BB !== "0" };
let tot = 0,
  sa = 0,
  sb = 0;
for (let i = 0; i < N; i++) {
  const r1 = duel(A, B, `mh:${i}`);
  const r2 = duel(B, A, `mh:${i}`);
  tot += r1.p + (1 - r2.p);
  sa += r1.spentA + r2.spentB;
  sb += r1.spentB + r2.spentA;
}
console.log(
  process.env.P ?? "",
  `${tier} A(h=${A.hints},blind=${A.blind}) vs B(h=${B.hints},blind=${B.blind}): A wins ${((100 * tot) / (2 * N)).toFixed(1)}%  A spends $${(sa / (2 * N)).toFixed(2)}/draft, B $${(sb / (2 * N)).toFixed(2)}`,
);

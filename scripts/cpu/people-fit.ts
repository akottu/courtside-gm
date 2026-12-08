/**
 * Checks the people bidder (src/domain/cpu/people) against real games: its
 * bids and passes by rank, and how often each CPU level beats it.
 *
 *   npx tsx scripts/cpu/people-fit.ts [drafts per level]
 *
 * TARGET is read off real games (read-only SQL on `games`, people only, Standard,
 * Dec 2–7 2026, 200 games): by where a player ranks among the ten dealt, what
 * people bid on him (a pass counts as $0) and how often they pass; and how
 * often Starter and Legend beat people. The bidder plays every level as the
 * "user" side.
 */
import { CPU_TIER_IDS, type CpuTier } from "@/domain/cpu/cpu";
import { cpuWinChance } from "@/domain/cpu/cpuBrain";
import { PEOPLE, duelDraft, type Contender } from "@/domain/cpu/cpuArena";

const DRAFTS = Number(process.argv[2] ?? 40);

/** Rank buckets among the ten dealt: top two, 3rd–5th, 6th–7th, 8th–10th. */
const BUCKETS = [
  [0, 1],
  [2, 4],
  [5, 6],
  [7, 9],
] as const;
const TARGET = {
  bid: [5.5, 3.2, 1.4, 0.5],
  pass: [0.02, 0.13, 0.44, 0.71],
  cpuWins: { starter: 0.36, legend: 0.42 } as Partial<Record<CpuTier, number>>,
};

function profile(people: Contender) {
  const bid = [0, 0, 0, 0];
  const pass = [0, 0, 0, 0];
  const n = [0, 0, 0, 0];
  const wins: Record<string, number> = {};
  for (const tier of CPU_TIER_IDS) {
    let cpu = 0;
    for (let k = 0; k < DRAFTS; k++) {
      const s = duelDraft("standard", people, tier, `people-fit:${tier}:${k}`);
      cpu += cpuWinChance(s);
      const ranked = [...s.pool].sort((a, b) => b.rating - a.rating).map((p) => p.id);
      for (const h of s.history) {
        if (h.autoAwarded) continue;
        const r = ranked.indexOf(h.player.id);
        const b = BUCKETS.findIndex(([lo, hi]) => r >= lo && r <= hi);
        if (b < 0) continue;
        n[b]++;
        bid[b] += h.userPassed ? 0 : h.userBid;
        if (h.userPassed) pass[b]++;
      }
    }
    wins[tier] = cpu / DRAFTS;
  }
  return { bid: bid.map((x, i) => x / Math.max(1, n[i])), pass: pass.map((x, i) => x / Math.max(1, n[i])), wins };
}

function loss(p: ReturnType<typeof profile>): number {
  let l = 0;
  p.bid.forEach((b, i) => (l += ((b - TARGET.bid[i]) / 2) ** 2));
  p.pass.forEach((x, i) => (l += ((x - TARGET.pass[i]) / 0.15) ** 2));
  for (const [t, w] of Object.entries(TARGET.cpuWins)) l += ((p.wins[t] - (w as number)) / 0.05) ** 2;
  return l;
}

const fmt = (xs: number[], d = 1) => xs.map((x) => x.toFixed(d)).join(" / ");
const p = profile(PEOPLE);
console.log(`target: bids ${fmt(TARGET.bid)}  passes ${fmt(TARGET.pass, 2)}  CPU wins: starter 0.36, legend 0.42`);
console.log(`model:  bids ${fmt(p.bid)}  passes ${fmt(p.pass, 2)}  loss ${loss(p).toFixed(1)}`);
console.log("CPU win chance against the model, by level:");
for (const [t, w] of Object.entries(p.wins)) console.log(`  ${t.padEnd(13)} ${w.toFixed(2)}`);

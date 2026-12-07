/**
 * Each CPU level learns its own strategy in Playoff Run's round-by-round
 * group draft (src/domain/cpu/groupBrain GroupStrategy), by playing the others.
 *
 *   ROUNDS=14 NGROUPS=16 npx tsx --conditions=react-server scripts/cpu/group-learn.ts
 *
 * Sixteen seats, as in a Playoff Run: two of each level and two more
 * Starters, every level at its own skill (CPU_LADDER). Every round, each
 * level tries a nudged strategy in both its seats against the others' current
 * ones, over NGROUPS seeded drafts, on the same draws as its current
 * strategy, and keeps it when its two teams rank higher on average. Teams are
 * ranked by team score (quicker than playing the bracket, and free of its
 * luck), and the top levels' look-ahead is off while learning: the strategy
 * shapes their quick bid, which their look-ahead starts from.
 * Writes scripts/cpu/strategies/group-playoff-run.json (read by cpu-tuning-apply.ts).
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { CPU_TIER_IDS, type CpuTier } from "@/domain/cpu/cpu";
import {
  DEFAULT_GROUP_STRATEGY,
  groupBrainBid,
  setGroupLookAhead,
  setTestGroupStrategy,
  type GroupStrategy,
} from "@/domain/cpu/groupBrain";
import { chemistryBoost } from "@/domain/draft/chemistry";
import { pickSlotFromOptions } from "@/domain/draft/draft";
import { getPool } from "@/domain/players/pools";
import { pickRandomPool } from "@/domain/players/randomPool";
import {
  createGroupDraft,
  groupBidders,
  groupPlacementOptions,
  groupToPlace,
  placeGroupPick,
  resolveGroupRound,
  startGroupRounds,
  type GroupAction,
  type GroupState,
} from "@/domain/pvp/groupDraft";
import { groupInStyle } from "@/domain/cpu/cpuStyles";
import { random, withSeed } from "@/domain/rng";
import { teamStrength } from "@/domain/simulation/simulation";
import type { CategoryId } from "@/domain/types";

const ROUNDS = Number(process.env.ROUNDS ?? 14);
/** ONLY=legend: just these levels learn this run (the rest keep what they have). */
const ONLY = process.env.ONLY ? (process.env.ONLY.split(",") as CpuTier[]) : null;
/** How big the first nudge is (it shrinks each round). */
const SIZE = Number(process.env.SIZE ?? 0.4);
const GROUPS = Number(process.env.NGROUPS ?? 16);
const OUT = "scripts/cpu/strategies";
const MODE = "playoff-run";
const SEATS: CpuTier[] = [...CPU_TIER_IDS.flatMap((t) => [t, t]), "starter", "starter"];

const clamp = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, x));
const round3 = (x: number) => Math.round(x * 1000) / 1000;

function placeAll(state: GroupState): GroupState {
  let s = state;
  for (let seat = 0; seat < s.seats.length; seat++)
    for (let guard = 0; guard < 10; guard++) {
      const entry = groupToPlace(s, seat);
      if (!entry) break;
      s = placeGroupPick(s, seat, pickSlotFromOptions(entry.player.positions, groupPlacementOptions(s, seat)));
    }
  return s;
}

/** The average rank (1 best of 16) of `tier`'s two seats playing `mine`, everyone else their current strategy. */
function averageRank(tier: CpuTier, mine: GroupStrategy, field: Record<CpuTier, GroupStrategy>, tag: string): number {
  let total = 0;
  let n = 0;
  for (let g = 0; g < GROUPS; g++) {
    const ranks = withSeed(`glearn:${tag}:${g}`, () => {
      const category = pickRandomPool(SEATS.length * 5) as CategoryId;
      // Seats rotate so no level always bids first.
      const order = SEATS.map((_, i) => SEATS[(i + g) % SEATS.length]);
      const members = order.map((t, i) => ({ userId: `s${i}`, name: t }));
      let s = placeAll(startGroupRounds(createGroupDraft(category, getPool(category), members)));
      for (let guard = 0; guard < 600 && !s.done; guard++) {
        const actions: Record<number, GroupAction> = {};
        for (const seat of groupBidders(s)) {
          const t = order[seat];
          setTestGroupStrategy(t === tier ? mine : field[t]);
          actions[seat] = groupBrainBid(s, seat, t);
        }
        setTestGroupStrategy(null);
        s = placeAll(resolveGroupRound(s, actions));
      }
      const score = s.seats.map((x) => teamStrength(x.roster) + chemistryBoost(x.roster, category));
      return order.flatMap((t, seat) => (t === tier ? [1 + score.filter((y) => y > score[seat]).length] : []));
    });
    for (const r of ranks) {
      total += r;
      n++;
    }
  }
  return total / n;
}

function nudge(tier: CpuTier, k: GroupStrategy, size: number, key: string): GroupStrategy {
  return withSeed(key, () => {
    const g = (name: string) => {
      const u = Math.max(random(`${name}:u`), 1e-9);
      return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * random(`${name}:v`));
    };
    // Inside the level's own play style (src/domain/cpu/cpuStyles), never another level's.
    return groupInStyle(tier, {
      greed: round3(clamp(k.greed * Math.exp(size * 0.6 * g("greed")), 0.4, 2.5)),
      star: round3(clamp(k.star + size * g("star"), -1.5, 1.5)),
      cap: round3(clamp(k.cap * Math.exp(size * 0.6 * g("cap")), 1, 5)),
    });
  });
}

setGroupLookAhead(false);
mkdirSync(OUT, { recursive: true });
const file = `${OUT}/group-${MODE}.json`;
const prev = existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : null;
const field = Object.fromEntries(
  CPU_TIER_IDS.map((t) => [t, groupInStyle(t, prev?.strategies?.[t] ?? { ...DEFAULT_GROUP_STRATEGY })]),
) as Record<CpuTier, GroupStrategy>;
const history: unknown[] = prev?.history ?? [];
const firstRound = (prev?.rounds ?? 0) as number;
const t0 = Date.now();
for (let r = firstRound; r < firstRound + ROUNDS; r++) {
  const size = SIZE * 0.88 ** (r - firstRound);
  for (const tier of CPU_TIER_IDS) {
    if (ONLY && !ONLY.includes(tier)) continue;
    const tag = `r${r}:${tier}`;
    const tried = nudge(tier, field[tier], size, `${MODE}:${tag}:nudge`);
    const before = averageRank(tier, field[tier], field, tag);
    const after = averageRank(tier, tried, field, tag);
    const kept = after < before;
    if (kept) field[tier] = tried;
    history.push({ round: r, tier, before: round3(before), after: round3(after), kept });
    process.stderr.write(
      `${MODE} r${r} ${tier.padEnd(12)} ${before.toFixed(2)} -> ${after.toFixed(2)} ${kept ? "kept" : ""}  (${((Date.now() - t0) / 1000).toFixed(0)}s)\n`,
    );
  }
  writeFileSync(
    file,
    JSON.stringify({ mode: MODE, groups: GROUPS, rounds: r + 1, strategies: field, history }, null, 2),
  );
}
console.log(`${MODE}: ${JSON.stringify(field)}`);

/**
 * Each CPU level learns its own list style in a sealed group mode, by playing
 * the others.
 *
 *   ROUNDS=16 NGROUPS=60 npx tsx scripts/cpu/sealed-learn.ts sealed-list read-the-room
 *
 * Groups of eight: the seven levels and a second Starter. Every level judges
 * players with its own eye (src/domain/cpu/cpu CPU_LADDER, eyeAt) and starts
 * from the plain style (SEALED_DEFAULT: how hard it leans on stars, what it
 * pays role players, how it scales every bid, which players it skips). Every
 * round, each level tries a nudged style against the others' current ones,
 * over NGROUPS seeded groups drafted the mode's real way (highest bid in
 * Sealed List, median bid in Read the Room), on the same draws as its current
 * style, and keeps it when its team finishes higher among the eight on average.
 * With POLISH=1 each level then tries every other level's style and keeps one
 * that does better than its own.
 * Writes scripts/cpu/strategies/sealed-<mode>.json (read by cpu-tuning-apply.ts).
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import {
  CPU_LADDER,
  CPU_TIER_IDS,
  SEALED_DEFAULT,
  eyeAt,
  sealedListWith,
  type CpuTier,
  type SealedStyle,
} from "@/domain/cpu/cpu";
import { chemistryBoost } from "@/domain/draft/chemistry";
import { getPool } from "@/domain/players/pools";
import { pickRandomPool } from "@/domain/players/randomPool";
import { createGroupDraft, resolveGroupDraft } from "@/domain/pvp/groupDraft";
import { random, withSeed } from "@/domain/rng";
import { teamStrength } from "@/domain/simulation/simulation";
import type { CategoryId } from "@/domain/types";

const ROUNDS = Number(process.env.ROUNDS ?? 16);
const GROUPS = Number(process.env.NGROUPS ?? 60);
const OUT = "scripts/cpu/strategies";
const modes = process.argv.slice(2).length ? process.argv.slice(2) : ["sealed-list", "read-the-room"];

type Knobs = typeof SEALED_DEFAULT;
/** The eight seats: the seven levels, then a second Starter. */
const SEATS: CpuTier[] = [...CPU_TIER_IDS, "starter"];

const clamp = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, x));
const round3 = (x: number) => Math.round(x * 1000) / 1000;

const styleOf = (tier: CpuTier, k: Knobs): SealedStyle => ({
  ...k,
  eye: eyeAt(CPU_LADDER[tier]),
  steady: CPU_LADDER[tier] >= 0.6,
});

/** The average place (1 best) of `tier`'s seat playing `mine`, the others their current styles. */
function averagePlace(mode: string, tier: CpuTier, mine: Knobs, field: Record<CpuTier, Knobs>, tag: string): number {
  let total = 0;
  const me = SEATS.indexOf(tier);
  for (let g = 0; g < GROUPS; g++) {
    total += withSeed(`learn:${mode}:${tag}:${g}`, () => {
      const category = pickRandomPool(SEATS.length * 5) as CategoryId;
      const members = SEATS.map((t, i) => ({ userId: `s${i}`, name: t }));
      const start = createGroupDraft(
        category,
        getPool(category),
        members,
        mode === "read-the-room" ? "median" : undefined,
      );
      // Seats rotate, so no level always has the same draft priority.
      const seatOf = (i: number) => (i + g) % SEATS.length;
      const lists = start.seats.map((_, seat) => {
        const i = SEATS.findIndex((__, k) => seatOf(k) === seat);
        return sealedListWith(start, seat, styleOf(SEATS[i], i === me ? mine : field[SEATS[i]]));
      });
      // Place by team score (what decides most series): quicker than playing it out, and free of the series' luck.
      const done = resolveGroupDraft(start, lists);
      const score = done.seats.map((s) => teamStrength(s.roster) + chemistryBoost(s.roster, category));
      const x = score[seatOf(me)];
      return 1 + score.filter((y) => y > x).length + 0.5 * (score.filter((y) => y === x).length - 1);
    });
  }
  return total / GROUPS;
}

function nudge(k: Knobs, size: number, key: string): Knobs {
  return withSeed(key, () => {
    const g = (name: string) => {
      const u = Math.max(random(`${name}:u`), 1e-9);
      return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * random(`${name}:v`));
    };
    return {
      star: round3(clamp(k.star * Math.exp(size * g("star")), 0.3, 3)),
      role: round3(clamp(k.role * Math.exp(size * g("role")), 0.1, 2.5)),
      scale: round3(clamp(k.scale * Math.exp(size * g("scale")), 0.25, 2.5)),
      passBelow: round3(clamp(k.passBelow + size * 10 * g("pass"), 0, 20)),
    };
  });
}

mkdirSync(OUT, { recursive: true });
for (const mode of modes) {
  const file = `${OUT}/sealed-${mode}.json`;
  const prev = existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : null;
  const field = Object.fromEntries(CPU_TIER_IDS.map((t) => [t, prev?.styles?.[t] ?? { ...SEALED_DEFAULT }])) as Record<
    CpuTier,
    Knobs
  >;
  const history: unknown[] = prev?.history ?? [];
  const firstRound = (prev?.rounds ?? 0) as number;
  const t0 = Date.now();
  for (let r = firstRound; r < firstRound + ROUNDS; r++) {
    const size = 0.4 * 0.88 ** r;
    for (const tier of CPU_TIER_IDS) {
      const tag = `r${r}:${tier}`;
      const tried = nudge(field[tier], size, `${mode}:${tag}:nudge`);
      const before = averagePlace(mode, tier, field[tier], field, tag);
      const after = averagePlace(mode, tier, tried, field, tag);
      const kept = after < before;
      if (kept) field[tier] = tried;
      history.push({ round: r, tier, before: round3(before), after: round3(after), kept });
      process.stderr.write(
        `${mode} r${r} ${tier.padEnd(12)} ${before.toFixed(2)} -> ${after.toFixed(2)} ${kept ? "kept" : ""}  (${((Date.now() - t0) / 1000).toFixed(0)}s)\n`,
      );
    }
    writeFileSync(file, JSON.stringify({ mode, groups: GROUPS, rounds: r + 1, styles: field, history }, null, 2));
  }
  if (process.env.POLISH) {
    // Sharing what was learned: each level tries every other level's style and keeps
    // one that places it higher than its own, so none is stuck with a worse idea.
    const r = firstRound + ROUNDS;
    for (const tier of CPU_TIER_IDS) {
      const tag = `polish${r}:${tier}`;
      let best = field[tier];
      let bestPlace = averagePlace(mode, tier, best, field, tag);
      for (const other of CPU_TIER_IDS) {
        if (other === tier) continue;
        const v = averagePlace(mode, tier, field[other], field, tag);
        if (v < bestPlace) {
          bestPlace = v;
          best = field[other];
        }
      }
      if (best !== field[tier]) process.stderr.write(`${mode} polish ${tier}: copied (${bestPlace.toFixed(2)})\n`);
      field[tier] = best;
    }
    writeFileSync(file, JSON.stringify({ mode, groups: GROUPS, rounds: r + 1, styles: field, history }, null, 2));
  }
  console.log(`${mode}: ${JSON.stringify(field)}`);
}

/**
 * Each CPU level learns its own strategy in a mode, by playing the others.
 *
 *   ROUNDS=12 M=6 npx tsx scripts/cpu/learn-strategies.ts open-book luxury-tax
 *   ONLY=legend SIZE=0.6 ROUNDS=10 npx tsx scripts/cpu/learn-strategies.ts blacktop  (one level catches up)
 *
 * The seven levels are separate players. Each plays at its own skill (the
 * ladder below: how well it judges players and how tidily it bids, Rookie
 * hopeless to Legend as sharp as the brain gets) and starts from the plain
 * strategy (src/domain/cpu/cpuBrain Strategy). Every round, each level tries a
 * nudged strategy against every other level's current one, M drafts per
 * opponent with sides swapped, on the same draws as its current strategy, and
 * keeps the nudge when it wins more. Nudges shrink as the rounds go on.
 *
 * Each level learns inside its own style (src/domain/cpu/cpuStyles): every
 * nudge is moved back inside it, and no level ever takes another's strategy,
 * so a Rookie stays star-struck and a Pro a saver however well the other
 * idea would do. The top levels read their opponents as they play
 * (src/domain/cpu/cpuBrain readOpponent), so they learn against each style. The ratings come afterwards, from
 * the levels playing each other with what they learned (scripts/cpu/cpu-elo.ts).
 * Writes scripts/cpu/strategies/<mode>.json (read by cpu-tuning-apply.ts).
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { CPU_LADDER, CPU_TIER_IDS, type CpuTier } from "@/domain/cpu/cpu";
import { ARENA_MODES, duel, type ArenaMode, type Contender } from "@/domain/cpu/cpuArena";
import { DEFAULT_STRATEGY, skillAt, type Strategy } from "@/domain/cpu/cpuBrain";
import { CPU_STYLES, draftInStyle } from "@/domain/cpu/cpuStyles";
import { LUX_REACH_LOOSEST, LUX_REACH_SHARPEST } from "@/domain/modes/luxuryTax";
import { random, withSeed } from "@/domain/rng";

const LADDER = CPU_LADDER;

const ROUNDS = Number(process.env.ROUNDS ?? 12);
/** ONLY=legend: just these levels learn this run (the rest keep what they have). */
const ONLY = process.env.ONLY ? (process.env.ONLY.split(",") as CpuTier[]) : null;
/** How big the first nudge is (it shrinks each round). */
const SIZE = Number(process.env.SIZE ?? 0.45);
const M = Number(process.env.M ?? 6);
const OUT = "scripts/cpu/strategies";
const modes = (process.argv.slice(2).length ? process.argv.slice(2) : ARENA_MODES) as ArenaMode[];

const clamp = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, x));
const round3 = (x: number) => Math.round(x * 1000) / 1000;

function nudge(tier: CpuTier, s: Strategy, size: number, mode: ArenaMode, key: string): Strategy {
  return withSeed(key, () => {
    const g = (name: string) => {
      const u = Math.max(random(`${name}:u`), 1e-9);
      return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * random(`${name}:v`));
    };
    const next: Strategy = {
      star: round3(clamp(s.star + size * g("star"), -1.5, 1.5)),
      pace: round3(clamp(s.pace + size * g("pace"), -1.5, 1.5)),
      greed: round3(clamp(s.greed * Math.exp(size * 0.6 * g("greed")), 0.4, 2.5)),
      plan: random("plan") < 0.12 * size * 3 ? !s.plan : s.plan,
      guess: round3(clamp(s.guess * Math.exp(size * 0.8 * g("guess")), 0.1, 1.5)),
    };
    if (mode === "luxury-tax")
      next.reach = Math.round(clamp((s.reach ?? LUX_REACH_LOOSEST) + size * 8 * g("reach"), 0, 25));
    return inStyle(tier, next);
  });
}

/** A strategy inside `tier`'s style, rounded as the learner writes it. */
function inStyle(tier: CpuTier, s: Strategy): Strategy {
  const t = draftInStyle(tier, s);
  return { ...t, star: round3(t.star), pace: round3(t.pace), greed: round3(t.greed) };
}

const contender = (tier: CpuTier, strategy: Strategy): Contender => ({
  skill: skillAt(LADDER[tier]),
  strategy,
  name: tier,
  adapt: CPU_STYLES[tier].adapt,
});

/** `tier` playing `mine` against every other level's current strategy: its average chance to win. */
function score(mode: ArenaMode, tier: CpuTier, mine: Strategy, field: Record<CpuTier, Strategy>, tag: string): number {
  let total = 0;
  let n = 0;
  for (const opp of CPU_TIER_IDS) {
    if (opp === tier) continue;
    const me = contender(tier, mine);
    const them = contender(opp, field[opp]);
    for (let k = 0; k < M; k++) {
      const seed = `${mode}:${tag}:${opp}:${k}`;
      total += k % 2 === 0 ? duel(mode, me, them, seed) : 1 - duel(mode, them, me, seed);
      n++;
    }
  }
  return total / n;
}

mkdirSync(OUT, { recursive: true });
for (const mode of modes) {
  const file = `${OUT}/${mode}.json`;
  const prev = existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : null;
  const start = (tier: CpuTier): Strategy =>
    inStyle(
      tier,
      prev?.strategies?.[tier] ??
        (mode === "luxury-tax"
          ? {
              ...DEFAULT_STRATEGY,
              reach: Math.round(LUX_REACH_SHARPEST + (LUX_REACH_LOOSEST - LUX_REACH_SHARPEST) * (1 - LADDER[tier])),
            }
          : DEFAULT_STRATEGY),
    );
  const field = Object.fromEntries(CPU_TIER_IDS.map((t) => [t, start(t)])) as Record<CpuTier, Strategy>;
  const history: { round: number; tier: CpuTier; before: number; after: number; kept: boolean }[] = prev?.history ?? [];
  const firstRound = (prev?.rounds ?? 0) as number;
  const t0 = Date.now();
  for (let r = firstRound; r < firstRound + ROUNDS; r++) {
    const size = SIZE * 0.88 ** (r - firstRound);
    for (const tier of CPU_TIER_IDS) {
      if (ONLY && !ONLY.includes(tier)) continue;
      const tag = `r${r}:${tier}`;
      const candidate = nudge(tier, field[tier], size, mode, `${mode}:${tag}:nudge`);
      const before = score(mode, tier, field[tier], field, tag);
      const after = score(mode, tier, candidate, field, tag);
      const kept = after > before;
      if (kept) field[tier] = candidate;
      history.push({ round: r, tier, before: round3(before), after: round3(after), kept });
      process.stderr.write(
        `${mode} r${r} ${tier.padEnd(12)} ${before.toFixed(3)} -> ${after.toFixed(3)} ${kept ? "kept" : ""}  (${((Date.now() - t0) / 1000).toFixed(0)}s)\n`,
      );
    }
    writeFileSync(
      file,
      JSON.stringify({ mode, ladder: LADDER, rounds: r + 1, drafts: M, strategies: field, history }, null, 2),
    );
  }
  console.log(`${mode}: ${JSON.stringify(field)}`);
}

/**
 * Each CPU level learns its own strategy in a mode, by playing the others.
 *
 *   ROUNDS=12 M=6 npx tsx scripts/cpu/learn-strategies.ts open-book luxury-tax
 *
 * The seven levels are separate players. Each plays at its own skill (the
 * ladder below: how well it judges players and how tidily it bids, Rookie
 * hopeless to Legend as sharp as the brain gets) and starts from the plain
 * strategy (src/domain/cpu/cpuBrain Strategy). Every round, each level tries a
 * nudged strategy against every other level's current one, M drafts per
 * opponent with sides swapped, on the same draws as its current strategy, and
 * keeps the nudge when it wins more. Nudges shrink as the rounds go on.
 *
 * With POLISH=1 it then shares what was learned: each level tries every other
 * level's strategy in turn and keeps one that wins it more than its own, so no
 * level is stuck with a worse idea than one another level found.
 *
 * What a level learns depends on how well it plays: a Rookie who misjudges
 * players may do best not to chase stars. The ratings come afterwards, from
 * the levels playing each other with what they learned (scripts/cpu/cpu-elo.ts).
 * Writes scripts/cpu/strategies/<mode>.json (read by cpu-tuning-apply.ts).
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { CPU_LADDER, CPU_TIER_IDS, type CpuTier } from "@/domain/cpu/cpu";
import { ARENA_MODES, duel, type ArenaMode, type Contender } from "@/domain/cpu/cpuArena";
import { DEFAULT_STRATEGY, skillAt, type Strategy } from "@/domain/cpu/cpuBrain";
import { LUX_REACH_LOOSEST, LUX_REACH_SHARPEST } from "@/domain/modes/luxuryTax";
import { random, withSeed } from "@/domain/rng";

const LADDER = CPU_LADDER;

const ROUNDS = Number(process.env.ROUNDS ?? 12);
const M = Number(process.env.M ?? 6);
const OUT = "scripts/cpu/strategies";
const modes = (process.argv.slice(2).length ? process.argv.slice(2) : ARENA_MODES) as ArenaMode[];

const clamp = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, x));
const round3 = (x: number) => Math.round(x * 1000) / 1000;

function nudge(s: Strategy, size: number, mode: ArenaMode, key: string): Strategy {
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
    return next;
  });
}

const contender = (tier: CpuTier, strategy: Strategy): Contender => ({
  skill: skillAt(LADDER[tier]),
  strategy,
  name: tier,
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
    prev?.strategies?.[tier] ??
    (mode === "luxury-tax"
      ? {
          ...DEFAULT_STRATEGY,
          reach: Math.round(LUX_REACH_SHARPEST + (LUX_REACH_LOOSEST - LUX_REACH_SHARPEST) * (1 - LADDER[tier])),
        }
      : DEFAULT_STRATEGY);
  const field = Object.fromEntries(CPU_TIER_IDS.map((t) => [t, start(t)])) as Record<CpuTier, Strategy>;
  const history: { round: number; tier: CpuTier; before: number; after: number; kept: boolean }[] = prev?.history ?? [];
  const firstRound = (prev?.rounds ?? 0) as number;
  const t0 = Date.now();
  for (let r = firstRound; r < firstRound + ROUNDS; r++) {
    const size = 0.45 * 0.88 ** r;
    for (const tier of CPU_TIER_IDS) {
      const tag = `r${r}:${tier}`;
      const candidate = nudge(field[tier], size, mode, `${mode}:${tag}:nudge`);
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
  if (process.env.POLISH) {
    const r = firstRound + ROUNDS;
    for (const tier of CPU_TIER_IDS) {
      const tag = `polish${r}:${tier}`;
      let best = field[tier];
      let bestScore = score(mode, tier, best, field, tag);
      const base = bestScore;
      for (const other of CPU_TIER_IDS) {
        if (other === tier || JSON.stringify(field[other]) === JSON.stringify(best)) continue;
        const tried = field[other];
        const v = score(mode, tier, tried, field, tag);
        if (v > bestScore) {
          bestScore = v;
          best = tried;
        }
      }
      const kept = best !== field[tier];
      history.push({ round: r, tier, before: round3(base), after: round3(bestScore), kept });
      field[tier] = best;
      process.stderr.write(`${mode} polish ${tier.padEnd(12)} -> ${bestScore.toFixed(3)} ${kept ? "copied" : ""}\n`);
    }
    writeFileSync(
      file,
      JSON.stringify({ mode, ladder: LADDER, rounds: r + 1, drafts: M, strategies: field, history }, null, 2),
    );
  }
  console.log(`${mode}: ${JSON.stringify(field)}`);
}

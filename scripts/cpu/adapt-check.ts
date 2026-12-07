/**
 * Does reading the opponent pay? A level plays every other level (each with
 * its own style and strategy) twice on the same drafts: once reading its
 * opponent as its style says, once not reading at all.
 *
 *   M=20 npx tsx scripts/cpu/adapt-check.ts [tier] [mode ...]
 *
 * Prints its chance to win against each level both ways.
 */
import { CPU_LADDER, CPU_TIER_IDS, type CpuTier } from "@/domain/cpu/cpu";
import { ARENA_MODES, duel, type ArenaMode, type Contender } from "@/domain/cpu/cpuArena";
import { skillAt, strategyFor } from "@/domain/cpu/cpuBrain";
import { CPU_STYLES } from "@/domain/cpu/cpuStyles";

const M = Number(process.env.M ?? 20);
const tier = (process.argv[2] ?? "legend") as CpuTier;
const modes = (process.argv.length > 3 ? process.argv.slice(3) : ARENA_MODES) as ArenaMode[];
const pct = (x: number) => `${(x * 100).toFixed(1)}%`.padStart(6);

for (const mode of modes) {
  const me = (adapt: number): Contender => ({
    skill: skillAt(CPU_LADDER[tier]),
    strategy: strategyFor(mode, tier),
    name: tier,
    adapt,
  });
  let on = 0;
  let off = 0;
  const rows: string[] = [];
  for (const opp of CPU_TIER_IDS) {
    if (opp === tier) continue;
    const them: Contender = {
      skill: skillAt(CPU_LADDER[opp]),
      strategy: strategyFor(mode, opp),
      name: opp,
      adapt: CPU_STYLES[opp].adapt,
    };
    let a = 0;
    let b = 0;
    for (let k = 0; k < M; k++) {
      const seed = `adapt:${mode}:${opp}:${k}`;
      const play = (c: Contender) => (k % 2 === 0 ? duel(mode, c, them, seed) : 1 - duel(mode, them, c, seed));
      a += play(me(CPU_STYLES[tier].adapt));
      b += play(me(0));
    }
    on += a / M;
    off += b / M;
    rows.push(`  vs ${opp.padEnd(13)} reading ${pct(a / M)}   not ${pct(b / M)}`);
  }
  const n = CPU_TIER_IDS.length - 1;
  console.log(`${mode}: ${tier} reading ${pct(on / n)}, not ${pct(off / n)}`);
  if (process.env.DETAIL) console.log(rows.join("\n"));
}

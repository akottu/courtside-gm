/**
 * CPU strength check: every pair of CPU tiers drafts against each other in
 * each mode, and Elo ratings are fitted to the results.
 *
 *   npx tsx scripts/cpu-elo.ts [games per pair] [mode ...]
 *
 * Prints, per mode: each tier's fitted Elo next to its target, the gap to
 * the next tier (target 300, which means the stronger tier wins ~85%), and
 * the head-to-head win chances between neighbours.
 */
import { CPU_TIER_IDS } from "../lib/cpu";
import { ARENA_MODES, ELO_TARGETS, arena, type ArenaMode } from "../lib/cpuArena";

const games = Number(process.argv[2] ?? 40);
const modes = (process.argv.length > 3 ? process.argv.slice(3) : ARENA_MODES) as ArenaMode[];

const pct = (x: number) => `${Math.round(x * 100)}%`.padStart(4);
let worst = 0;
for (const mode of modes) {
  const t0 = Date.now();
  const { p, elo } = arena(mode, games);
  console.log(`\n== ${mode} (${games} drafts per pair, ${((Date.now() - t0) / 1000).toFixed(1)}s)`);
  console.log("tier          target   elo   off   next-up win%");
  CPU_TIER_IDS.forEach((tier, i) => {
    const off = elo[i] - ELO_TARGETS[tier];
    worst = Math.max(worst, Math.abs(off));
    const up = i < CPU_TIER_IDS.length - 1 ? pct(p[i + 1][i]) : "    ";
    console.log(
      `${tier.padEnd(13)} ${String(ELO_TARGETS[tier]).padStart(6)} ${String(elo[i]).padStart(5)} ${(off >= 0 ? "+" : "") + off}`.padEnd(
        36,
      ) + `  ${up}`,
    );
  });
  console.log(`legend beats rookie ${pct(p[6][0])}`);
}
console.log(`\nworst miss: ${worst} Elo`);

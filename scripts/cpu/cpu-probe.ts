/**
 * Quick look at the CPU brain: how sharpness levels fare against each other
 * in a mode, and how long a draft takes.
 *
 *   npx tsx scripts/cpu/cpu-probe.ts <mode> <games> <sharpness a> <sharpness b> [...]
 */
import { skillAt } from "@/domain/cpu/cpuBrain";
import { matchup, type ArenaMode } from "@/domain/cpu/cpuArena";

const [mode, gamesArg, ...levels] = process.argv.slice(2);
const games = Number(gamesArg ?? 20);
const skills = levels.map((l) => (l.startsWith("{") ? { ...skillAt(0), ...JSON.parse(l) } : skillAt(Number(l))));
const xs = levels;
for (let i = 0; i < xs.length; i++)
  for (let j = i + 1; j < xs.length; j++) {
    const t0 = Date.now();
    const p = matchup(
      mode as ArenaMode,
      { skill: skills[i], name: `s${i}` },
      { skill: skills[j], name: `s${j}` },
      games,
      "probe",
    );
    console.log(
      `${mode} ${xs[i]} vs ${xs[j]}: ${(p * 100).toFixed(1)}%  (${((Date.now() - t0) / games).toFixed(0)} ms/draft)`,
    );
  }

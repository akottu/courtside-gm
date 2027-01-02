/**
 * CPU strength check: the seven levels, as src/domain/cpu/cpuTuning sets them, play a
 * round robin in each mode, and ratings are fitted to the results (Legend
 * pinned at 2100, on src/domain/pvp/rating's scale, where 300 points is a 64% edge).
 *
 *   npx tsx scripts/cpu/cpu-elo.ts [games per pair] [mode ...]
 *
 * Prints each level's rating next to its target and the chance it beats the
 * level below; adds each mode to scripts/cpu-tuning/report.json.
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { CPU_TIER_IDS } from "@/domain/cpu/cpu";
import { ELO_TARGETS } from "@/domain/cpu/arenaElo";
import { ARENA_MODES, arena, type ArenaMode } from "@/domain/cpu/cpuArena";
import { RATING_SCALE } from "@/domain/pvp/rating";

const games = Number(process.argv[2] ?? 40);
const modes = (process.argv.length > 3 ? process.argv.slice(3) : ARENA_MODES) as ArenaMode[];
const REPORT = process.env.CPU_REPORT ?? "scripts/cpu/tuning/report.json";
const report: Record<string, unknown> = existsSync(REPORT) ? JSON.parse(readFileSync(REPORT, "utf8")) : {};

const pct = (x: number) => `${Math.round(x * 100)}%`.padStart(4);
for (const mode of modes) {
  const t0 = Date.now();
  const { p, elo: fitted } = arena(mode, games, RATING_SCALE, "check");
  const n = CPU_TIER_IDS.length;
  const elo = fitted.map((r) => r - fitted[n - 1] + ELO_TARGETS.legend);
  console.log(`\n== ${mode} (${games} drafts per pair, ${((Date.now() - t0) / 1000).toFixed(0)}s)`);
  console.log("level         target  rating  beats the level below");
  CPU_TIER_IDS.forEach((tier, i) =>
    console.log(
      `${tier.padEnd(13)} ${String(ELO_TARGETS[tier]).padStart(6)}  ${String(elo[i]).padStart(6)}  ${i > 0 ? pct(p[i][i - 1]) : ""}`,
    ),
  );
  console.log(`legend beats rookie ${pct(p[n - 1][0])}`);
  report[mode] = {
    games,
    rating: Object.fromEntries(CPU_TIER_IDS.map((t, i) => [t, elo[i]])),
    beatsLevelBelow: Object.fromEntries(CPU_TIER_IDS.slice(1).map((t, i) => [t, Math.round(p[i + 1][i] * 1000) / 10])),
    legendBeatsRookie: Math.round(p[n - 1][0] * 1000) / 10,
  };
  writeFileSync(REPORT, JSON.stringify(report, null, 2));
}

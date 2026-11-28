/**
 * Replays CPU-vs-CPU drafts move by move.
 *
 *   npx tsx scripts/cpu/cpu-replay.ts <mode> <sharpness a> <sharpness b> <seed> [seed ...]
 */
import { cpuWinChance, skillAt } from "@/domain/cpu/cpuBrain";
import { duelDraft, type ArenaMode } from "@/domain/cpu/cpuArena";
import { expandPackageRoster } from "@/domain/modes/packageDeal";

const [mode, a, b, ...seeds] = process.argv.slice(2);
const skill = (x: string) => (x.startsWith("{") ? { ...skillAt(0), ...JSON.parse(x) } : skillAt(Number(x)));
for (const seed of seeds) {
  const s = duelDraft(mode as ArenaMode, { skill: skill(a), name: "A" }, { skill: skill(b), name: "B" }, seed);
  console.log(
    `== ${seed}: A's chance ${(1 - cpuWinChance(s)).toFixed(3)}  A $${s.userBudget} left, B $${s.cpuBudget} left`,
  );
  for (const h of s.history)
    console.log(
      `  ${h.player.name.padEnd(26)} ${String(h.player.rating).padStart(3)} ${h.player.positions.join("/").padEnd(8)} A:${h.userPassed ? "pass" : h.userBid} B:${h.cpuPassed ? "pass" : h.cpuBid} -> ${h.winner === "user" ? "A" : h.winner === "cpu" ? "B" : "-"}${h.autoAwarded ? " (free)" : ""}`,
    );
  const show = (r: typeof s.userRoster) =>
    (s.packages ? expandPackageRoster(s, r).roster : r)
      .map((e) => (e ? `${e.player.name} ${e.player.rating}` : "—"))
      .join(", ");
  console.log("  A:", show(s.userRoster));
  console.log("  B:", show(s.cpuRoster));
}

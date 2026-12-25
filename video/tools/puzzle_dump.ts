// puzzle_dump.ts: prints a day's four puzzles (the players, prices and answers), for the puzzle trailers.
import fs from "node:fs";
//   npx tsx video/tools/puzzle_dump.ts <YYYY-MM-DD>
import { parsePuzzleId, puzzlePlayers } from "@/domain/modes/perfectPuzzles";
import { bestTeam, costOf, perfectScore } from "@/domain/modes/perfectTeam";
import { makeBeatPuzzle, playBeat } from "@/domain/modes/beatTheNumber";
import { makeRescuePuzzle, rescueBestLine, rescueSeries } from "@/domain/modes/rescueJob";
import { higherLowerRun } from "@/domain/modes/higherLower";
import { viablePools } from "@/domain/players/randomPool";
const day = process.argv[2] ?? "2026-12-25";
const short = (p: { name: string; rating: number; season?: number; positions: string[] }) =>
  `${p.name} ${p.rating} ${p.positions.join("/")} ${p.season ?? ""}`;
// Perfect Team
const ref = parsePuzzleId(`d~${day}`, viablePools(), day)!;
const priced = puzzlePlayers(ref);
const best = bestTeam(priced, ref.category);
console.log("PERFECT", ref.category, "board", priced.length);
for (const p of priced) console.log("  $" + p.price, short(p.player));
console.log(
  "  best",
  best.picks.map((p) => `${p.player.name} $${p.price}`).join(", "),
  "cost",
  costOf(best.picks),
  "score",
  best.score.toFixed(1),
  "ties",
  best.ties,
);
// Power Golf
const b = makeBeatPuzzle(`d~${day}`);
console.log("POWER GOLF", b.pool, "target", b.targetScore.toFixed(1), "par", b.par, "best", b.best);
console.log("  target:", b.target.map((e) => e && `${e.player.name} ${e.player.rating}`).join(", "));
for (const p of b.market) console.log("  $" + p.price, short(p.player));
console.log("  best picks", b.bestPicks.map((p) => `${p.player.name} $${p.price}`).join(", "));
const r = playBeat(
  b,
  b.bestPicks.map((p) => p.player.id),
);
console.log("  play best:", JSON.stringify(r).slice(0, 300));
// Rescue Job
const rj = makeRescuePuzzle(`d~${day}`);
const st = rj.start;
console.log(
  "RESCUE",
  rj.pool,
  "inherited",
  JSON.stringify(rj.inherited),
  "you $" + st.userBudget,
  "them $" + st.cpuBudget,
);
console.log(
  "  your roster:",
  st.userRoster.map((e) => e && `${e.player.name} ${e.player.rating} $${e.paid}`).join(", "),
);
console.log(
  "  their roster:",
  st.cpuRoster.map((e) => e && `${e.player.name} ${e.player.rating} $${e.paid}`).join(", "),
);
console.log(
  "  queue:",
  [st.currentPlayer, ...st.queue]
    .filter(Boolean)
    .map((p) => short(p!))
    .join(" | "),
);
const bl = rescueBestLine(rj);
if (bl) {
  console.log("  best line roster:", bl.userRoster.map((e) => e && `${e.player.name} $${e.paid}`).join(", "));
  const s = rescueSeries(rj, bl);
  console.log("  series", JSON.stringify(s.games.map((g) => [g.userScore, g.cpuScore])), s.userWins, s.cpuWins);
}
// Higher or Lower
const run = higherLowerRun(`hl-${day}`).slice(0, 10);
console.log("HIGHER/LOWER", run.map((p) => short(p)).join(" | "));

// With a second argument (a folder): each puzzle's players as a players.json for tools/make_players.tsx.
const outDir = process.argv[3];
if (outDir) {
  type P = { name: string; teams: string[]; season?: number; rating: number; positions: string[] };
  const file = (ps: P[]) =>
    JSON.stringify(
      {
        dropChips: ["All-Star"],
        maxChips: 2,
        careerLine: false,
        players: [...new Map(ps.map((p) => [p.name, p])).values()].map((p) => ({
          name: p.name,
          team: p.teams[0],
          year: p.season,
          rating: p.rating,
          pos: p.positions,
        })),
      },
      null,
      1,
    );
  fs.writeFileSync(`${outDir}/perfect.json`, file(priced.map((x) => x.player)));
  fs.writeFileSync(
    `${outDir}/golf.json`,
    file([...b.market.map((x) => x.player), ...b.target.filter(Boolean).map((e) => e!.player)]),
  );
  fs.writeFileSync(
    `${outDir}/rescue.json`,
    file(
      [...st.userRoster, ...st.cpuRoster, ...(bl ? bl.userRoster : []), ...(bl ? bl.cpuRoster : [])]
        .filter(Boolean)
        .map((e) => e!.player)
        .concat([st.currentPlayer, ...st.queue].filter(Boolean) as P[]),
    ),
  );
  fs.writeFileSync(`${outDir}/hl.json`, file(run));
  if (bl) console.log("  best line them:", bl.cpuRoster.map((e) => e && `${e.player.name} $${e.paid}`).join(", "));
}

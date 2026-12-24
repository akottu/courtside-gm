// Plays Snake Draft games on the real engine (no money: twelve on the board, picks go A B B A A B B A A B, two
// left over), with a scripted picker that takes the best player who fits an open spot (style 1: the best
// player, whatever the fit), scores each for a trailer (a series win, a long series, close games, picking second,
// the board's best player left to them) and writes the best to a JSON file. From the repo root:
//   npx tsx video/tools/play_snake.ts <pool> <cpu level> <games> [out dir]
import { createModeDraft, nominate, cpuNominationFor, advanceAfterReveal, type DraftState } from "@/domain/draft/draft";
import { snakeBoard, startSnakeDraft } from "@/domain/modes/snakeDraft";
import { modeStrength } from "@/domain/modes/modes";
import { drawPool, getPool } from "@/domain/players/pools";
import { random, seedBrowserGame } from "@/domain/rng";
import { simulateSeries } from "@/domain/simulation/simulation";
import { penaltyForSlot } from "@/domain/draft/positionPenalty";
import { ROSTER_POSITIONS } from "@/domain/types";
import { writeFileSync } from "node:fs";

const POOL = process.argv[2] ?? "nba-75";
const DIFF = (process.argv[3] ?? "all-star") as never;
const N = Number(process.argv[4] ?? 300);

function play(seed: string, style: number) {
  seedBrowserGame(seed);
  const fresh = createModeDraft({
    category: POOL,
    pool: snakeBoard(drawPool(POOL), getPool(POOL)),
    difficulty: DIFF,
    mode: "snake-draft",
  });
  const first = random("snake-first") < 0.5 ? "user" : "cpu";
  let d: DraftState = startSnakeDraft(fresh, first);
  const board = d.queue.map((p) => ({
    id: p.id,
    name: p.name,
    rating: p.rating,
    pos: p.positions,
    team: p.teams[0],
    season: p.season,
  }));
  const picks: { side: string; name: string; rating: number }[] = [];
  let guard = 0;
  while (d.phase !== "done" && guard++ < 100) {
    if (d.phase === "nominating" && d.nomination) {
      const side = d.nomination.next;
      let pick;
      if (side === "cpu") pick = cpuNominationFor(d);
      else {
        const open = d.userRoster.map((e, i) => (e ? -1 : i)).filter((i) => i >= 0);
        const left = [...d.queue].sort((a, b) => b.rating - a.rating);
        const fit = (p: (typeof left)[number]) => Math.min(...open.map((i) => penaltyForSlot(p.positions, i)));
        pick = style === 1 ? left[0] : [...left].sort((a, b) => b.rating - fit(b) - (a.rating - fit(a)))[0];
      }
      if (!pick) break;
      picks.push({ side, name: pick.name, rating: pick.rating });
      d = nominate(d, side, pick.id);
    } else if (d.phase === "revealing") d = advanceAfterReveal(d);
    else break;
  }
  if (d.phase !== "done") return null;
  const s = simulateSeries(d.userRoster, d.cpuRoster, d.category, `snake-draft-${d.category}`);
  const us = modeStrength("snake-draft", d.userRoster, d.category);
  const cs = modeStrength("snake-draft", d.cpuRoster, d.category);
  const roster = (r: typeof d.userRoster) =>
    r.map((e, i) =>
      e
        ? {
            slot: ROSTER_POSITIONS[i],
            name: e.player.name,
            rating: e.player.rating,
            pos: e.player.positions,
            pen: penaltyForSlot(e.player.positions, i),
          }
        : null,
    );
  const taken = new Set(picks.map((p) => p.name));
  return {
    seed,
    style,
    first,
    board,
    picks,
    leftOver: board.filter((p) => !taken.has(p.name)).map((p) => p.name),
    s,
    us,
    cs,
    user: roster(d.userRoster),
    cpu: roster(d.cpuRoster),
  };
}

const out = [];
for (let i = 0; i < N; i++) {
  const g = play(`trailer-snake-${POOL}-${i}`, i % 2);
  if (!g || g.s.winner !== "user") continue;
  const len = g.s.games.length;
  const close = g.s.games.filter((x) => Math.abs(x.userScore - x.cpuScore) <= 4).length;
  const best = Math.max(...g.board.map((p) => p.rating));
  const theyGotBest = g.picks.some((p) => p.side === "cpu" && p.rating === best);
  const sumPen = g.user.reduce((a, e) => a + (e ? e.pen : 0), 0);
  const score =
    (len >= 6 ? 2 : 0) +
    (len === 7 ? 1 : 0) +
    Math.min(close, 3) * 0.6 +
    (g.first === "cpu" ? 1.5 : 0) +
    (theyGotBest ? 1.5 : 0) +
    (g.cs > g.us ? 1.5 : 0) -
    sumPen * 0.3;
  out.push({ score, theyGotBest, ...g });
}
out.sort((a, b) => b.score - a.score);
writeFileSync(`${process.argv[5] ?? "/tmp"}/sims-snake-${POOL}.json`, JSON.stringify(out.slice(0, 20), null, 1));
for (const g of out.slice(0, 6)) {
  console.log(
    `\n== ${g.seed} score ${g.score.toFixed(1)} · first ${g.first} · series ${g.s.userWins}-${g.s.cpuWins} · power ${g.us.toFixed(1)} vs ${g.cs.toFixed(1)} · left over ${g.leftOver.join(", ")}`,
  );
  console.log("  picks", g.picks.map((p) => `${p.side === "user" ? "Y" : "T"}:${p.name} ${p.rating}`).join(" | "));
  console.log("  you", g.user.map((e) => e && `${e.slot} ${e.name}${e.pen ? " −" + e.pen : ""}`).join(", "));
  console.log("  them", g.cpu.map((e) => e && `${e.slot} ${e.name}${e.pen ? " −" + e.pen : ""}`).join(", "));
  console.log("  games", g.s.games.map((x) => `${x.userScore}-${x.cpuScore}`).join(" "));
}

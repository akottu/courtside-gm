// Plays Deficit games on the real engine (you start short, they start with the full $25), with a scripted
// value-bidding strategy, scores each for a comeback trailer (a big gap, a series win from behind, close games)
// and writes the best to a JSON file. From the repo root:
//   npx tsx video/tools/play_deficit.ts <pool> <cpu level> <games> [out dir]
import {
  createModeDraft,
  submitUserAction,
  advanceAfterReveal,
  awardNextFreePlayer,
  placeUserPick,
  canUserBid,
  type DraftState,
} from "@/domain/draft/draft";
import { drawPool } from "@/domain/players/pools";
import { seedBrowserGame } from "@/domain/rng";
import { simulateSeries, teamStrength } from "@/domain/simulation/simulation";
import { chemistryBoost } from "@/domain/draft/chemistry";
import { STARTING_BUDGET } from "@/domain/types";
import { writeFileSync } from "node:fs";

const POOL = process.argv[2] ?? "nba-75";
const DIFF = (process.argv[3] ?? "all-star") as never;
const N = Number(process.argv[4] ?? 300);

function play(seed: string, short: number) {
  seedBrowserGame(seed);
  const pool = drawPool(POOL);
  let d: DraftState = createModeDraft({
    category: POOL,
    pool,
    difficulty: DIFF,
    userBudget: short,
    cpuBudget: STARTING_BUDGET,
    mode: "deficit",
  });
  const rounds: unknown[] = [];
  let guard = 0;
  while (d.phase !== "done" && guard++ < 200) {
    if (d.phase === "bidding" && d.currentPlayer) {
      const p = d.currentPlayer;
      const open = d.userRoster.filter((s) => !s).length;
      // Value bidding on a short budget: never chase the biggest stars, pick up good players cheap.
      const perSlot = d.userBudget / Math.max(1, open);
      let amount = p.rating >= 96 ? Math.round(perSlot * 1.6) : p.rating >= 92 ? Math.round(perSlot * 1.1) : 1;
      if (open === 1) amount = d.userBudget;
      amount = Math.max(0, Math.min(amount, d.userBudget));
      const before = { you: d.userBudget, them: d.cpuBudget };
      d = canUserBid(d)
        ? submitUserAction(d, { passed: false, amount })
        : submitUserAction(d, { passed: false, amount: 0 });
      if (d.phase === "revealing" && d.reveal) {
        const rv = d.reveal;
        rounds.push({
          name: rv.player.name,
          rating: rv.player.rating,
          pos: rv.player.positions,
          team: rv.player.teams[0],
          season: rv.player.season,
          userBid: rv.userBid,
          cpuBid: rv.cpuBid,
          userPassed: rv.userPassed,
          cpuPassed: rv.cpuPassed,
          winner: rv.winner,
          tie: rv.tie,
          paid: rv.amountPaid,
          before,
        });
      }
    } else if (d.phase === "revealing") d = advanceAfterReveal(d);
    else if (d.phase === "auto-awarding") d = awardNextFreePlayer(d);
    else if (d.phase === "placing") d = placeUserPick(d, (d.placementOptions ?? [0])[0]);
    else break;
  }
  if (d.phase !== "done") return null;
  const s = simulateSeries(d.userRoster, d.cpuRoster, d.category, `deficit-${d.category}`);
  const us = teamStrength(d.userRoster) + chemistryBoost(d.userRoster, d.category);
  const cs = teamStrength(d.cpuRoster) + chemistryBoost(d.cpuRoster, d.category);
  const roster = (r: typeof d.userRoster) =>
    r.map(
      (e) =>
        e && {
          name: e.player.name,
          rating: e.player.rating,
          pos: e.player.positions,
          team: e.player.teams[0],
          season: e.player.season,
          paid: e.paid,
          auto: !!e.auto,
        },
    );
  return { seed, short, rounds, s, us, cs, user: roster(d.userRoster), cpu: roster(d.cpuRoster) };
}

const out = [];
for (let i = 0; i < N; i++) {
  const short = 10 + (i % 5); // $10-14: $11-15 short
  const g = play(`trailer-deficit-${POOL}-${i}`, short);
  if (!g || g.s.winner !== "user") continue;
  const rs = g.rounds as { winner: string; rating: number; paid: number }[];
  const len = g.s.games.length;
  const close = g.s.games.filter((x) => Math.abs(x.userScore - x.cpuScore) <= 4).length;
  // A comeback: down in the series at some point, and a star won on the cheap.
  let you = 0,
    them = 0,
    trailed = false;
  for (const x of g.s.games) {
    if (x.userScore > x.cpuScore) you++;
    else them++;
    if (them > you) trailed = true;
  }
  const steal = rs.some((r) => r.winner === "user" && r.rating >= 92 && r.paid <= 3);
  const score =
    (len === 7 ? 3 : len === 6 ? 1 : 0) +
    (trailed ? 2 : 0) +
    (steal ? 2 : 0) +
    (g.cs > g.us ? 2 : 0) +
    Math.min(close, 3) * 0.5 +
    (rs.length <= 12 ? 1 : 0);
  out.push({ score, trailed, ...g });
}
out.sort((a, b) => b.score - a.score);
writeFileSync(`${process.argv[5] ?? "/tmp"}/sims-deficit-${POOL}.json`, JSON.stringify(out.slice(0, 20), null, 1));
for (const g of out.slice(0, 6)) {
  console.log(
    `\n== ${g.seed} score ${g.score} start $${g.short} vs $25 · series ${g.s.userWins}-${g.s.cpuWins} trailed ${g.trailed} · power ${g.us.toFixed(1)} vs ${g.cs.toFixed(1)}`,
  );
  for (const r of g.rounds as Record<string, unknown>[])
    console.log(
      `  ${String(r.name).padEnd(22)} ${r.rating} you ${r.userPassed ? "pass" : "$" + r.userBid} them ${r.cpuPassed ? "pass" : "$" + r.cpuBid} -> ${r.winner ?? "tie"}`,
    );
  console.log("  games", g.s.games.map((x) => `${x.userScore}-${x.cpuScore}`).join(" "));
}

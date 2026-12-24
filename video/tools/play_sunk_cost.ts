// Plays Sunk Cost games on the real engine ($50 each; every bid is spent, won or lost), with a scripted
// pick-your-fights strategy (pass on most, bid hard on a few), scores each for a trailer where their losing
// bids cost them (money burned on players they didn't get, a series win, close games) and writes the best to a
// JSON file. From the repo root:
//   npx tsx video/tools/play_sunk_cost.ts <pool> <cpu level> <games> [out dir]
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
import { SUNK_COST_BUDGET } from "@/domain/modes/modes";
import { writeFileSync } from "node:fs";

const POOL = process.argv[2] ?? "nba-75";
const DIFF = (process.argv[3] ?? "all-star") as never;
const N = Number(process.argv[4] ?? 300);

function play(seed: string, pickiness: number) {
  seedBrowserGame(seed);
  const pool = drawPool(POOL);
  let d: DraftState = {
    ...createModeDraft({
      category: POOL,
      pool,
      difficulty: DIFF,
      userBudget: SUNK_COST_BUDGET,
      cpuBudget: SUNK_COST_BUDGET,
      economyBudget: SUNK_COST_BUDGET,
    }),
    allPay: true,
  };
  const rounds: unknown[] = [];
  let guard = 0;
  while (d.phase !== "done" && guard++ < 200) {
    if (d.phase === "bidding" && d.currentPlayer) {
      const p = d.currentPlayer;
      const open = d.userRoster.filter((s) => !s).length;
      // Pick your fights: losing costs, so pass on most and go hard on a few.
      const perSlot = d.userBudget / Math.max(1, open);
      let amount =
        p.rating >= 97 - pickiness
          ? Math.round(perSlot * 1.5)
          : p.rating >= 93 - pickiness
            ? Math.round(perSlot * 0.8)
            : 0;
      const left = d.pool.length - d.history.length;
      if (open >= left - 1) amount = Math.max(amount, 1);
      if (open === 1) amount = d.userBudget;
      amount = Math.max(0, Math.min(amount, d.userBudget));
      const before = { you: d.userBudget, them: d.cpuBudget };
      d = submitUserAction(d, amount > 0 && canUserBid(d) ? { passed: false, amount } : { passed: true, amount: 0 });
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
          after: { you: d.userBudget, them: d.cpuBudget },
        });
      }
    } else if (d.phase === "revealing") d = advanceAfterReveal(d);
    else if (d.phase === "auto-awarding") d = awardNextFreePlayer(d);
    else if (d.phase === "placing") d = placeUserPick(d, (d.placementOptions ?? [0])[0]);
    else break;
  }
  if (d.phase !== "done") return null;
  const s = simulateSeries(d.userRoster, d.cpuRoster, d.category, `sunk-cost-${d.category}`);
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
  return { seed, pickiness, rounds, s, us, cs, user: roster(d.userRoster), cpu: roster(d.cpuRoster) };
}

const out = [];
for (let i = 0; i < N; i++) {
  const g = play(`trailer-sunk-cost-${POOL}-${i}`, i % 4);
  if (!g || g.s.winner !== "user") continue;
  type R = {
    winner: string | null;
    userBid: number;
    cpuBid: number;
    userPassed: boolean;
    cpuPassed: boolean;
    rating: number;
  };
  const rs = g.rounds as R[];
  // Money each side burned on bids it lost.
  const burned = (side: "user" | "cpu") =>
    rs
      .filter((r) => r.winner !== side && !(side === "user" ? r.userPassed : r.cpuPassed) && r.winner !== null)
      .reduce((a, r) => a + (side === "user" ? r.userBid : r.cpuBid), 0);
  const themBurned = burned("cpu"),
    youBurned = burned("user");
  const len = g.s.games.length;
  const close = g.s.games.filter((x) => Math.abs(x.userScore - x.cpuScore) <= 4).length;
  const bigBurn = rs.some((r) => r.winner === "user" && !r.cpuPassed && r.cpuBid >= 8);
  const score =
    Math.min(themBurned, 30) / 6 +
    (themBurned > youBurned + 8 ? 2 : 0) +
    (bigBurn ? 2 : 0) +
    (len >= 6 ? 2 : 0) +
    Math.min(close, 3) * 0.5 +
    (g.cs > g.us ? 1 : 0) +
    (rs.length <= 13 ? 1.5 : rs.length <= 16 ? 0.5 : 0);
  out.push({ score, themBurned, youBurned, ...g });
}
out.sort((a, b) => b.score - a.score);
writeFileSync(`${process.argv[5] ?? "/tmp"}/sims-sunk-cost-${POOL}.json`, JSON.stringify(out.slice(0, 20), null, 1));
for (const g of out.slice(0, 6)) {
  console.log(
    `\n== ${g.seed} score ${g.score.toFixed(1)} · they burned $${g.themBurned}, you $${g.youBurned} · series ${g.s.userWins}-${g.s.cpuWins} · power ${g.us.toFixed(1)} vs ${g.cs.toFixed(1)}`,
  );
  for (const r of g.rounds as Record<string, unknown>[])
    console.log(
      `  ${String(r.name).padEnd(22)} ${r.rating} you ${r.userPassed ? "pass" : "$" + r.userBid} them ${r.cpuPassed ? "pass" : "$" + r.cpuBid} -> ${r.winner ?? "tie"}  $${(r.after as { you: number }).you}/$${(r.after as { them: number }).them}`,
    );
  console.log("  games", g.s.games.map((x) => `${x.userScore}-${x.cpuScore}`).join(" "));
}

// Plays Mystery games on the real engine with a scripted hint/bid strategy, scores each for a good trailer story
// (series win, a big hint-driven buy, close games) and writes the best to a JSON file. From the repo root:
//   npx tsx video/tools/play_mystery.ts <pool> <cpu level> <games> [out dir]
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
import { HINT_COSTS, revealAll, type HintType } from "@/domain/modes/mystery";
import { hintSpend } from "@/domain/cpu/mysteryBrain";
import { getTier } from "@/domain/players/tiers";
import { writeFileSync } from "node:fs";

const POOL = process.argv[2] ?? "nba-75";
const DIFF = (process.argv[3] ?? "all-star") as never;
const N = Number(process.argv[4] ?? 300);
type Hints = Record<HintType, boolean>;

function play(seed: string) {
  seedBrowserGame(seed);
  const pool = drawPool(POOL);
  let d: DraftState = createModeDraft({ category: POOL, pool, difficulty: DIFF, mode: "mystery" });
  const rounds: unknown[] = [];
  let hintsSpent = 0;
  let guard = 0;
  while (d.phase !== "done" && guard++ < 200) {
    if (d.phase === "bidding" && d.currentPlayer) {
      const p = d.currentPlayer;
      const hints: Hints = { position: false, era: false, team: false, tier: false, rating: false };
      const buy = (h: HintType) => {
        if (d.userBudget - HINT_COSTS[h] < 2 || hints[h]) return;
        hints[h] = true;
        hintsSpent += HINT_COSTS[h];
        d = { ...d, userBudget: d.userBudget - HINT_COSTS[h] };
      };
      const open = d.userRoster.filter((s) => !s).length;
      // Strategy: early on, buy the tier; a top tier gets the exact rating too; position when it matters.
      if (open >= 3 && d.userBudget >= 8) buy("tier");
      const r = revealAll(p, hints);
      if (r.tier && ["Diamond", "Prism"].includes(r.tier) && d.userBudget >= 10) buy("rating");
      if (open <= 2 && d.userBudget >= 4) buy("position");
      const shown = revealAll(p, hints);
      let amount = 1;
      if (shown.rating !== undefined)
        amount = shown.rating >= 95 ? Math.min(d.userBudget, 12) : shown.rating >= 92 ? 7 : 3;
      else if (shown.tier)
        amount = ["Diamond", "Prism"].includes(shown.tier)
          ? 8
          : shown.tier === "Platinum"
            ? 5
            : shown.tier === "Gold"
              ? 2
              : 1;
      if (open === 1) amount = d.userBudget;
      amount = Math.max(0, Math.min(amount, d.userBudget));
      const before = { budget: d.userBudget, cpuSpent: hintSpend(d, "cpu") };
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
          tier: getTier(rv.player.rating).name,
          hints: Object.keys(hints).filter((h) => hints[h as HintType]),
          revealed: shown,
          userBid: rv.userBid,
          cpuBid: rv.cpuBid,
          userPassed: rv.userPassed,
          cpuPassed: rv.cpuPassed,
          winner: rv.winner,
          tie: rv.tie,
          coinFlip: rv.coinFlip,
          paid: rv.amountPaid,
          budgetBefore: before.budget,
          cpuHintSpentBefore: before.cpuSpent,
          cpuHintSpentAfter: hintSpend(d, "cpu"),
        });
      }
    } else if (d.phase === "revealing") d = advanceAfterReveal(d);
    else if (d.phase === "auto-awarding") d = awardNextFreePlayer(d);
    else if (d.phase === "placing") d = placeUserPick(d, (d.placementOptions ?? [0])[0]);
    else break;
  }
  if (d.phase !== "done") return null;
  const s = simulateSeries(d.userRoster, d.cpuRoster, d.category, `mys-${d.category}`);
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
  return {
    seed,
    rounds,
    s,
    us,
    cs,
    hintsSpent,
    cpuHints: hintSpend(d, "cpu"),
    user: roster(d.userRoster),
    cpu: roster(d.cpuRoster),
  };
}

const out = [];
for (let i = 0; i < N; i++) {
  const g = play(`trailer-mystery-${POOL}-${i}`);
  if (!g || g.s.winner !== "user") continue;
  const rs = g.rounds as { winner: string; hints: string[]; rating: number; paid: number }[];
  const bigReveal = rs.some((r) => r.winner === "user" && r.hints.includes("rating") && r.rating >= 95);
  const len = g.s.games.length;
  const score =
    (len === 7 ? 3 : len === 6 ? 2 : 0) + (bigReveal ? 3 : 0) + (g.cpuHints > 0 ? 1 : 0) + (rs.length <= 12 ? 1 : 0);
  out.push({ score, ...g });
}
out.sort((a, b) => b.score - a.score);
writeFileSync(`${process.argv[5] ?? "/tmp"}/sims-${POOL}.json`, JSON.stringify(out.slice(0, 20), null, 1));
for (const g of out.slice(0, 6)) {
  console.log(
    `\n== ${g.seed} score ${g.score} series ${g.s.userWins}-${g.s.cpuWins} power ${g.us.toFixed(1)} vs ${g.cs.toFixed(1)} hints you $${g.hintsSpent} them $${g.cpuHints}`,
  );
  for (const r of g.rounds as Record<string, unknown>[])
    console.log(
      `  ${String(r.name).padEnd(22)} ${r.rating} ${r.tier.toString().padEnd(8)} hints[${(r.hints as string[]).join(",")}] you ${r.userPassed ? "pass" : "$" + r.userBid} them ${r.cpuPassed ? "pass" : "$" + r.cpuBid} -> ${r.winner ?? "tie"}`,
    );
  console.log("  games", g.s.games.map((x) => `${x.userScore}-${x.cpuScore}`).join(" "));
}

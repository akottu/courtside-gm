// Plays Full GM games on the real engine (13-man rosters, $100 each, a 26-player pool, the leftover money
// buying facilities), with a scripted strategy that spreads the money for depth (a few real bids on stars, the
// rest cheap), scores each for a trailer (a series win, a long series, them blowing big on one star, a steal,
// a bench that matters) and writes the best to a JSON file. From the repo root:
//   npx tsx video/tools/play_full_gm.ts <pool> <cpu level> <games> [out dir]
import {
  createModeDraft,
  submitUserAction,
  advanceAfterReveal,
  awardNextFreePlayer,
  placeUserPick,
  pickSlotFromOptions,
  rulesOf,
  canUserBid,
  type DraftState,
} from "@/domain/draft/draft";
import { getPool } from "@/domain/players/pools";
import { random, seedBrowserGame } from "@/domain/rng";
import {
  GM_BUDGET,
  GM_POOL_SIZE,
  GM_POSITIONS,
  designateStars,
  facilityFor,
  gmTeamStrength,
  simulateGmSeries,
} from "@/domain/modes/fullGm";
import { writeFileSync } from "node:fs";

const POOL = process.argv[2] ?? "nba-75";
const DIFF = (process.argv[3] ?? "all-star") as never;
const N = Number(process.argv[4] ?? 300);

function play(seed: string, style: number) {
  seedBrowserGame(seed);
  // As the Full GM page does it: 26 players drawn from the pool.
  const pool = [...getPool(POOL)].sort(() => random("gm-shuffle") - 0.5).slice(0, GM_POOL_SIZE);
  if (pool.length < GM_POOL_SIZE) return null;
  let d: DraftState = createModeDraft({
    category: POOL,
    pool,
    difficulty: DIFF,
    rules: "full-gm",
    userBudget: GM_BUDGET,
    cpuBudget: GM_BUDGET,
  });
  const rounds: Record<string, unknown>[] = [];
  let guard = 0;
  while (d.phase !== "done" && guard++ < 400) {
    if (d.phase === "bidding" && d.currentPlayer) {
      const p = d.currentPlayer;
      const open = d.userRoster.filter((s) => !s).length;
      const perSlot = d.userBudget / Math.max(1, open);
      // Depth: go big only on the very best, fair on good players, a dollar or two on the rest; never more
      // than one player at a position the roster already has three of, and always $1 kept for each open spot.
      const star = 97 - (style % 2),
        good = 92 - (style >> 1);
      const held = d.userRoster.filter(Boolean).map((e) => e!.player.positions[0]);
      const crowded = held.filter((x) => x === p.positions[0]).length >= 3;
      let amount = crowded
        ? 1
        : p.rating >= star
          ? Math.round(perSlot * 3)
          : p.rating >= good
            ? Math.round(perSlot * 1.2)
            : style % 3 === 0
              ? 2
              : 1;
      if (open === 1) amount = d.userBudget;
      amount = Math.max(0, Math.min(amount, d.userBudget - (open - 1)));
      const before = { you: d.userBudget, them: d.cpuBudget };
      d = submitUserAction(d, canUserBid(d) ? { passed: false, amount } : { passed: true, amount: 0 });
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
    else if (d.phase === "auto-awarding") {
      const before = d.history.length;
      d = awardNextFreePlayer(d);
      const h = d.history[d.history.length - 1] as unknown as { player?: { name: string } } | undefined;
      if (d.history.length > before && h?.player) rounds.push({ name: h.player.name, free: true });
    } else if (d.phase === "placing") {
      const opts = d.placementOptions ?? [0];
      const pos = d.pendingEntry?.player.positions ?? [];
      d = placeUserPick(d, pickSlotFromOptions(pos, opts, rulesOf(d)));
    } else break;
  }
  if (d.phase !== "done") return null;
  const left = { user: d.userBudget, cpu: d.cpuBudget };
  const s = simulateGmSeries(d.userRoster, d.cpuRoster, undefined, d.category, left);
  const us = gmTeamStrength(d.userRoster, d.category) + facilityFor(left.user).bonus;
  const cs = gmTeamStrength(d.cpuRoster, d.category) + facilityFor(left.cpu).bonus;
  const roster = (r: typeof d.userRoster) =>
    r.map((e, i) =>
      e
        ? {
            slot: GM_POSITIONS[i],
            name: e.player.name,
            rating: e.player.rating,
            pos: e.player.positions,
            team: e.player.teams[0],
            season: e.player.season,
            paid: e.paid,
            auto: e.autoAwarded ?? false,
          }
        : null,
    );
  return {
    seed,
    style,
    rounds,
    s: { games: s.games, userWins: s.userWins, cpuWins: s.cpuWins, winner: s.winner },
    stars: { user: designateStars(d.userRoster), cpu: designateStars(d.cpuRoster) },
    left,
    facility: { user: facilityFor(left.user), cpu: facilityFor(left.cpu) },
    us,
    cs,
    user: roster(d.userRoster),
    cpu: roster(d.cpuRoster),
  };
}

const out = [];
for (let i = 0; i < N; i++) {
  const g = play(`trailer-full-gm-${POOL}-${i}`, i % 6);
  if (!g || g.s.winner !== "user") continue;
  type R = { winner?: string; userBid?: number; cpuBid?: number; rating?: number; free?: boolean };
  const rs = g.rounds as R[];
  const bids = rs.filter((r) => !r.free);
  const bigSplash = Math.max(0, ...bids.filter((r) => r.winner === "cpu").map((r) => r.cpuBid ?? 0));
  const steal = bids.some((r) => r.winner === "user" && (r.rating ?? 0) >= 94 && (r.userBid ?? 99) <= 8);
  const len = g.s.games.length;
  const close = g.s.games.filter((x) => Math.abs(x.userScore - x.cpuScore) <= 4).length;
  const freeStars = (g.cpu as ({ rating: number; auto: boolean } | null)[]).filter(
    (e) => e && e.auto && e.rating >= 95,
  ).length;
  const score =
    Math.min(bigSplash, 45) / 9 -
    freeStars * 1.5 +
    (steal ? 2 : 0) +
    (len >= 6 ? 2 : 0) +
    (len === 7 ? 1 : 0) +
    Math.min(close, 3) * 0.5 +
    (g.cs > g.us ? 1.5 : 0) +
    (bids.length <= 30 ? 1 : 0);
  out.push({ score, bigSplash, steal, ...g });
}
out.sort((a, b) => b.score - a.score);
writeFileSync(`${process.argv[5] ?? "/tmp"}/sims-full-gm-${POOL}.json`, JSON.stringify(out.slice(0, 20), null, 1));
for (const g of out.slice(0, 5)) {
  console.log(
    `\n== ${g.seed} score ${g.score.toFixed(1)} · splash $${g.bigSplash} steal ${g.steal} · series ${g.s.userWins}-${g.s.cpuWins} · power ${g.us.toFixed(1)} vs ${g.cs.toFixed(1)} · left $${g.left.user}/$${g.left.cpu} (${g.facility.user.name} / ${g.facility.cpu.name})`,
  );
  for (const r of g.rounds as Record<string, unknown>[])
    console.log(
      r.free
        ? `  ${String(r.name).padEnd(22)} free`
        : `  ${String(r.name).padEnd(22)} ${r.rating} you ${r.userPassed ? "pass" : "$" + r.userBid} them ${r.cpuPassed ? "pass" : "$" + r.cpuBid} -> ${r.winner ?? "tie"}`,
    );
  console.log("  games", g.s.games.map((x) => `${x.userScore}-${x.cpuScore}`).join(" "));
}

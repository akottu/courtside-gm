/**
 * Where should each CPU level's Playoff Run rating start? Plays 16-GM Playoff
 * Run drafts with its fifteen CPU GMs plus a Starter seat for you, scores every
 * pair of seats by who finished higher (the bracket, ties as draws), and
 * fits Elo ratings (RATING_SCALE) anchored at the Starter.
 *
 *   N=40 npx tsx scripts/cpu/playoff-run-ratings.ts
 */
import { CPU_TIER_IDS, type CpuTier } from "@/domain/cpu/cpu";
import { groupBrainBid } from "@/domain/cpu/groupBrain";
import {
  createGroupDraft,
  groupBidders,
  groupPlacementOptions,
  groupToPlace,
  placeGroupPick,
  playBracket,
  resolveGroupRound,
  startGroupRounds,
  type GroupAction,
  type GroupState,
} from "@/domain/pvp/groupDraft";
import { pickSlotFromOptions } from "@/domain/draft/draft";
import { getPool } from "@/domain/players/pools";
import { pickRandomPool } from "@/domain/players/randomPool";
import { RATING_SCALE } from "@/domain/pvp/rating";
import { withSeed } from "@/domain/rng";
import type { CategoryId } from "@/domain/types";

// You (a Starter's play, the anchor) and Playoff Run's fifteen CPU GMs: two at each level and a third Legend.
const SEATS: CpuTier[] = ["starter", ...CPU_TIER_IDS.flatMap((t) => (t === "legend" ? [t, t, t] : [t, t]))];
const N = Number(process.env.N ?? 30);

function placeAll(state: GroupState): GroupState {
  let s = state;
  for (let seat = 0; seat < s.seats.length; seat++) {
    for (let guard = 0; guard < 10; guard++) {
      const entry = groupToPlace(s, seat);
      if (!entry) break;
      s = placeGroupPick(s, seat, pickSlotFromOptions(entry.player.positions, groupPlacementOptions(s, seat)));
    }
  }
  return s;
}

// score[i][j]: how often seat i finished above seat j (ties half).
const score = SEATS.map(() => SEATS.map(() => 0));
for (let g = 0; g < N; g++) {
  const results = withSeed(`prr-${process.env.SEED ?? ""}-${g}`, () => {
    const category = pickRandomPool(SEATS.length * 5) as CategoryId;
    const members = SEATS.map((t, i) => ({ userId: `s${i}`, name: t }));
    let s = placeAll(startGroupRounds(createGroupDraft(category, getPool(category), members)));
    for (let guard = 0; guard < 400 && !s.done; guard++) {
      const actions: Record<number, GroupAction> = {};
      for (const seat of groupBidders(s)) actions[seat] = groupBrainBid(s, seat, SEATS[seat]);
      s = placeAll(resolveGroupRound(s, actions));
    }
    return playBracket(s);
  });
  // Place: how many rounds each seat survived.
  const rounds = SEATS.map(() => 0);
  results.rounds.forEach((round, r) =>
    round.forEach((m) => {
      if (m.winner !== null) rounds[m.winner] = Math.max(rounds[m.winner], r + 1);
    }),
  );
  if (results.champion !== null) rounds[results.champion] += 1;
  for (let i = 0; i < SEATS.length; i++)
    for (let j = 0; j < SEATS.length; j++)
      if (i !== j) score[i][j] += rounds[i] > rounds[j] ? 1 : rounds[i] === rounds[j] ? 0.5 : 0;
  process.stderr.write(`${g + 1}/${N}\r`);
}

if (process.env.DUMP) {
  console.log(JSON.stringify({ N, score }));
  process.exit(0);
}

// Fit ratings by gradient ascent on the pairwise likelihood.
const r = SEATS.map(() => 0);
for (let it = 0; it < 4000; it++) {
  const grad = SEATS.map(() => 0);
  for (let i = 0; i < SEATS.length; i++)
    for (let j = 0; j < SEATS.length; j++) {
      if (i === j) continue;
      const p = 1 / (1 + 10 ** ((r[j] - r[i]) / RATING_SCALE));
      grad[i] += score[i][j] / N - p;
    }
  for (let i = 0; i < SEATS.length; i++) r[i] += 40 * grad[i];
  const anchor = r[0];
  for (let i = 0; i < SEATS.length; i++) r[i] -= anchor;
}
for (let i = 1; i < SEATS.length; i++) {
  const champ = score[i].reduce((a, b) => a + b, 0) / (N * (SEATS.length - 1));
  console.log(
    `${SEATS[i].padEnd(13)} ${Math.round(r[i]) >= 0 ? "+" : ""}${Math.round(r[i])} vs Starter · finishes above others ${(champ * 100).toFixed(0)}%`,
  );
}

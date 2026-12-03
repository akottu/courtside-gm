// How each CPU level bids differently on one player with getCpuBid
// (src/domain/cpu/cpu.ts; the group CPU's classicGroupBid uses it, one-on-one
// games use cpuBrain), and that a stronger level drafts a better team.
// Statistical checks run over fixed seeds, so they give the same answer every run.
import assert from "node:assert/strict";
import { test } from "node:test";
import { getCpuBid, type CpuDecision, type CpuDifficulty, type CpuTier } from "@/domain/cpu/cpu";
import { CATEGORIES } from "@/domain/players/categories";
import {
  createGroupDraft,
  groupCurrentPlayer,
  groupOpenSlots,
  groupOwing,
  groupPlacementOptions,
  groupToPlace,
  placeGroupPick,
  playBracket,
  resolveGroupRound,
  startGroupRounds,
  type GroupState,
} from "@/domain/pvp/groupDraft";
import { withSeed } from "@/domain/rng";
import { ALL_PLAYERS, assertLegal, bidSpots, firstPickBids, meanBid, passRate, withRating } from "../../helpers/cpu";

/** The levels that read your budget (the docs: "budget bullying", "reads your budget"). */
const BUDGET_READERS: CpuTier[] = ["superstar", "hall-of-fame", "legend"];

// ── Budget-reading levels ───────────────────────────────────────────

test("All-NBA, Hall of Fame and Legend never bid more than $1 over what the opponent has left", () => {
  for (const [i, s] of Array.from(bidSpots(2000, "reads").entries())) {
    for (const difficulty of [...BUDGET_READERS, "hard" as const]) {
      const d = withSeed(`reads:${i}`, () => getCpuBid({ ...s, difficulty }));
      if (d.passed) continue;
      const most = (s.opponentSlotsRemaining ?? 1) <= 0 ? 0 : s.opponentBudget! + 1;
      assert.ok(d.amount <= most, `${difficulty} bid $${d.amount} against $${s.opponentBudget}`);
    }
  }
});

test("All-NBA, Hall of Fame and Legend bid $0 on a 95 once the opponent's roster is full", () => {
  for (const difficulty of BUDGET_READERS) {
    for (let k = 0; k < 100; k++) {
      const d = withSeed(`oppfull:${k}`, () =>
        getCpuBid({
          player: withRating(95),
          budget: 12,
          slotsRemaining: 1,
          opponentBudget: 20,
          opponentSlotsRemaining: 0,
          poolAvgRating: 84,
          difficulty,
        }),
      );
      assert.deepEqual(d, { passed: false, amount: 0 }, difficulty);
    }
  }
});

test("All-NBA and up pass on players rated 70-78 in an 84-average pool while they have slots to spare", () => {
  for (const difficulty of BUDGET_READERS) {
    for (const rating of [70, 74, 78]) {
      assert.equal(passRate(firstPickBids(difficulty, rating, 150, 84)), 1, `${difficulty} bid on a ${rating}`);
    }
  }
});

// ── Lower levels ────────────────────────────────────────────────────

test("Rookie passes on a 95 in some seeded first-pick spots", () => {
  assert.ok(passRate(firstPickBids("rookie", 95)) > 0);
});

test("Starter and All-Star never pass on a player rated 80 or more", () => {
  for (const difficulty of ["starter", "all-star"] as const) {
    for (const rating of [80, 85, 90, 95, 99]) {
      assert.equal(passRate(firstPickBids(difficulty, rating, 150)), 0, `${difficulty} passed on a ${rating}`);
    }
  }
});

test("Rookie bids more on average than Starter for a 74", () => {
  assert.ok(meanBid(firstPickBids("rookie", 74)) > meanBid(firstPickBids("starter", 74)));
});

test("Pro bids less on average than Starter for players rated 80 to 95", () => {
  for (const rating of [80, 85, 90, 95]) {
    assert.ok(meanBid(firstPickBids("pro", rating)) < meanBid(firstPickBids("starter", rating)), `rated ${rating}`);
  }
});

// ── Whole drafts ────────────────────────────────────────────────────

/** Two levels draft against each other on the two-seat round-by-round engine; returns the finished draft. */
function duel(seed: string, a: CpuDifficulty, b: CpuDifficulty, category: string): GroupState {
  return withSeed(seed, () => {
    const levels = [a, b];
    const members = [
      { userId: "a", name: "A" },
      { userId: "b", name: "B" },
    ];
    let s = startGroupRounds(createGroupDraft(category as GroupState["category"], ALL_PLAYERS, members));
    for (let guard = 0; guard < 300 && !s.done; guard++) {
      for (let seat = 0; seat < 2; seat++) {
        while (groupToPlace(s, seat)) s = placeGroupPick(s, seat, groupPlacementOptions(s, seat)[0]);
      }
      const player = groupCurrentPlayer(s)!;
      const queue = s.queue ?? [];
      const poolAvgRating = queue.reduce((sum, p) => sum + p.rating, 0) / queue.length;
      const actions: Record<number, CpuDecision> = {};
      for (const seat of groupOwing(s)) {
        const other = 1 - seat;
        const d = getCpuBid({
          player,
          budget: s.seats[seat].budget,
          slotsRemaining: groupOpenSlots(s, seat),
          opponentBudget: s.seats[other].budget,
          opponentSlotsRemaining: groupOpenSlots(s, other),
          poolAvgRating,
          cpuRoster: s.seats[seat].roster,
          category: s.category,
          difficulty: levels[seat],
        });
        assertLegal(d, s.seats[seat].budget, `${levels[seat]} in a draft`);
        actions[seat] = d;
      }
      s = resolveGroupRound(s, actions);
    }
    assert.ok(s.done, "the draft finishes");
    return s;
  });
}

/** Share of seeded drafts in which `strong` ends with the higher team rating (sides alternate). */
function strongerShare(weak: CpuTier, strong: CpuTier, games: number): number {
  let wins = 0;
  for (let k = 0; k < games; k++) {
    const swap = k % 2 === 1;
    const seed = `duel:${weak}:${strong}:${k}`;
    const s = duel(seed, swap ? strong : weak, swap ? weak : strong, CATEGORIES[k % CATEGORIES.length].id);
    const ratings = withSeed(seed, () => playBracket(s).teamRatings);
    if (ratings[swap ? 0 : 1] > ratings[swap ? 1 : 0]) wins++;
  }
  return wins / games;
}

test("bidding with getCpuBid on the two-seat group engine, Legend beats Rookie and All-NBA beats All-Star in most of 24 seeded drafts", () => {
  // Measured over 100 drafts (Dec 3 2026, pools of season versions): Rookie v Legend 88%,
  // All-Star v All-NBA 91%; these 24 seeded drafts: 83% and 88%.
  // (Starter v All-Star is left out: 62% over 100 drafts, too close to even for 24.)
  const GAMES = 24;
  const pairs: [CpuTier, CpuTier, number][] = [
    ["rookie", "legend", 0.7],
    ["all-star", "superstar", 0.75],
  ];
  for (const [weak, strong, bar] of pairs) {
    const share = strongerShare(weak, strong, GAMES);
    assert.ok(share > bar, `${strong} beat ${weak} in only ${(share * 100).toFixed(0)}% of drafts`);
  }
});

// The CPU's bid on one player in the standard economy ($25, five slots):
// getCpuBid (src/domain/cpu/cpu.ts). Its caller is the group CPU's classicGroupBid
// (src/domain/cpu/groupBrain.ts); one-on-one games use cpuBrain instead.
// How each level differs: standardBidLevels.test.ts.
import assert from "node:assert/strict";
import { test } from "node:test";
import { CPU_TIER_IDS, getCpuBid, normalizeDifficulty, type CpuDifficulty } from "@/domain/cpu/cpu";
import { withSeed } from "@/domain/rng";
import { STARTING_BUDGET, type Player } from "@/domain/types";
import { LEGACY_IDS, POOL, assertLegal, bidSpots, entry, firstPickBids, meanBid, withRating } from "../../helpers/cpu";

// ── Happy ───────────────────────────────────────────────────────────

test("in 3,000 varied spots every level's bid is whole dollars, from $0 to what the CPU has", () => {
  for (const [i, s] of Array.from(bidSpots(3000, "legal").entries())) {
    const d = withSeed(`legal:${i}`, () => getCpuBid(s));
    assertLegal(d, s.budget, `${s.difficulty} $${s.budget}/${s.slotsRemaining} slots, rated ${s.player.rating}`);
  }
});

test("every level bids more on average for a 95 than for a 72 in the same first-pick spot", () => {
  for (const difficulty of CPU_TIER_IDS) {
    const star = meanBid(firstPickBids(difficulty, 95));
    const scrub = meanBid(firstPickBids(difficulty, 72));
    assert.ok(star > scrub, `${difficulty}: $${star.toFixed(2)} for a 95 vs $${scrub.toFixed(2)} for a 72`);
  }
});

test("a Starter bids more, never less, for a player whose teammate is already on its roster", () => {
  // Same player and seed; the only difference is who already holds the CPU's last slot.
  const star = POOL.find(
    (p) => p.rating >= 85 && p.rating < 92 && POOL.some((q) => q.id !== p.id && q.teams[0] === p.teams[0]),
  )!;
  const mate = POOL.find((q) => q.id !== star.id && q.teams[0] === star.teams[0])!;
  const stranger = POOL.find((q) => !q.teams.some((t) => star.teams.includes(t)))!;
  const bidWith = (k: number, other: Player) =>
    withSeed(
      `chem:${k}`,
      () =>
        getCpuBid({
          player: star,
          budget: 20,
          slotsRemaining: 4,
          opponentBudget: 20,
          opponentSlotsRemaining: 4,
          poolAvgRating: 84,
          cpuRoster: [null, null, null, null, entry(other, 5)],
          category: "modern-day",
          difficulty: "starter",
        }).amount,
    );
  let higher = 0;
  let lower = 0;
  for (let k = 0; k < 200; k++) {
    const withMate = bidWith(k, mate);
    const withStranger = bidWith(k, stranger);
    if (withMate > withStranger) higher++;
    if (withMate < withStranger) lower++;
  }
  assert.ok(higher > 0, "the teammate never raised the bid");
  assert.equal(lower, 0, "the teammate lowered the bid");
});

test("the same seed and spot always give the same bid", () => {
  for (const [i, s] of Array.from(bidSpots(500, "det").entries())) {
    assert.deepEqual(
      withSeed(`det:${i}`, () => getCpuBid(s)),
      withSeed(`det:${i}`, () => getCpuBid(s)),
    );
  }
});

test("Rookie through All-Star never put the whole $25 into the first player", () => {
  for (const difficulty of ["rookie", "pro", "starter", "all-star"] as const) {
    for (const rating of [72, 80, 88, 93, 99]) {
      for (const d of firstPickBids(difficulty, rating, 200)) {
        assert.ok(d.amount < STARTING_BUDGET, `${difficulty} bid $${d.amount} on a ${rating}`);
      }
    }
  }
});

// ── Sad ─────────────────────────────────────────────────────────────

test("a CPU with no open slot passes on everyone", () => {
  for (const [i, s] of Array.from(bidSpots(800, "full").entries())) {
    const d = withSeed(`full:${i}`, () => getCpuBid({ ...s, slotsRemaining: 0, budget: 10 }));
    assert.deepEqual(d, { passed: true, amount: 0 }, `${s.difficulty} rated ${s.player.rating}`);
  }
});

test("a broke CPU with open slots bids $0 instead of passing", () => {
  // The draft engine treats a broke side as bidding $0 on everyone (it can't pass).
  for (const [i, s] of Array.from(bidSpots(800, "broke").entries())) {
    const d = withSeed(`broke:${i}`, () =>
      getCpuBid({ ...s, slotsRemaining: Math.max(1, s.slotsRemaining), budget: 0 }),
    );
    assert.deepEqual(d, { passed: false, amount: 0 }, `${s.difficulty} rated ${s.player.rating}`);
  }
});

/** A last-slot spot: $1–$10 left, one slot, rated `rating`, against $5 and one slot. */
const lastSlotBid = (difficulty: CpuDifficulty, rating: number, k: number) =>
  withSeed(`last:${k}`, () =>
    getCpuBid({
      player: withRating(rating),
      budget: 1 + (k % 10),
      slotsRemaining: 1,
      opponentBudget: 5,
      opponentSlotsRemaining: 1,
      poolAvgRating: 88,
      difficulty,
    }),
  );

test("Starter and every level above it bid on whoever comes up for their last open slot", () => {
  for (const difficulty of CPU_TIER_IDS.slice(CPU_TIER_IDS.indexOf("starter"))) {
    for (let k = 0; k < 150; k++) {
      for (const rating of [62, 72, 78, 85, 95]) {
        assert.equal(lastSlotBid(difficulty, rating, k).passed, false, `${difficulty} passed on a ${rating}`);
      }
    }
  }
});

test(
  "Rookie and Pro bid on whoever comes up for their last open slot",
  { todo: "violations.md: CPU comment vs code (Rookie and Pro can pass on their last slot)" },
  () => {
    for (const difficulty of ["rookie", "pro"] as const) {
      for (let k = 0; k < 150; k++) {
        for (const rating of [62, 72, 78, 85, 95]) {
          assert.equal(lastSlotBid(difficulty, rating, k).passed, false, `${difficulty} passed on a ${rating}`);
        }
      }
    }
  },
);

// ── Invalid input ───────────────────────────────────────────────────

test("a negative budget bids $0 like a broke CPU, and negative open slots pass like a full roster", () => {
  for (const difficulty of CPU_TIER_IDS) {
    const player = withRating(95);
    assert.deepEqual(getCpuBid({ player, budget: -3, slotsRemaining: 2, difficulty }), { passed: false, amount: 0 });
    assert.deepEqual(getCpuBid({ player, budget: 10, slotsRemaining: -1, difficulty }), { passed: true, amount: 0 });
  }
});

test("an unknown difficulty id, or none at all, bids exactly like Starter", () => {
  for (const [i, s] of Array.from(bidSpots(600, "unknown").entries())) {
    const starter = withSeed(`unknown:${i}`, () => getCpuBid({ ...s, difficulty: "starter" }));
    const unknown = withSeed(`unknown:${i}`, () => getCpuBid({ ...s, difficulty: "godlike" as CpuDifficulty }));
    const none = withSeed(`unknown:${i}`, () => getCpuBid({ ...s, difficulty: undefined }));
    assert.deepEqual(unknown, starter, "unknown id");
    assert.deepEqual(none, starter, "no difficulty");
  }
});

test("the old easy, medium and hard ids bid exactly like Pro, Starter and All-NBA", () => {
  for (const [i, s] of Array.from(bidSpots(600, "legacy").entries())) {
    for (const old of LEGACY_IDS) {
      const a = withSeed(`legacy:${i}`, () => getCpuBid({ ...s, difficulty: old }));
      const b = withSeed(`legacy:${i}`, () => getCpuBid({ ...s, difficulty: normalizeDifficulty(old) }));
      assert.deepEqual(a, b, old);
    }
  }
});

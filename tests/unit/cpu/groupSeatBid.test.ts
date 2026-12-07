// A CPU seat's bid in a round-by-round group draft (groupBrainBid,
// src/domain/cpu/groupBrain.ts), as the group server (src/server/groupOps.ts)
// and Playoff Run call it. Look-ahead levels: Hall of Fame and Legend. It never
// bids past one over the richest rival still bidding (mostToWinGroup).
import assert from "node:assert/strict";
import { test } from "node:test";
import type { CpuDifficulty } from "@/domain/cpu/cpu";
import { groupBrainBid, groupSeatValue, mostToWinGroup } from "@/domain/cpu/groupBrain";
import { CATEGORIES } from "@/domain/players/categories";
import { groupBidders } from "@/domain/pvp/groupDraft";
import { withSeed } from "@/domain/rng";
import { assertLegal, groupStart, playGroup } from "../../helpers/cpu";

const CLASSIC_TABLE: CpuDifficulty[] = [
  "rookie",
  "pro",
  "starter",
  "all-star",
  "superstar",
  "rookie",
  "pro",
  "starter",
];

// ── Happy ───────────────────────────────────────────────────────────

test("in seeded 8-seat drafts every classic level's bid is whole dollars within its seat's budget", () => {
  for (let k = 0; k < 3; k++) {
    const { bids } = playGroup(`group-legal-${k}`, CLASSIC_TABLE);
    for (const b of bids) assertLegal(b.action, b.budget, `seat ${b.seat} (${CLASSIC_TABLE[b.seat]})`);
  }
});

test("a Hall of Fame seat (look-ahead) bids legally in a seeded 4-seat draft that finishes with full rosters", () => {
  const tiers: CpuDifficulty[] = ["hall-of-fame", "rookie", "starter", "pro"];
  const { s, bids } = playGroup("group-hof", tiers);
  assert.ok(s.done);
  assert.ok(
    bids.some((b) => b.seat === 0 && !b.action.passed),
    "the Hall of Fame seat bid",
  );
  for (const b of bids) assertLegal(b.action, b.budget, `seat ${b.seat} (${tiers[b.seat]})`);
  for (const seat of s.seats) assert.ok(seat.roster.every(Boolean));
});

test("when every rival has $3, the look-ahead levels bid at most $4 (or pass), and do bid on someone", () => {
  // The search tries bids that top what the rivals could pay. With $25 a seat that
  // didn't read the rivals could bid far more (Starter bids up to $25 in these spots).
  let bids = 0;
  for (let k = 0; k < 8; k++) {
    const start = groupStart(`poor-rivals:${k}`, 4);
    const s = { ...start, seats: start.seats.map((x, i) => (i === 0 ? x : { ...x, budget: 3 })) };
    for (const tier of ["hall-of-fame", "legend"] as CpuDifficulty[]) {
      const a = groupBrainBid(s, 0, tier);
      assert.ok(a.amount <= 4, `${tier} bid $${a.amount} against rivals with $3 (draft ${k})`);
      if (!a.passed) bids++;
    }
  }
  assert.ok(bids > 0, "the look-ahead never bid");
});

test("the same draft state always gets the same bid from each level, whatever seed is set around it", () => {
  const s = groupStart("group-det", 4);
  for (const tier of ["rookie", "starter", "superstar", "hall-of-fame", "legend"] as CpuDifficulty[]) {
    for (const seat of groupBidders(s)) {
      assert.deepEqual(
        withSeed("unrelated", () => groupBrainBid(s, seat, tier)),
        groupBrainBid(s, seat, tier),
        `${tier} seat ${seat}`,
      );
    }
  }
});

test("over 12 seeded 8-seat drafts, All-NBA seats end with better teams than Rookie seats", () => {
  let rookie = 0;
  let superstar = 0;
  const drafts = 12;
  for (let k = 0; k < drafts; k++) {
    // Alternate which seats each level gets so seat order can't decide it.
    const tiers = Array.from({ length: 8 }, (_, i) => ((i + k) % 2 ? "rookie" : "superstar")) as CpuDifficulty[];
    const { s } = playGroup(`group-strength-${k}`, tiers);
    tiers.forEach((t, i) => {
      if (t === "rookie") rookie += groupSeatValue(s, i);
      else superstar += groupSeatValue(s, i);
    });
  }
  const per = drafts * 4;
  assert.ok(superstar / per > rookie / per + 0.15, `All-NBA ${superstar / per}, Rookie ${rookie / per}`);
});

test(
  "head to head in 400 seeded two-seat group drafts, Starter beats Pro and All-Star beats Starter in at least 55% of drafts",
  { todo: "violations.md: CPU levels in group drafts aren't in order" },
  () => {
    // Today, with these seeds: Starter over Pro 48.8%, All-Star over Starter 53.3%.
    const drafts = 400;
    const short: string[] = [];
    for (const [weak, strong] of [
      ["pro", "starter"],
      ["starter", "all-star"],
    ] as [CpuDifficulty, CpuDifficulty][]) {
      let wins = 0;
      for (let k = 0; k < drafts; k++) {
        // Sides alternate so seat order can't decide it.
        const tiers = k % 2 ? [weak, strong] : [strong, weak];
        const { s } = playGroup(`group-order:${weak}:${strong}:${k}`, tiers, CATEGORIES[k % CATEGORIES.length].id);
        const strongSeat = tiers.indexOf(strong);
        if (groupSeatValue(s, strongSeat) > groupSeatValue(s, 1 - strongSeat)) wins++;
      }
      if (wins / drafts < 0.55) short.push(`${strong} beat ${weak} in ${((wins / drafts) * 100).toFixed(1)}%`);
    }
    assert.deepEqual(short, []);
  },
);

test("when every rival has $3, no level bids past $4, the bid that beats them all; the Rookie would have", () => {
  const LEVELS: CpuDifficulty[] = ["rookie", "pro", "starter", "all-star", "superstar", "hall-of-fame", "legend"];
  for (let k = 0; k < 20; k++) {
    const start = groupStart(`group-cap:${k}`, 4);
    const s = { ...start, seats: start.seats.map((x, i) => ({ ...x, budget: i === 0 ? 25 : 3 })) };
    for (const tier of LEVELS) {
      const a = groupBrainBid(s, 0, tier);
      assert.ok(a.passed || a.amount <= 4, `${tier}, draft ${k}: $${a.amount}`);
    }
  }
  assert.equal(mostToWinGroup(groupStart("group-cap-rich", 4), 0), 26);
});

test("against rivals who are all broke, $1 is the most a seat needs: their $0s can only tie it", () => {
  const start = groupStart("group-cap-broke", 4);
  const s = { ...start, seats: start.seats.map((x, i) => ({ ...x, budget: i === 0 ? 25 : 0 })) };
  assert.equal(mostToWinGroup(s, 0), 1);
  for (const tier of ["rookie", "legend"] as CpuDifficulty[]) {
    const a = groupBrainBid(s, 0, tier);
    assert.ok(a.passed || a.amount <= 1, `${tier}: $${a.amount}`);
  }
});

// ── Sad ─────────────────────────────────────────────────────────────

test("a broke seat bids $0 at every level, look-ahead or not", () => {
  const start = groupStart("group-broke", 4);
  const broke = { ...start, seats: start.seats.map((x, i) => (i === 2 ? { ...x, budget: 0 } : x)) };
  for (const tier of ["rookie", "superstar", "legend"] as CpuDifficulty[]) {
    assert.deepEqual(groupBrainBid(broke, 2, tier), { passed: false, amount: 0 }, tier);
  }
});

test("once the draft is over every level passes", () => {
  const { s: done } = playGroup("group-over", ["rookie", "rookie", "rookie"]);
  assert.ok(done.done);
  for (const tier of ["rookie", "superstar", "legend"] as CpuDifficulty[]) {
    assert.deepEqual(groupBrainBid(done, 0, tier), { passed: true, amount: 0 }, tier);
  }
});

// ── Invalid input ───────────────────────────────────────────────────

test("a seat with no level given bids as Starter, and the old id hard bids as All-NBA", () => {
  const s = groupStart("group-ids", 4);
  for (const seat of groupBidders(s)) {
    assert.deepEqual(groupBrainBid(s, seat), groupBrainBid(s, seat, "starter"), `seat ${seat} no level`);
    assert.deepEqual(groupBrainBid(s, seat, "hard"), groupBrainBid(s, seat, "superstar"), `seat ${seat} hard`);
  }
});

import assert from "node:assert/strict";
import { test } from "node:test";
import {
  BOARD,
  FREE_AT_HOURS,
  franchiseMoney,
  franchisePlayers,
  franchiseScore,
  lotExpired,
  lotPrice,
  monthEnd,
  planClaim,
  tierOf,
} from "@/domain/modes/franchise";

const H = 3600_000;

test("Franchise: a lot's price falls every hour and reaches $0 after seven days, whatever it opened at", () => {
  const t0 = Date.parse("2026-11-01T12:00:00Z");
  for (const start of [3, 12, 28, 40]) {
    assert.equal(lotPrice(start, t0, t0), start);
    let prev = start;
    for (let h = 1; h < FREE_AT_HOURS; h++) {
      const p = lotPrice(start, t0, t0 + h * H);
      assert.ok(p <= prev && p >= 1);
      prev = p;
    }
    assert.equal(lotPrice(start, t0, t0 + FREE_AT_HOURS * H), 0);
  }
  assert.ok(!lotExpired(t0, t0 + (FREE_AT_HOURS + 23) * H));
  assert.ok(lotExpired(t0, t0 + (FREE_AT_HOURS + 24) * H));
});

test("Franchise: money is $50, plus $10 a day after the first, plus $5 per day missed by joining late", () => {
  assert.equal(franchiseMoney(0, 1, 0), 50);
  assert.equal(franchiseMoney(0, 30, 0), 340);
  assert.equal(franchiseMoney(19, 1, 0), 145);
  assert.equal(franchiseMoney(0, 3, 30), 40);
});

test("Franchise: the board is 2 stars, 3 starters, 3 role players, 2 bench", () => {
  assert.equal(BOARD.length, 10);
  for (const tier of ["star", "starter", "role", "bench"] as const) {
    assert.ok(
      franchisePlayers().some((p) => tierOf(p.rating) === tier),
      `players exist for ${tier}`,
    );
  }
});

test("Franchise: claims add to open spots, then replace whoever the team misses least, and never make it worse", () => {
  const all = [...franchisePlayers()].sort((a, b) => b.rating - a.rating);
  const star = all[0];
  // 13 good players, one season each and none of them the star (a team holds one version of a player).
  const seen = new Set<number>([star.id]);
  const roster = all
    .slice(40)
    .filter((p) => !seen.has(p.id) && seen.add(p.id))
    .slice(0, 13);
  const plan = planClaim(roster, star)!;
  assert.ok(plan.after > plan.before);
  assert.equal(plan.roster.length, 13);
  assert.ok(plan.cut && !plan.roster.some((p) => p.id === plan.cut!.id));
  const scrub = all[all.length - 1];
  assert.equal(planClaim(roster, scrub), null, "a worse player is refused");
  assert.equal(planClaim(roster, roster[0]), null, "nobody twice");
  assert.ok(franchiseScore([star]) > franchiseScore([]));
});

test("Franchise: the month ends at midnight Eastern", () => {
  assert.equal(monthEnd("2026-11").toISOString(), "2026-12-01T05:00:00.000Z");
  assert.equal(monthEnd("2026-07").toISOString(), "2026-08-01T04:00:00.000Z");
});

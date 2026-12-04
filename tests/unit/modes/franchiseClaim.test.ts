// Claiming a Franchise lot (planClaim, src/domain/modes/franchise.ts): the
// player fills an open spot, or with 13 replaces whoever the team misses
// least; a claim that wouldn't make the team better is refused. A roster over
// 13 (which the server never stores) only ever swaps, never grows.
import assert from "node:assert/strict";
import { test } from "node:test";
import { franchisePlayers, planClaim, rosterScore } from "@/domain/modes/franchise";

/** One version per player (his best), best first: a team has one version of a player at most. */
const byRating = () => {
  const seen = new Set<number>();
  return [...franchisePlayers()]
    .sort((a, b) => b.rating - a.rating)
    .filter((p) => !seen.has(p.id) && Boolean(seen.add(p.id)));
};

test("with an open spot, a claimed player is added and nobody is cut", () => {
  const all = byRating();
  const roster = all.slice(40, 45);
  const p = all[10];

  const plan = planClaim(roster, p)!;

  assert.equal(plan.cut, null);
  assert.deepEqual(
    plan.roster.map((q) => q.id),
    [...roster, p].map((q) => q.id),
  );
  assert.ok(plan.after > plan.before);
});

test("with 13, a better player replaces whoever the team misses least, and the score goes up", () => {
  const all = byRating();
  const roster = all.slice(40, 53);
  const star = all[0];

  const plan = planClaim(roster, star)!;

  assert.equal(plan.roster.length, 13);
  assert.ok(plan.cut && !plan.roster.some((p) => p.id === plan.cut!.id));
  assert.ok(plan.roster.some((p) => p.id === star.id));
  assert.equal(plan.before, rosterScore(roster));
  assert.equal(plan.after, rosterScore(plan.roster));
  assert.ok(plan.after > plan.before);
  // No other cut does better.
  for (let i = 0; i < roster.length; i++) {
    const alt = [...roster.slice(0, i), star, ...roster.slice(i + 1)];
    assert.ok(rosterScore(alt) <= plan.after);
  }
});

test("with 13, a player who wouldn't make the team better is refused", () => {
  const all = byRating();
  const roster = all.slice(40, 53);

  assert.equal(planClaim(roster, all[all.length - 1]), null);
});

test("a player already on the roster can't be claimed again", () => {
  const roster = byRating().slice(40, 45);

  assert.equal(planClaim(roster, roster[0]), null);
});

test("with an open spot, a player exactly as good as a minimum-contract filler is refused (no better is not better)", () => {
  const roster = byRating().slice(40, 45);
  // A copy of the filler: rated 65, plays every position, no team or country.
  const same = {
    ...roster[0],
    id: 999_002,
    name: "Journeyman",
    positions: ["PG", "SG", "SF", "PF", "C"],
    teams: [],
    country: undefined,
    rating: 65,
  };

  assert.equal(planClaim(roster, same), null);
});

test("with an open spot, a player worse than a minimum-contract filler is refused", () => {
  const roster = byRating().slice(40, 45);
  // No teams or country, so he brings no chemistry: only his rating counts.
  const scrub = { ...roster[0], id: 999_001, name: "Scrub", teams: [], country: undefined, rating: 40 };

  assert.equal(planClaim(roster, scrub), null);
});

// ── Invalid input: a roster over 13 (the server never stores one) ─────────────

test("with 14 already, a better player is swapped in for someone: the roster never grows past what it had", () => {
  const all = byRating();
  const roster = all.slice(40, 54);
  const star = all[0];

  const plan = planClaim(roster, star)!;

  assert.equal(plan.roster.length, 14);
  assert.ok(plan.cut && !plan.roster.some((p) => p.id === plan.cut!.id));
  assert.ok(plan.roster.some((p) => p.id === star.id));
});

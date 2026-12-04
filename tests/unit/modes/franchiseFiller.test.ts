// What an empty Franchise spot plays as (fillerRating, and rosterScore /
// planClaim with a month; src/domain/modes/franchise.ts): a 65 through
// December 2026, a 60 from January 2027, so a cheap bench signing is worth
// more from then on. A full roster scores the same either way.
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  FILLER_LOWER_FROM,
  FILLER_RATING,
  FILLER_RATING_LOWER,
  fillerRating,
  franchisePlayers,
  planClaim,
  rosterScore,
} from "@/domain/modes/franchise";

const all = [...franchisePlayers()].sort((a, b) => b.rating - a.rating);
const five = all.filter((p, i, list) => list.findIndex((q) => q.id === p.id) === i).slice(0, 5);
const benchGuy = all.find((p) => p.rating === 75 && !five.some((q) => q.id === p.id))!;

// ── Happy ────────────────────────────────────────────────────────────

test("December 2026 plays open spots as 65s; January 2027 on as 60s", () => {
  assert.equal(fillerRating("2026-12"), FILLER_RATING);
  assert.equal(fillerRating(FILLER_LOWER_FROM), FILLER_RATING_LOWER);
  assert.equal(fillerRating("2027-06"), FILLER_RATING_LOWER);
  assert.ok(FILLER_RATING_LOWER < FILLER_RATING);
});

test("from January, open spots cost more, and a bench signing is worth more", () => {
  assert.ok(rosterScore(five, "2027-01") < rosterScore(five, "2026-12"));
  const gain = (month: string) => {
    const plan = planClaim(five, benchGuy, month)!;
    return plan.after - plan.before;
  };
  assert.ok(gain("2027-01") > gain("2026-12"), `${gain("2027-01")} vs ${gain("2026-12")}`);
});

// ── Sad ──────────────────────────────────────────────────────────────

test("a full 13 scores the same in either month (no open spots)", () => {
  const thirteen = all.filter((p, i, list) => list.findIndex((q) => q.id === p.id) === i).slice(0, 13);
  assert.equal(rosterScore(thirteen, "2027-01"), rosterScore(thirteen, "2026-12"));
});

// ── Invalid ──────────────────────────────────────────────────────────

test("no month given plays the original 65", () => {
  assert.equal(fillerRating(), FILLER_RATING);
  assert.equal(rosterScore(five), rosterScore(five, "2026-12"));
});

// A Franchise team's score (franchiseScore, src/domain/modes/franchise.ts):
// its Full GM roster score, empty spots played by fillers, plus the
// facilities its unspent money builds.
import assert from "node:assert/strict";
import { test } from "node:test";
import { franchisePlayers, franchiseScore, rosterScore } from "@/domain/modes/franchise";

const best = () => [...franchisePlayers()].sort((a, b) => b.rating - a.rating);

test("a real player scores better than the minimum-contract filler in his spot", () => {
  assert.ok(franchiseScore([best()[0]]) > franchiseScore([]));
});

test("unspent money adds its facility bonus: $5 a Practice Gym (+1), $40 an Elite Campus (+5)", () => {
  const roster = best().slice(20, 30);
  const base = franchiseScore(roster, 0);

  assert.equal(franchiseScore(roster, 4), base);
  assert.equal(Number((franchiseScore(roster, 5) - base).toFixed(1)), 1);
  assert.equal(Number((franchiseScore(roster, 40) - base).toFixed(1)), 5);
  assert.equal(Number((franchiseScore(roster, 500) - base).toFixed(1)), 5);
});

test("with no money left the score is the roster score, rounded to a tenth", () => {
  const roster = best().slice(5, 18);

  const score = franchiseScore(roster);

  assert.equal(score, rosterScore(roster));
  assert.equal(score, Math.round(score * 10) / 10);
});

test("negative money left builds no facilities: the score is the roster score", () => {
  const roster = best().slice(20, 30);
  assert.equal(franchiseScore(roster, -10), franchiseScore(roster, 0));
});

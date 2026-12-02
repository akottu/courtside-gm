// A player's rating in a slot: effectiveRating (src/domain/draft/positionPenalty.ts),
// his rating less the slot's position penalty (penaltyForSlot), never below 0.
// Saved games (gameRecord), team strength, recaps and the roster screen show it.
import assert from "node:assert/strict";
import { test } from "node:test";
import { effectiveRating } from "@/domain/draft/positionPenalty";

// ── Happy ───────────────────────────────────────────────────────────

test("in his own position a player plays at his rating", () => {
  assert.equal(effectiveRating(91, ["SF", "PF"], 3), 91);
});

test("out of position he loses the slot's penalty: a 90 center at point guard plays as a 78", () => {
  assert.equal(effectiveRating(90, ["C"], 0), 78);
  assert.equal(effectiveRating(84, ["PG"], 1), 82);
});

// ── Sad ─────────────────────────────────────────────────────────────

test("the rating never goes below 0: a 5-rated center at point guard plays as 0", () => {
  assert.equal(effectiveRating(5, ["C"], 0), 0);
  assert.equal(effectiveRating(12, ["C"], 0), 0);
});

// ── Invalid input ───────────────────────────────────────────────────

test("a negative rating comes out as 0, and a slot outside the five takes nothing off", () => {
  assert.equal(effectiveRating(-10, ["PG"], 0), 0);
  assert.equal(effectiveRating(80, ["C"], 7), 80);
});

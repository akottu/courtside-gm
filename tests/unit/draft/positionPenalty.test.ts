// The rating points a distance from position costs: positionPenalty
// (src/domain/draft/positionPenalty.ts). Only penaltyForSlot uses it.
import assert from "node:assert/strict";
import { test } from "node:test";
import { positionPenalty } from "@/domain/draft/positionPenalty";

// ── Happy ───────────────────────────────────────────────────────────

test("0 to 4 positions away cost 0, 2, 5, 8 and 12 points", () => {
  assert.deepEqual([0, 1, 2, 3, 4].map(positionPenalty), [0, 2, 5, 8, 12]);
});

// ── Sad ─────────────────────────────────────────────────────────────

test("farther than 4 costs no more than 4 does", () => {
  assert.equal(positionPenalty(7), 12);
});

// ── Invalid input ───────────────────────────────────────────────────

test("a negative or fractional distance costs the most there is, never nothing", () => {
  assert.equal(positionPenalty(-1), 12);
  assert.equal(positionPenalty(1.5), 12);
});

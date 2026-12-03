/**
 * gmImpact (src/domain/modes/fullGm.ts): a Full GM slot's total impact
 * multiplier, its slot weight times 2 for the Star or 1.5 for a Co-Star,
 * shown in the results and used for box-score minutes.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { gmImpact } from "@/domain/modes/fullGm";

const stars = { starIndex: 0, coStarIndices: [1, 5] };

// ── Happy ────────────────────────────────────────────────────────────

test("the Star's slot counts double", () => {
  assert.deepEqual(gmImpact(0, stars), { multiplier: 2, role: "star" });
});

test("a Co-Star's slot counts one and a half times: a starter 1.5, the sixth man 1.2", () => {
  assert.deepEqual(gmImpact(1, stars), { multiplier: 1.5, role: "costar" });
  assert.equal(gmImpact(5, stars).role, "costar");
  assert.ok(Math.abs(gmImpact(5, stars).multiplier - 1.2) < 1e-9);
});

// ── Sad ──────────────────────────────────────────────────────────────

test("everyone else counts their slot weight: starter 1, seventh man 0.6, end of bench 0.1", () => {
  assert.deepEqual(gmImpact(2, stars), { multiplier: 1, role: null });
  assert.deepEqual(gmImpact(6, stars), { multiplier: 0.6, role: null });
  assert.deepEqual(gmImpact(12, stars), { multiplier: 0.1, role: null });
});

// ── Invalid input ────────────────────────────────────────────────────

test("a slot past the thirteenth counts as end of bench", () => {
  assert.deepEqual(gmImpact(20, stars), { multiplier: 0.1, role: null });
});

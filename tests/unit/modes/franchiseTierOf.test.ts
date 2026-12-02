/**
 * tierOf (src/domain/modes/franchise.ts): the Franchise board tier a rating
 * belongs to: Star 91+, Starter 86-90, Role 80-85, Bench below 80.
 *
 * No sad path: every rating maps to a tier.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { tierOf } from "@/domain/modes/franchise";

// ── Happy ────────────────────────────────────────────────────────────

test("each tier starts at its cut-off: 91 Star, 86 Starter, 80 Role", () => {
  assert.equal(tierOf(91), "star");
  assert.equal(tierOf(99), "star");
  assert.equal(tierOf(86), "starter");
  assert.equal(tierOf(80), "role");
  assert.equal(tierOf(79), "bench");
});

test("one point under a cut-off is the tier below", () => {
  assert.equal(tierOf(90), "starter");
  assert.equal(tierOf(85), "role");
  assert.equal(tierOf(79.9), "bench");
});

// ── Invalid input ────────────────────────────────────────────────────

test("a rating of 0 or below is Bench", () => {
  assert.equal(tierOf(0), "bench");
  assert.equal(tierOf(-5), "bench");
});

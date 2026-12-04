// Steal's state at the start of a draft (freshSteals; src/domain/modes/steal.ts):
// each side has STEAL_COUNT steals, nothing on offer and no steal made yet.
import assert from "node:assert/strict";
import { test } from "node:test";
import { freshSteals, STEAL_COUNT } from "@/domain/modes/steal";

// ── Happy ────────────────────────────────────────────────────────────

test("a draft starts with two steals a side, none on offer, none made", () => {
  assert.equal(STEAL_COUNT, 2);
  assert.deepEqual(freshSteals(), { left: { user: 2, cpu: 2 }, offer: null, last: null });
});

// ── Sad ──────────────────────────────────────────────────────────────

test("each draft gets its own counts: using a steal in one doesn't touch another", () => {
  const a = freshSteals();
  const b = freshSteals();
  a.left.user -= 1;
  assert.equal(b.left.user, STEAL_COUNT);
});

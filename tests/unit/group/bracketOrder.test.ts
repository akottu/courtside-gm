/**
 * Action: the standard bracket order (bracketOrder, src/domain/pvp/groupDraft):
 * where each seed goes in a bracket of 4, 8 or 16, so #1 and #2 meet only in
 * the final and every first-round pairing adds up to size + 1.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { bracketOrder } from "@/domain/pvp/groupDraft";

// ── Happy ────────────────────────────────────────────────────────────

test("4 and 8 teams keep their usual order", () => {
  assert.deepEqual(bracketOrder(4), [1, 4, 2, 3]);
  assert.deepEqual(bracketOrder(8), [1, 8, 4, 5, 2, 7, 3, 6]);
});

test("16 teams: every seed once, pairs add to 17, #1 and #2 in opposite halves", () => {
  const o = bracketOrder(16);
  assert.deepEqual(
    [...o].sort((a, b) => a - b),
    Array.from({ length: 16 }, (_, i) => i + 1),
  );
  for (let i = 0; i < 16; i += 2) assert.equal(o[i] + o[i + 1], 17);
  assert.ok(o.indexOf(1) < 8 && o.indexOf(2) >= 8);
});

// ── Sad ──────────────────────────────────────────────────────────────

test("a bracket of two is just the final", () => {
  assert.deepEqual(bracketOrder(2), [1, 2]);
});

// ── Invalid ──────────────────────────────────────────────────────────

test("a size of 1 or less gives the smallest bracket, never an empty one", () => {
  assert.deepEqual(bracketOrder(1), [1, 2]);
  assert.deepEqual(bracketOrder(0), [1, 2]);
});

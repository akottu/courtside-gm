// What a steal costs (stealPrice; src/domain/modes/steal.ts): what the winner
// paid plus half again, rounded up, and never less than $1.
import assert from "node:assert/strict";
import { test } from "node:test";
import { stealPrice } from "@/domain/modes/steal";

// ── Happy ────────────────────────────────────────────────────────────

test("a steal costs the price paid plus half again", () => {
  assert.deepEqual([2, 4, 10, 20].map(stealPrice), [3, 6, 15, 30]);
});

// ── Sad ──────────────────────────────────────────────────────────────

test("an odd price rounds the steal up", () => {
  assert.deepEqual([1, 3, 7].map(stealPrice), [2, 5, 11]);
});

// ── Invalid ──────────────────────────────────────────────────────────

test("a player won for $0 (or less) still costs $1 to steal", () => {
  assert.deepEqual([0, -4].map(stealPrice), [1, 1]);
});

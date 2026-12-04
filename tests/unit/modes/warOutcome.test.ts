// How a Bidding War auction ends between two limits (warOutcome;
// src/domain/modes/biddingWar.ts): the sides raise $1 in turns from the opener
// until one would go past its limit; the other has him at the last price.
import assert from "node:assert/strict";
import { test } from "node:test";
import { warOutcome } from "@/domain/modes/biddingWar";

// ── Happy ────────────────────────────────────────────────────────────

test("the higher limit wins, one dollar past the other's limit", () => {
  assert.deepEqual(warOutcome({ user: 9, cpu: 4 }, "user"), { winner: "user", price: 5 });
  assert.deepEqual(warOutcome({ user: 3, cpu: 12 }, "user"), { winner: "cpu", price: 4 });
});

test("equal limits: whoever reaches the limit on their turn first keeps him", () => {
  // The opener bids the odd prices, so an odd limit is the opener's.
  assert.deepEqual(warOutcome({ user: 5, cpu: 5 }, "user"), { winner: "user", price: 5 });
  assert.deepEqual(warOutcome({ user: 6, cpu: 6 }, "user"), { winner: "cpu", price: 6 });
});

// ── Sad ──────────────────────────────────────────────────────────────

test("a side that won't bid at all lets the other have him for $1", () => {
  assert.deepEqual(warOutcome({ user: 0, cpu: 10 }, "user"), { winner: "cpu", price: 1 });
  assert.deepEqual(warOutcome({ user: 8, cpu: 0 }, "user"), { winner: "user", price: 1 });
});

test("neither will bid: nobody gets him", () => {
  assert.deepEqual(warOutcome({ user: 0, cpu: 0 }, "cpu"), { winner: null, price: 0 });
});

// ── Invalid ──────────────────────────────────────────────────────────

test("a negative limit is the same as not bidding", () => {
  assert.deepEqual(warOutcome({ user: -3, cpu: 2 }, "user"), { winner: "cpu", price: 1 });
});

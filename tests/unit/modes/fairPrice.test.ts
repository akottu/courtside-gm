/**
 * fairPrice: what a Franchise player of this rating is worth, $3 at 76,
 * doubling about every 5 points ($42 at 95), never under $1.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { fairPrice } from "@/domain/modes/franchise";

// ── Happy ────────────────────────────────────────────────────────────

test("a 76 is worth $3 and a 95 is worth $42", () => {
  assert.equal(fairPrice(76), 3);
  assert.equal(fairPrice(95), 42);
});

test("the price about doubles every 5 points", () => {
  assert.equal(fairPrice(81), 6);
  assert.equal(fairPrice(86), 12);
  assert.equal(fairPrice(91), 24);
});

test("a better player is never cheaper", () => {
  for (let r = 40; r < 100; r++) assert.ok(fairPrice(r + 1) >= fairPrice(r), `${r} -> ${r + 1}`);
});

// ── Sad ──────────────────────────────────────────────────────────────

test("a low-rated player still costs $1, never $0", () => {
  assert.equal(fairPrice(60), 1);
  assert.equal(fairPrice(40), 1);
});

// ── Invalid input ────────────────────────────────────────────────────

test("a rating of 0 or below costs $1", () => {
  assert.equal(fairPrice(0), 1);
  assert.equal(fairPrice(-20), 1);
});

/**
 * botLotScore (src/domain/modes/franchiseBotSpend.ts): how a Franchise of the
 * Month bot ranks the lots it could claim, by the power each adds and its price.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { botLotScore } from "@/domain/modes/franchiseBotSpend";

// A $8 player adding 4 power against a $2 one adding 2.
const big = { gain: 4, price: 8 };
const cheap = { gain: 2, price: 2 };
const score = (lot: { gain: number; price: number }, flush: number) => botLotScore(lot.gain, lot.price, flush);

// ── Happy ────────────────────────────────────────────────────────────

test("a flush bot ranks by the power added: the bigger upgrade wins", () => {
  assert.equal(score(big, 1), 4);
  assert.ok(score(big, 1) > score(cheap, 1));
});

// ── Sad ──────────────────────────────────────────────────────────────

test("a bot with no spare money ranks by power per dollar: the bargain wins", () => {
  assert.equal(score(big, 0), 0.5);
  assert.equal(score(cheap, 0), 1);
});

// ── Invalid input ────────────────────────────────────────────────────

test("flush outside 0–1 counts as its nearest end, and a price under $1 as $1", () => {
  assert.equal(score(big, 3), score(big, 1));
  assert.equal(score(big, -1), score(big, 0));
  assert.equal(botLotScore(3, 0, 0), 3);
});

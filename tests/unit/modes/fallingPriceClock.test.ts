// Falling Price's clock (fallingOpenPrice, fallingPriceAt, fallingCountAt,
// fallingRoundMs; src/domain/modes/fallingPrice.ts): the price a player opens
// at, the lead-in and 3-2-1 countdown at that price, then a dollar a tick to $0.
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  FALLING_COUNT_MS,
  FALLING_LEAD_IN_MS,
  FALLING_MAX_START,
  FALLING_TICK_MS,
  fallingCountAt,
  fallingOpenPrice,
  fallingPriceAt,
  fallingRoundMs,
} from "@/domain/modes/fallingPrice";

const falling = FALLING_LEAD_IN_MS + 3 * FALLING_COUNT_MS;

// ── Happy ────────────────────────────────────────────────────────────

test("a player opens at the richer side's money, up to the cap", () => {
  assert.equal(fallingOpenPrice(25, 9), FALLING_MAX_START);
  assert.equal(fallingOpenPrice(4, 9), 9);
});

test("the price holds through the lead-in and countdown, then drops a dollar a tick", () => {
  assert.deepEqual(
    [0, falling - 1, falling, falling + FALLING_TICK_MS, falling + 3 * FALLING_TICK_MS].map((t) =>
      fallingPriceAt(t, 9),
    ),
    [9, 9, 9, 8, 6],
  );
});

test("the countdown: none in the lead-in, then 3, 2, 1, then 0 once it's falling", () => {
  assert.deepEqual(
    [
      0,
      FALLING_LEAD_IN_MS,
      FALLING_LEAD_IN_MS + FALLING_COUNT_MS,
      FALLING_LEAD_IN_MS + 2 * FALLING_COUNT_MS,
      falling,
    ].map(fallingCountAt),
    [null, 3, 2, 1, 0],
  );
});

test("a round lasts until a tick after the price reaches $0", () => {
  assert.equal(fallingPriceAt(fallingRoundMs(5) - 1, 5), 0);
  assert.equal(fallingRoundMs(5) - falling, 6 * FALLING_TICK_MS);
});

// ── Sad ──────────────────────────────────────────────────────────────

test("the price never goes below $0, and a broke table opens at $0", () => {
  assert.equal(fallingPriceAt(10 * 60_000, 15), 0);
  assert.equal(fallingOpenPrice(0, 0), 0);
});

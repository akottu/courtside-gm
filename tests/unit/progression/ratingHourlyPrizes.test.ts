/**
 * Action: the hourly prizes a mode's rating board shows, 1st to 5th
 * (hourlyPrizes: RatingLeaderboard and AlternativeModes, and what hourlyCoins
 * pays). Standard pays the most; every other mode pays the same smaller prizes.
 *
 * Sad path: none, a lookup with no refusal.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { hourlyCoins, hourlyPrizes, RATING_PAY_PLACES } from "@/domain/progression/ratingPay";

// ── Happy path ────────────────────────────────────────────────────────────────

test("each board shows one prize per paid place, biggest first", () => {
  for (const mode of ["standard", "blacktop"]) {
    const p = hourlyPrizes(mode);
    assert.equal(p.length, RATING_PAY_PLACES, mode);
    assert.deepEqual(
      [...p].sort((a, b) => b - a),
      [...p],
      mode,
    );
  }
});

test("Standard's prizes are bigger, place for place, than another mode's", () => {
  const s = hourlyPrizes("standard");
  const o = hourlyPrizes("blacktop");
  s.forEach((coins, i) => assert.ok(coins > o[i], `place ${i + 1}`));
});

test("every mode other than Standard shows the same prizes", () => {
  assert.deepEqual(hourlyPrizes("playoff-run"), hourlyPrizes("blacktop"));
});

test("the prizes shown are what each place is paid", () => {
  for (const mode of ["standard", "gauntlet"]) {
    hourlyPrizes(mode).forEach((coins, i) => assert.equal(hourlyCoins(mode, i + 1), coins, `${mode} ${i + 1}`));
  }
});

// ── Invalid input ─────────────────────────────────────────────────────────────

test("an unknown or wrong-case mode shows the smaller prizes, never Standard's", () => {
  for (const mode of ["no-such-mode", "", "Standard"])
    assert.deepEqual(hourlyPrizes(mode), hourlyPrizes("blacktop"), mode);
});

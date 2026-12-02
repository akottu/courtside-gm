// Coins an hour for a place on a mode's rating board (hourlyCoins), as the ratings page shows the prizes.
import { test } from "node:test";
import assert from "node:assert/strict";
import { RATING_HOURLY, hourlyCoins } from "@/domain/progression/ratingPay";

test("places 1 to 5 on the Standard board pay the Standard prizes, in order", () => {
  assert.deepEqual(
    [1, 2, 3, 4, 5].map((p) => hourlyCoins("standard", p)),
    [...RATING_HOURLY.standard],
  );
});

test("places 1 to 5 on any other mode's board pay the other-mode prizes, in order", () => {
  for (const mode of ["blacktop", "playoff-run"]) {
    assert.deepEqual(
      [1, 2, 3, 4, 5].map((p) => hourlyCoins(mode, p)),
      [...RATING_HOURLY.other],
      mode,
    );
  }
});

test("6th place and below pay nothing", () => {
  assert.equal(hourlyCoins("standard", 6), 0);
  assert.equal(hourlyCoins("blacktop", 100), 0);
});

test("a place that isn't a whole number from 1 (0, negative, fractional, NaN) pays nothing", () => {
  for (const place of [0, -1, 1.5, Number.NaN]) assert.equal(hourlyCoins("standard", place), 0, String(place));
});

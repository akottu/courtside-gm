// Coins an hour for a place on a mode's board (hourlyCoins), as the ratings page shows the prizes.
import { test } from "node:test";
import assert from "node:assert/strict";
import { RATING_HOURLY, hourlyCoins } from "@/domain/progression/ratingPay";

test("places 1 to 5 on the Standard board pay the Standard prizes, in order", () => {
  assert.deepEqual(
    [1, 2, 3, 4, 5].map((p) => hourlyCoins("standard", p)),
    [...RATING_HOURLY.standard],
  );
});

test("places 1 to 5 on any other paid board pay the other-mode prizes, in order", () => {
  for (const board of ["blacktop", "gauntlet-streak", "playoff-runs"]) {
    assert.deepEqual(
      [1, 2, 3, 4, 5].map((p) => hourlyCoins(board, p)),
      [...RATING_HOURLY.other],
      board,
    );
  }
});

test("no place on a rating that isn't paid (Playoff Run's rating, ranked by titles instead) pays anything", () => {
  assert.deepEqual(
    [1, 2, 3, 4, 5].map((p) => hourlyCoins("playoff-run", p)),
    [0, 0, 0, 0, 0],
  );
});

test("6th place and below pay nothing", () => {
  assert.equal(hourlyCoins("standard", 6), 0);
  assert.equal(hourlyCoins("blacktop", 100), 0);
});

test("a place that isn't a whole number from 1 (0, negative, fractional, NaN) pays nothing", () => {
  for (const place of [0, -1, 1.5, Number.NaN]) assert.equal(hourlyCoins("standard", place), 0, String(place));
});

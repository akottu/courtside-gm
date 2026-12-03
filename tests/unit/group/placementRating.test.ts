// Group rating changes for Playoff Runs and the Gauntlet (placementRatingChanges
// and isRatedId, src/domain/pvp/groupRatings.ts): every pair of humans is a
// small Elo game decided by who finished higher.
import assert from "node:assert/strict";
import { test } from "node:test";
import { isRatedId, placementRatingChanges } from "@/domain/pvp/groupRatings";

test("two equal humans play like a normal 1v1 game: +32 and -32", () => {
  assert.deepEqual(
    placementRatingChanges([
      { rating: 1000, place: 1 },
      { rating: 1000, place: 2 },
    ]),
    [32, -32],
  );
});

test("a bigger group swings more: three equal humans move +45, 0 and -45 (K 64 over the square root of 2)", () => {
  assert.deepEqual(
    placementRatingChanges([
      { rating: 1000, place: 1 },
      { rating: 1000, place: 2 },
      { rating: 1000, place: 3 },
    ]),
    [45, 0, -45],
  );
});

test("a shared place is a draw, which moves the lower-rated GM up and the higher one down", () => {
  const [lo, hi] = placementRatingChanges([
    { rating: 900, place: 2 },
    { rating: 1100, place: 2 },
  ]);

  assert.ok(lo > 0 && hi < 0, `${lo}, ${hi}`);
});

test("eight humans of different ratings: changes roughly balance, first gains, last loses, no two move the same", () => {
  const field = [1180, 1000, 1240, 960, 1010, 1090, 900, 1050].map((rating, i) => ({ rating, place: i + 1 }));

  const changes = placementRatingChanges(field);

  assert.ok(Math.abs(changes.reduce((t, c) => t + c, 0)) <= field.length, "rounding only");
  assert.ok(changes[0] > 0 && changes[7] < 0);
  assert.equal(new Set(changes).size, changes.length);
});

test("winning against a stronger field pays more than winning against a weaker one", () => {
  const vsStrong = placementRatingChanges([
    { rating: 1000, place: 1 },
    { rating: 1200, place: 2 },
    { rating: 1200, place: 3 },
  ])[0];
  const vsWeak = placementRatingChanges([
    { rating: 1000, place: 1 },
    { rating: 800, place: 2 },
    { rating: 800, place: 3 },
  ])[0];

  assert.ok(vsStrong > vsWeak, `${vsStrong} vs ${vsWeak}`);
});

test("a human alone with CPUs, or nobody at all, moves no rating", () => {
  assert.deepEqual(placementRatingChanges([{ rating: 1000, place: 3 }]), [0]);
  assert.deepEqual(placementRatingChanges([]), []);
});

test("only real accounts (uuids) are rated: not CPU seats, guests or junk ids", () => {
  assert.ok(isRatedId("2f1c6a1e-8d1b-4c39-9a51-3c1f0e2b7d44"));
  for (const id of [
    "cpu-hard-2f1c6a1e-8d1b-4c39-9a51-3c1f0e2b7d44",
    "guest-abc",
    "",
    "2f1c6a1e",
    "2f1c6a1e-8d1b-4c39-9a51-3c1f0e2b7d44-extra",
  ])
    assert.ok(!isRatedId(id), id);
});

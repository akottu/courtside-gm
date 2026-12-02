// The named tier shown next to a mode rating (ratingTier): Bronze to Diamond, each 300 points.
import { test } from "node:test";
import assert from "node:assert/strict";
import { ratingTier } from "@/domain/players/ratingTiers";

test("the starting rating, 1000, is Silver", () => {
  assert.equal(ratingTier(1000).name, "Silver");
});

test("a tier starts exactly at its minimum, and one point below is the next tier down", () => {
  assert.deepEqual(
    [1750, 1749, 1450, 1449, 1150, 1149, 850, 849].map((r) => ratingTier(r).name),
    ["Diamond", "Platinum", "Platinum", "Gold", "Gold", "Silver", "Silver", "Bronze"],
  );
});

test("the top tier has no ceiling and the bottom tier has no floor", () => {
  assert.equal(ratingTier(1_000_000).name, "Diamond");
  assert.equal(ratingTier(0).name, "Bronze");
  assert.equal(ratingTier(-1_000_000).name, "Bronze");
});

test("a rating that isn't a number is Bronze", () => {
  assert.equal(ratingTier(Number.NaN).name, "Bronze");
});

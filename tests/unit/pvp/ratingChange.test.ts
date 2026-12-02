/** ratingChange: how many rating points a player gains or loses for one rated game. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { CPU_K, PROVISIONAL_GAMES, kFor, ratingChange } from "@/domain/pvp/rating";

test("beating an equal opponent gains half of K: 32 at the regular K", () => {
  assert.equal(ratingChange(1000, 1000, true), 32);
});

test("losing to an equal opponent costs the same 32", () => {
  assert.equal(ratingChange(1000, 1000, false), -32);
});

test("a new player's games count double until they've played their provisional games", () => {
  assert.equal(kFor(0), 128);
  assert.equal(kFor(PROVISIONAL_GAMES - 1), 128);
  assert.equal(kFor(PROVISIONAL_GAMES), 64);
  assert.equal(ratingChange(1000, 1000, true, kFor(0)), 64);
});

test("a Legend CPU at 2100 loses a lot to a 1000 player and gains little beating one", () => {
  assert.ok(ratingChange(2100, 1000, false, CPU_K) <= -13);
  assert.ok(ratingChange(2100, 1000, true, CPU_K) <= 2);
});

test("Deficit's handicap: a short side counted 200 points weaker gains more for a win than without it", () => {
  assert.ok(ratingChange(1000, 1000, true, 64, -200) > ratingChange(1000, 1000, true));
  assert.ok(ratingChange(1000, 1000, false, 64, -200) > ratingChange(1000, 1000, false), "and loses less");
});

// ── Invalid input (out-of-range numbers) ────────────────────────────
// NaN can't reach these: every caller reads integers from the database and
// falls back to RATING_START / 0 games (src/server/matchServer.ts ratingsOf, cpuRating.ts).

test("a negative game count counts as a new player (provisional K), a fractional one below 20 too", () => {
  assert.equal(kFor(-1), 128);
  assert.equal(kFor(19.5), 128);
});

test("ratings below zero work like any others: only the gap between them counts", () => {
  assert.equal(ratingChange(-500, -500, true), 32);
  assert.equal(ratingChange(-300, 0, false), ratingChange(700, 1000, false));
});

test("an impossible 100,000-point gap never moves a rating by more than K, or the wrong way", () => {
  // === (not assert.equal): Math.round gives -0 for a tiny negative change, which is no change.
  assert.ok(ratingChange(100_000, 0, true) === 0);
  assert.equal(ratingChange(100_000, 0, false), -64);
  assert.equal(ratingChange(0, 100_000, true), 64);
  assert.ok(ratingChange(0, 100_000, false) === 0);
});

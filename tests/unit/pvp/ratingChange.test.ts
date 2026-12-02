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

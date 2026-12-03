// A head-to-head rating change (eloChange, src/domain/pvp/pvp.ts; the match
// server uses it for forfeits and resignations): ratingChange with the result
// as 1 (won) or 0 (lost) and Deficit's handicap.
import assert from "node:assert/strict";
import { test } from "node:test";
import { eloChange } from "@/domain/pvp/pvp";

test("between equals the winner gains 32 at the regular K, 64 at a new player's K", () => {
  assert.equal(eloChange(1000, 1000, 1), 32);
  assert.equal(eloChange(1000, 1000, 1, 128), 64);
});

test("the loser drops the same 32; a short Deficit side (-100 handicap) drops only 29", () => {
  assert.equal(eloChange(1000, 1000, 0), -32);
  assert.equal(eloChange(1000, 1000, 0, 64, -100), -29);
});

test("an impossible 100,000-point favourite who loses drops the whole K and no more", () => {
  assert.equal(eloChange(100_000, 0, 0), -64);
});

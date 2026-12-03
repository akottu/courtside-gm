// The next puzzle served to a player (nearestPuzzle,
// src/domain/modes/perfectPuzzles.ts): the candidate rated nearest them, the
// first on a tie.
import assert from "node:assert/strict";
import { test } from "node:test";
import { nearestPuzzle } from "@/domain/modes/perfectPuzzles";

const C = [
  { id: "a", rating: 400 },
  { id: "b", rating: 1100 },
  { id: "c", rating: 1600 },
];

// ── Happy ────────────────────────────────────────────────────────────

test("the puzzle rated nearest the player comes next", () => {
  assert.equal(nearestPuzzle(C, 1000)?.id, "b");
  assert.equal(nearestPuzzle(C, 2000)?.id, "c");
  assert.equal(nearestPuzzle(C, 0)?.id, "a");
});

test("two equally near: the first listed comes next", () => {
  assert.equal(nearestPuzzle(C, 750)?.id, "a");
});

// ── Sad ──────────────────────────────────────────────────────────────

test("with no candidates there's no next puzzle", () => {
  assert.equal(nearestPuzzle([], 1000), null);
});

// How far a puzzle result moves the solver's rating (puzzleRatingChange,
// src/domain/modes/perfectPuzzles.ts): Elo against the puzzle's rating.
// Invalid input: n/a, ratings come from the database and the result from puzzleResult.
import assert from "node:assert/strict";
import { test } from "node:test";
import { puzzleRatingChange } from "@/domain/modes/perfectPuzzles";

// ── Happy ────────────────────────────────────────────────────────────

test("solving a puzzle rated the same gains half of K", () => {
  assert.equal(puzzleRatingChange(1000, 1000, 1, 32), 16);
});

test("solving a harder puzzle gains more than solving an easier one", () => {
  assert.ok(puzzleRatingChange(1000, 1400, 1, 32) > puzzleRatingChange(1000, 600, 1, 32));
});

test("K scales the change", () => {
  assert.equal(puzzleRatingChange(1000, 1000, 1, 16), 8);
});

// ── Sad ──────────────────────────────────────────────────────────────

test("missing an easier puzzle costs more than missing a harder one", () => {
  const easy = puzzleRatingChange(1000, 600, 0, 32);
  const hard = puzzleRatingChange(1000, 1400, 0, 32);
  assert.ok(easy < hard && hard < 0, `${easy} < ${hard} < 0`);
});

test("a draw between equals moves nothing", () => {
  assert.equal(puzzleRatingChange(1000, 1000, 0.5, 32), 0);
});

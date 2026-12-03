// Win, draw or loss on a puzzle (puzzleResult, src/domain/modes/perfectPuzzles.ts):
// the top score (any team that ties it) wins, within PUZZLE_DRAW_MARGIN of it
// draws, further off loses.
// Invalid input: n/a, both scores come from perfectScore on the server.
import assert from "node:assert/strict";
import { test } from "node:test";
import { PUZZLE_DRAW_MARGIN, puzzleResult } from "@/domain/modes/perfectPuzzles";

const BEST = 90.8;

// ── Happy ────────────────────────────────────────────────────────────

test("hitting the top score wins, even off by floating-point dust", () => {
  assert.equal(puzzleResult(BEST, BEST), 1);
  assert.equal(puzzleResult(BEST - 1e-12, BEST), 1);
});

test("just under the top score is a draw, and so is exactly the margin under", () => {
  assert.equal(puzzleResult(BEST - 0.1, BEST), 0.5);
  assert.equal(puzzleResult(BEST - PUZZLE_DRAW_MARGIN, BEST), 0.5);
});

// ── Sad ──────────────────────────────────────────────────────────────

test("further off than the margin loses", () => {
  assert.equal(puzzleResult(BEST - PUZZLE_DRAW_MARGIN - 0.1, BEST), 0);
});

// What counts as a win, a draw or a loss against a day's puzzle (beatResult,
// higherLowerResult, rescueResult, dailyRatedId,
// resultWord;
// src/domain/modes/dailyRatings.ts).
import assert from "node:assert/strict";
import { test } from "node:test";
import { beatResult, dailyRatedId, higherLowerResult, rescueResult, resultWord } from "@/domain/modes/dailyRatings";

// ── Happy ────────────────────────────────────────────────────────────

test("Beat the Number: at or under par wins, 1 to 3 over draws, 4 over loses", () => {
  assert.deepEqual(
    [-2, 0, 1, 3, 4].map((toPar) => beatResult(true, toPar)),
    [1, 1, 0.5, 0.5, 0],
  );
});

test("Higher or Lower: 10 in a row wins, 5 to 9 draws, under 5 loses", () => {
  assert.deepEqual([25, 10, 9, 5, 4, 0].map(higherLowerResult), [1, 1, 0.5, 0.5, 0, 0]);
});

test("Rescue Job: winning the series wins, losing it loses (no draws)", () => {
  assert.deepEqual([rescueResult(true), rescueResult(false)], [1, 0]);
});

test("a day's puzzle id and the result words", () => {
  assert.equal(dailyRatedId("higher-lower", "2026-12-03"), "higher-lower:2026-12-03");
  assert.deepEqual(
    [1, 0.5, 0].map((r) => resultWord(r as 1 | 0.5 | 0)),
    ["Win", "Draw", "Loss"],
  );
});

// ── Sad ──────────────────────────────────────────────────────────────

test("losing the series is a loss whatever else", () => {
  assert.equal(beatResult(false, null), 0);
  assert.equal(beatResult(false, -3), 0);
});

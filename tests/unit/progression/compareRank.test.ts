/**
 * Action: comparing two places on a board that isn't ranked by rating
 * (compareRank, src/domain/progression/modeBoards.ts): the Gauntlet board's
 * [best streak] and the Playoff Run board's [titles, finals, semis, runs].
 * Higher wins in each column, left to right; it's the sort comparator, so a
 * negative answer puts `a` first.
 *
 * Invalid input: n/a, both ranks always come from the same board's fold, so
 * they have the same columns and are whole numbers.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { compareRank } from "@/domain/progression/modeBoards";

// ── Happy path ────────────────────────────────────────────────────────────────

test("the higher first column ranks first, whatever the later columns say", () => {
  assert.ok(compareRank([2, 0, 0, 5], [1, 9, 9, 9]) < 0);
  assert.ok(compareRank([1, 9, 9, 9], [2, 0, 0, 5]) > 0);
});

test("a tie in a column is decided by the next one", () => {
  assert.ok(compareRank([1, 2, 0, 3], [1, 1, 5, 9]) < 0);
  assert.ok(compareRank([1, 1, 4, 9], [1, 1, 5, 0]) > 0);
});

test("sorting by it puts the board best first", () => {
  const ranks = [
    [0, 1, 2, 5],
    [1, 0, 0, 5],
    [0, 1, 3, 5],
    [0, 2, 0, 5],
    [1, 0, 0, 6],
  ];
  assert.deepEqual([...ranks].sort(compareRank), [
    [1, 0, 0, 6],
    [1, 0, 0, 5],
    [0, 2, 0, 5],
    [0, 1, 3, 5],
    [0, 1, 2, 5],
  ]);
});

// ── Sad path ─────────────────────────────────────────────────────────────────

test("equal ranks are a tie (0), left to the board's other tie-breaks", () => {
  assert.equal(compareRank([3], [3]), 0);
  assert.equal(compareRank([1, 2, 3, 4], [1, 2, 3, 4]), 0);
});

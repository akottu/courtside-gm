/**
 * A home card's short standings (src/domain/progression/boardSlots): the top five, or the top three, a gap and the
 * viewer when they're further down, always five rows tall; with `fill`, a short board's free places are open rows.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { boardSlots } from "@/domain/progression/boardSlots";

test("a viewer in the top five, or not on the board, sees the top five", () => {
  assert.deepEqual(boardSlots(12, 3, 5), [0, 1, 2, 3, 4]);
  assert.deepEqual(boardSlots(12, -1, 5), [0, 1, 2, 3, 4]);
});

test("a viewer below the top five sees the top three, a gap and themselves, five rows in all", () => {
  assert.deepEqual(boardSlots(12, 5, 5), [0, 1, 2, "gap", 5]);
  assert.deepEqual(boardSlots(40, 37, 5), [0, 1, 2, "gap", 37]);
});

test("a board shorter than five shows everyone", () => {
  assert.deepEqual(boardSlots(2, 1, 5), [0, 1]);
  assert.deepEqual(boardSlots(0, -1, 5), []);
});

test("with fill, a short board shows everyone, then an open row for each free place, five rows in all", () => {
  assert.deepEqual(boardSlots(2, 1, 5, true), [0, 1, "open", "open", "open"]);
  assert.deepEqual(boardSlots(0, -1, 5, true), ["open", "open", "open", "open", "open"]);
});

test("with fill, a full board and a viewer below it are unchanged: fill only adds open places", () => {
  assert.deepEqual(boardSlots(12, 3, 5, true), [0, 1, 2, 3, 4]);
  assert.deepEqual(boardSlots(12, 7, 5, true), [0, 1, 2, "gap", 7]);
});

test("nonsense sizes show nothing, and a place past the board's end is ignored", () => {
  assert.deepEqual(boardSlots(10, 2, 2), []);
  assert.deepEqual(boardSlots(-1, 0, 5), []);
  assert.deepEqual(boardSlots(5.5, 0, 5), []);
  assert.deepEqual(boardSlots(6, 9, 5), [0, 1, 2, 3, 4]);
  assert.deepEqual(boardSlots(10, 2, 2, true), [], "fill can't rescue a nonsense size");
});

test("a viewer with no place yet sees the top three, a gap and their own row, five rows in all", () => {
  assert.deepEqual(boardSlots(12, -1, 5, true, true), [0, 1, 2, "gap", "you"]);
  assert.deepEqual(boardSlots(4, -1, 5, true, true), [0, 1, 2, "gap", "you"], "even when everyone would fit");
  assert.deepEqual(boardSlots(1, -1, 5, true, true), [0, "open", "open", "gap", "you"]);
  assert.deepEqual(boardSlots(0, -1, 5, true, true), ["open", "open", "open", "gap", "you"]);
});

test("a viewer who has a place is shown at it, even when asked for their own row", () => {
  assert.deepEqual(boardSlots(12, 2, 5, true, true), [0, 1, 2, 3, 4]);
  assert.deepEqual(boardSlots(12, 8, 5, true, true), [0, 1, 2, "gap", 8]);
});

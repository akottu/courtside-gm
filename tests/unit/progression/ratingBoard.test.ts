// A mode's "Top rated" board (ratingBoard): GMs with enough rated games who played lately, best first,
// five places. The hourly rating pay and the ratings page read it.
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  RATING_ACTIVE_DAYS,
  RATING_BOARD_MIN_GAMES,
  RATING_PAY_PLACES,
  ratingBoard,
} from "@/domain/progression/ratingPay";
import { standing } from "../../helpers/progression";

const NOW = new Date("2026-12-01T06:40:00Z");
const RECENT = "2026-11-30T20:00:00Z";
const daysBefore = (days: number, extraMs = 0) => new Date(NOW.getTime() - days * 86_400_000 - extraMs).toISOString();
const users = (rows: { user_id: string }[]) => rows.map((r) => r.user_id);

// ── Happy ────────────────────────────────────────────────────────────

test("qualified GMs are ranked by rating, highest first", () => {
  const rows = [standing("standard", 1500, RECENT, 10, "a"), standing("standard", 1700, RECENT, 10, "b")];
  assert.deepEqual(users(ratingBoard(rows, "standard", NOW)), ["b", "a"]);
});

test("equal ratings are ranked by more games played, then by user id", () => {
  const rows = [
    standing("standard", 1500, RECENT, 10, "c"),
    standing("standard", 1500, RECENT, 20, "z"),
    standing("standard", 1500, RECENT, 10, "a"),
  ];
  assert.deepEqual(users(ratingBoard(rows, "standard", NOW)), ["z", "a", "c"]);
});

test("the board holds the top five places only", () => {
  const rows = [1000, 1100, 1200, 1300, 1400, 1500, 1600].map((r, i) => standing("standard", r, RECENT, 10, `u${i}`));
  const board = ratingBoard(rows, "standard", NOW);
  assert.equal(board.length, RATING_PAY_PLACES);
  assert.deepEqual(users(board), ["u6", "u5", "u4", "u3", "u2"]);
});

test("a GM with exactly the minimum games, last played exactly the active window ago, is on the board", () => {
  const edge = standing("standard", 1500, daysBefore(RATING_ACTIVE_DAYS), RATING_BOARD_MIN_GAMES, "edge");
  assert.deepEqual(users(ratingBoard([edge], "standard", NOW)), ["edge"]);
});

// ── Sad ──────────────────────────────────────────────────────────────

test("a GM one game short of the minimum is left off the board, however high the rating", () => {
  const few = standing("standard", 2500, RECENT, RATING_BOARD_MIN_GAMES - 1, "few");
  assert.deepEqual(ratingBoard([few], "standard", NOW), []);
});

test("a GM whose last rated game is a millisecond older than the active window is left off the board", () => {
  const stale = standing("standard", 2500, daysBefore(RATING_ACTIVE_DAYS, 1), 30, "stale");
  assert.deepEqual(ratingBoard([stale], "standard", NOW), []);
});

test("another mode's ratings are not on this mode's board", () => {
  const rows = [standing("blacktop", 2500, RECENT, 10, "bt"), standing("standard", 1200, RECENT, 10, "std")];
  assert.deepEqual(users(ratingBoard(rows, "standard", NOW)), ["std"]);
});

// ── Invalid input ────────────────────────────────────────────────────

test("a row whose last-played time can't be read is left off the board", () => {
  const rows = [standing("standard", 2500, "not a date", 30, "bad"), standing("standard", 1200, RECENT, 10, "ok")];
  assert.deepEqual(users(ratingBoard(rows, "standard", NOW)), ["ok"]);
});

test("an unknown mode has an empty board", () => {
  assert.deepEqual(ratingBoard([standing("standard", 1500, RECENT)], "not-a-mode", NOW), []);
});

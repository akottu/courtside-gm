// What a Perfect Team puzzle id stands for (parsePuzzleId,
// src/domain/modes/perfectPuzzles.ts; the page's ?p= and /api/perfect-team read
// it): today's or an earlier day's puzzle (d~YYYY-MM-DD), or one of a pool's
// numbered draws (all-stars~7); anything else, and days still to come, refused.
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  dailyPuzzleId,
  OLD_BOARD,
  offeredPuzzleNumber,
  parsePuzzleId,
  PERFECT_BOARD,
  PERFECT_BOARD_FROM,
  POOL_PUZZLE_FIRST,
  poolPuzzleId,
  PUZZLES_PER_POOL,
} from "@/domain/modes/perfectPuzzles";
import { POOLS, TODAY } from "../../helpers/perfectPuzzles";

// ── Happy ────────────────────────────────────────────────────────────

test("a pool puzzle is that pool's numbered draw, seeded as the old ?category=&n= link was", () => {
  assert.deepEqual(parsePuzzleId(poolPuzzleId("all-stars", 7), POOLS, TODAY), {
    id: "all-stars~7",
    category: "all-stars",
    seed: "perfect-team-all-stars-7",
    daily: false,
    board: OLD_BOARD,
  });
});

test("pool puzzles numbered past the first set deal the bigger board; the first set keeps the board they had", () => {
  assert.equal(parsePuzzleId(`all-stars~${PUZZLES_PER_POOL}`, POOLS, TODAY)!.board, OLD_BOARD);
  assert.equal(parsePuzzleId(`all-stars~${POOL_PUZZLE_FIRST}`, POOLS, TODAY)!.board, PERFECT_BOARD);
  assert.equal(parsePuzzleId(`all-stars~${2 * PUZZLES_PER_POOL}`, POOLS, TODAY)!.board, PERFECT_BOARD);
});

test("the next puzzle offered is always on the bigger board, across every number", () => {
  assert.equal(offeredPuzzleNumber(0), POOL_PUZZLE_FIRST);
  assert.equal(offeredPuzzleNumber(0.999999), 2 * PUZZLES_PER_POOL);
});

test("a day's puzzle deals the bigger board from its first day on; the days before keep theirs", () => {
  const day = PERFECT_BOARD_FROM;
  const before = new Date(Date.parse(`${day}T12:00:00Z`) - 86_400_000).toISOString().slice(0, 10);
  assert.equal(parsePuzzleId(dailyPuzzleId(day), POOLS, day)!.board, PERFECT_BOARD);
  assert.equal(parsePuzzleId(dailyPuzzleId(before), POOLS, day)!.board, OLD_BOARD);
});

test("the first and last draws of a pool are puzzles", () => {
  assert.ok(parsePuzzleId("all-stars~1", POOLS, TODAY));
  assert.ok(parsePuzzleId(`all-stars~${PUZZLES_PER_POOL}`, POOLS, TODAY));
});

test("today's puzzle is the day's Perfect Team draw from one of the pools", () => {
  const ref = parsePuzzleId(dailyPuzzleId(TODAY), POOLS, TODAY)!;
  assert.equal(ref.daily, true);
  assert.equal(ref.seed, `perfect-team-${TODAY}`);
  assert.ok(POOLS.includes(ref.category));
});

test("a day's puzzle is the same pool every time, and the days don't all share one pool", () => {
  const day = (d: string) => parsePuzzleId(dailyPuzzleId(d), POOLS, TODAY)!.category;
  assert.equal(day("2026-11-20"), day("2026-11-20"));
  const days = Array.from({ length: 14 }, (_, i) => day(`2026-11-${String(10 + i).padStart(2, "0")}`));
  assert.ok(new Set(days).size > 1, days.join(", "));
});

// ── Sad ──────────────────────────────────────────────────────────────

test("tomorrow's puzzle is refused until tomorrow", () => {
  assert.equal(parsePuzzleId("d~2026-12-04", POOLS, TODAY), null);
  assert.ok(parsePuzzleId("d~2026-12-04", POOLS, "2026-12-04"));
});

test("a pool that isn't in the puzzle list is refused, and with no pools there are no puzzles", () => {
  assert.equal(parsePuzzleId("no-such-pool~1", POOLS, TODAY), null);
  assert.equal(parsePuzzleId("all-stars~1", [], TODAY), null);
  assert.equal(parsePuzzleId(dailyPuzzleId(TODAY), [], TODAY), null, "no pools: no daily puzzle");
});

test("a draw number past the pool's puzzles is refused", () => {
  assert.equal(parsePuzzleId(`all-stars~${2 * PUZZLES_PER_POOL + 1}`, POOLS, TODAY), null);
});

// ── Invalid input ────────────────────────────────────────────────────

test("ids that aren't puzzle ids are refused", () => {
  for (const id of [
    "",
    "all-stars",
    "all-stars~",
    "all-stars~0",
    "all-stars~-1",
    "all-stars~1.5",
    "all-stars~01",
    "all-stars~1e1",
    "all-stars~1~2",
    "d~yesterday",
    "d~2026-1-5",
    "~1",
  ])
    assert.equal(parsePuzzleId(id, POOLS, TODAY), null, id);
});

test("a day's puzzle for a date that isn't on the calendar is refused", () => {
  for (const day of ["2025-02-30", "2025-13-01", "2025-00-10", "2025-04-31", "2025-06-00", "0000-00-00", "2023-02-29"])
    assert.equal(parsePuzzleId(dailyPuzzleId(day), POOLS, TODAY), null, day);
  assert.ok(parsePuzzleId(dailyPuzzleId("2024-02-29"), POOLS, TODAY), "a leap day is a real date");
});

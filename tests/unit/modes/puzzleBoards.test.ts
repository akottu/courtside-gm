/**
 * The puzzle day boards' rows (src/domain/modes/puzzleBoards.ts): dayBoardRows
 * turns a board function's rows into what the board shows (place, result,
 * time) in the database's order; puzzleTime writes a try's seconds; and
 * isDayBoardFormat says which formats have a day board.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  DAY_BOARD_FORMATS,
  DAY_BOARD_RULE,
  dayBoardRows,
  isDayBoardFormat,
  myPuzzleDays,
  puzzleTime,
  type DayBoardRaw,
} from "@/domain/modes/puzzleBoards";

const raw = (over: Partial<DayBoardRaw>): DayBoardRaw => ({
  user_id: `u-${Math.random()}`,
  display_name: "GM",
  avatar_url: null,
  seconds: 65,
  ...over,
});

// ── Happy path ────────────────────────────────────────────────────────────────

test("Perfect Team rows show the team score and time, placed 1, 2, 3 in the board's order", () => {
  const rows = dayBoardRows("perfect-team", [raw({ score: 86.6, seconds: 42 }), raw({ score: 85.04, seconds: 3725 })]);
  assert.deepEqual(
    rows.map((r) => [r.place, r.result, r.time]),
    [
      [1, "86.6", "0:42"],
      [2, "85.0", "1:02:05"],
    ],
  );
});

test("Higher or Lower rows show the streak", () => {
  assert.deepEqual(
    dayBoardRows("higher-lower", [raw({ streak: 12 }), raw({ streak: 0 })]).map((r) => [r.place, r.result]),
    [
      [1, "12 in a row"],
      [2, "0 in a row"],
    ],
  );
});

test("Beat the Number places the winners by spend against par; a lost series has no place", () => {
  const rows = dayBoardRows("beat-the-number", [
    raw({ won: true, cost: 31, par: 38 }),
    raw({ won: true, cost: 38, par: 38 }),
    raw({ won: true, cost: 41, par: 38 }),
    raw({ won: false, cost: 20, par: 38, series_result: "4-2" }),
  ]);
  assert.deepEqual(
    rows.map((r) => [r.place, r.result]),
    [
      [1, "$31 · −7"],
      [2, "$38 · E"],
      [3, "$41 · +3"],
      [null, "lost 4-2"],
    ],
  );
});

test("Rescue Job places the rescues by team score; a sunk one has no place", () => {
  const rows = dayBoardRows("rescue-job", [
    raw({ won: true, team_score: 88.25 }),
    raw({ won: false, team_score: 95, series_result: "4-1" }),
  ]);
  assert.deepEqual(
    rows.map((r) => [r.place, r.result]),
    [
      [1, "88.3"],
      [null, "sank 4-1"],
    ],
  );
});

test("every daily puzzle has a day board and a rule to show", () => {
  assert.deepEqual([...DAY_BOARD_FORMATS], ["perfect-team", "higher-lower", "beat-the-number", "rescue-job"]);
  for (const f of DAY_BOARD_FORMATS) {
    assert.ok(isDayBoardFormat(f));
    assert.match(DAY_BOARD_RULE[f], /fastest/);
  }
});

// ── Sad path ──────────────────────────────────────────────────────────────────

test("a try with no opening on record has no time", () => {
  assert.equal(dayBoardRows("perfect-team", [raw({ score: 80, seconds: null })])[0].time, null);
  assert.equal(puzzleTime(null), null);
  assert.equal(puzzleTime(undefined), null);
});

test("an empty board has no rows", () => {
  assert.deepEqual(dayBoardRows("rescue-job", []), []);
});

test("other formats have no day board", () => {
  for (const f of ["standard", "perfect-team:2026-12-09", "", null, 3]) assert.equal(isDayBoardFormat(f), false);
});

// ── Invalid input ─────────────────────────────────────────────────────────────

test("a negative, broken or fractional time is shown sensibly", () => {
  assert.equal(puzzleTime(-5), null);
  assert.equal(puzzleTime(Number.NaN), null);
  assert.equal(puzzleTime(Number.POSITIVE_INFINITY), null);
  assert.equal(puzzleTime(59.9), "0:59");
  assert.equal(puzzleTime(0), "0:00");
});

test("a row missing its puzzle's columns shows zeros rather than failing", () => {
  assert.deepEqual(
    dayBoardRows("perfect-team", [raw({})]).map((r) => r.result),
    ["0.0"],
  );
  assert.deepEqual(
    dayBoardRows("beat-the-number", [raw({ won: false })]).map((r) => r.result),
    ["lost"],
  );
});

// ── myPuzzleDays: "done today" from the account's own saved tries ─────────────

test("the account's tries read as each puzzle words them in the browser", () => {
  assert.deepEqual(
    myPuzzleDays([
      { format: "perfect-team", result: { score: 86.6, result: 1 } },
      { format: "higher-lower", result: { streak: 7 } },
      { format: "beat-the-number", result: { won: true, cost: 31, par: 34 } },
      { format: "rescue-job", result: { won: true, series_result: "4-2" } },
    ]),
    {
      "perfect-team": "Perfect!",
      "higher-lower": "7 in a row",
      "beat-the-number": "-3 to par",
      "rescue-job": "Rescued 4-2",
    },
  );
});

test("a try that fell short reads as such: a team score, over par, even par, a lost series, a sunk rescue", () => {
  assert.deepEqual(
    myPuzzleDays([
      { format: "perfect-team", result: { score: 85.04, result: 0.5 } },
      { format: "beat-the-number", result: { won: true, cost: 41, par: 38 } },
      { format: "rescue-job", result: { won: false, series_result: "4-1" } },
    ]),
    { "perfect-team": "Team 85.0", "beat-the-number": "+3 to par", "rescue-job": "Lost 4-1" },
  );
  assert.deepEqual(myPuzzleDays([{ format: "beat-the-number", result: { won: true, cost: 38, par: 38 } }]), {
    "beat-the-number": "Even par",
  });
  assert.deepEqual(myPuzzleDays([{ format: "beat-the-number", result: { won: false, cost: 20, par: 38 } }]), {
    "beat-the-number": "Lost the series",
  });
});

test("nothing played today is nothing done, and rows for other formats or without a result are skipped", () => {
  assert.deepEqual(myPuzzleDays([]), {});
  assert.deepEqual(
    myPuzzleDays([
      { format: "standard", result: { streak: 3 } },
      { format: "higher-lower", result: null },
    ]),
    {},
  );
});

/**
 * The prize boards' CPU levels (src/domain/progression/boardLevels): each board
 * draws one level from its range per day or week, the same for everyone, from
 * its first day or week on the new rules; before, its old level. Also the
 * series margin the boards rank by.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  BOARD_LEVELS,
  boardLevel,
  challengeCpu,
  challengeFreshRolls,
  dailyCpu,
  dailyRanksLosses,
  modeWeekCpu,
  seriesMargin,
} from "@/domain/progression/boardLevels";
import { modeWeekById } from "@/domain/progression/modeOfTheWeek";
import { CPU_TIER_IDS } from "@/domain/cpu/cpu";

/** Every day of 2027 ("2027-01-01" ...). */
const DAYS = Array.from({ length: 365 }, (_, i) => new Date(Date.UTC(2027, 0, 1 + i)).toISOString().slice(0, 10));

test("each board's level is always in its range, and every level in the range comes up", () => {
  for (const board of ["daily", "challenge", "modeWeek"] as const) {
    const seen = new Set(DAYS.map((d) => boardLevel(board, d)));
    assert.deepEqual(Array.from(seen).sort(), [...BOARD_LEVELS[board]].sort(), board);
  }
});

test("a board's level for a day is the same every time it's asked (everyone faces the same CPU)", () => {
  assert.deepEqual(
    DAYS.map((d) => boardLevel("daily", d)),
    DAYS.map((d) => boardLevel("daily", d)),
  );
});

test("the ranges are Starter-All-NBA (daily), All-Star-Hall of Fame (weekly), All-NBA-Legend (Mode of the Week)", () => {
  const span = (levels: readonly string[]) => levels.map((l) => CPU_TIER_IDS.indexOf(l as never) + 1);
  assert.deepEqual(span(BOARD_LEVELS.daily), [3, 4, 5]);
  assert.deepEqual(span(BOARD_LEVELS.challenge), [4, 5, 6]);
  assert.deepEqual(span(BOARD_LEVELS.modeWeek), [5, 6, 7]);
});

test("the Daily Draft keeps Starter and wins-only up to Dec 12, 2026, and draws its level and ranks losses from Dec 13", () => {
  assert.equal(dailyCpu("2026-12-12"), "starter");
  assert.equal(dailyRanksLosses("2026-12-12"), false);
  assert.equal(dailyCpu("2026-12-13"), boardLevel("daily", "2026-12-13"));
  assert.equal(dailyRanksLosses("2026-12-13"), true);
});

test("the Weekly Challenge keeps All-NBA and one fixed roll through 2026-W50, then draws its level and rolls fresh each try", () => {
  assert.equal(challengeCpu("2026-W50"), "superstar");
  assert.equal(challengeFreshRolls("2026-W50"), false);
  for (const week of ["2026-W51", "2026-W52", "2027-W01"]) {
    assert.equal(challengeCpu(week), boardLevel("challenge", week));
    assert.equal(challengeFreshRolls(week), true, week);
  }
});

test("Mode of the Week keeps its old draw (any level) for the week of Dec 10, and uses its range from Dec 17", () => {
  assert.equal(modeWeekCpu("2026-12-10"), null);
  assert.equal(modeWeekById("2026-12-17")!.cpu, boardLevel("modeWeek", "2026-12-17"));
  for (let i = 0; i < 52; i++) {
    const id = new Date(Date.UTC(2026, 11, 17 + 7 * i)).toISOString().slice(0, 10);
    assert.ok((BOARD_LEVELS.modeWeek as readonly string[]).includes(modeWeekById(id)!.cpu), id);
  }
});

test("a series' margin is the game gap, positive for a win and negative for a loss", () => {
  assert.equal(seriesMargin("4-0", true), 4);
  assert.equal(seriesMargin("4-3", true), 1);
  assert.equal(seriesMargin("4-1", false), -3);
});

test("a malformed series result counts as no margin", () => {
  assert.equal(seriesMargin("", true), 0);
  assert.equal(seriesMargin("x-y", false), 0);
});

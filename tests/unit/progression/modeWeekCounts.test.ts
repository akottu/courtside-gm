// Whether a saved game is a fair Mode of the Week try at a day (countsForDay;
// src/domain/progression/modeOfTheWeek.ts): the week's mode and that day's
// pool, saved after the try started, and not long after the day ended.
import assert from "node:assert/strict";
import { test } from "node:test";
import { countsForDay, modeWeekById, modeWeekDay } from "@/domain/progression/modeOfTheWeek";

const run = modeWeekDay(modeWeekById("2026-12-03")!, "2026-12-05");
const started = "2026-12-05T15:00:00Z";
const game = (over: Partial<{ mode: string; category: string; played_at: string }> = {}) => ({
  mode: run.mode,
  category: run.pool,
  played_at: "2026-12-05T15:20:00Z",
  ...over,
});

// ── Happy ────────────────────────────────────────────────────────────

test("the week's mode and the day's pool, finished after the try started, counts", () => {
  assert.equal(countsForDay(run, game(), started), true);
});

test("a try started just before midnight may finish just after it", () => {
  // Midnight Eastern on Dec 6 is 05:00 UTC.
  assert.equal(countsForDay(run, game({ played_at: "2026-12-06T05:30:00Z" }), "2026-12-06T04:50:00Z"), true);
});

// ── Sad ──────────────────────────────────────────────────────────────

test("another mode, or another day's pool, doesn't count", () => {
  assert.equal(countsForDay(run, game({ mode: "not-the-mode" }), started), false);
  const nextDay = modeWeekDay(modeWeekById("2026-12-03")!, "2026-12-06");
  assert.notEqual(nextDay.pool, run.pool);
  assert.equal(countsForDay(run, game({ category: nextDay.pool }), started), false);
});

test("a game saved before the try started doesn't count", () => {
  assert.equal(countsForDay(run, game({ played_at: "2026-12-05T14:59:00Z" }), started), false);
});

test("a game saved long after the day ended doesn't count", () => {
  assert.equal(countsForDay(run, game({ played_at: "2026-12-06T12:00:00Z" }), started), false);
});

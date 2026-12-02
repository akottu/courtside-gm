/**
 * Action: placing an instant on its Eastern day and hour (easternDayHour), which
 * the analytics report and the activity page's "today" counts use.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { easternDayHour } from "@/domain/site/analyticsReport";

// ── Happy path ────────────────────────────────────────────────────────────────

test("an evening in Eastern time is still the previous day just after midnight UTC", () => {
  assert.deepEqual(easternDayHour("2026-12-01T03:30:00Z"), { day: "2026-11-30", hour: 22 });
});

test("midnight Eastern starts the new day at hour 0", () => {
  assert.deepEqual(easternDayHour("2026-12-01T05:10:00Z"), { day: "2026-12-01", hour: 0 });
});

test("a Date gives the same day and hour as its ISO string", () => {
  assert.deepEqual(easternDayHour(new Date("2026-07-04T16:00:00Z")), { day: "2026-07-04", hour: 12 });
});

test("summer uses daylight time (UTC-4), winter standard time (UTC-5)", () => {
  assert.deepEqual(easternDayHour("2026-07-01T04:30:00Z"), { day: "2026-07-01", hour: 0 });
  assert.deepEqual(easternDayHour("2026-01-01T04:30:00Z"), { day: "2025-12-31", hour: 23 });
});

// ── Sad path: the days clocks change ──────────────────────────────────────────

test("when clocks spring forward the hour jumps from 1 AM to 3 AM", () => {
  assert.deepEqual(easternDayHour("2026-03-08T06:59:00Z"), { day: "2026-03-08", hour: 1 });
  assert.deepEqual(easternDayHour("2026-03-08T07:00:00Z"), { day: "2026-03-08", hour: 3 });
});

test("when clocks fall back, 1 AM happens twice", () => {
  assert.deepEqual(easternDayHour("2026-11-01T05:30:00Z"), { day: "2026-11-01", hour: 1 });
  assert.deepEqual(easternDayHour("2026-11-01T06:30:00Z"), { day: "2026-11-01", hour: 1 });
});

// ── Invalid input ─────────────────────────────────────────────────────────────

test("an unreadable time is refused with a RangeError", () => {
  assert.throws(() => easternDayHour("not a date"), RangeError);
});

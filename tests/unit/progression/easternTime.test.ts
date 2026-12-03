// Eastern-time helpers behind the weekly resets (eastern, easternMidnight;
// src/domain/progression/weeklyChallenge.ts): the Eastern calendar date,
// hour and weekday of a moment, and the instant of midnight on a date, in
// standard time and daylight time.
import assert from "node:assert/strict";
import { test } from "node:test";
import { eastern, easternMidnight } from "@/domain/progression/weeklyChallenge";

// ── Happy ────────────────────────────────────────────────────────────

test("a moment's Eastern date, hour and weekday (Thursday is 4)", () => {
  assert.deepEqual(eastern(Date.parse("2026-12-03T05:00:00Z")), { y: 2026, m: 11, d: 3, hour: 0, weekday: 4 });
});

test("midnight is 05:00 UTC in standard time and 04:00 UTC in daylight time", () => {
  assert.equal(new Date(easternMidnight(2026, 11, 3)).toISOString(), "2026-12-03T05:00:00.000Z");
  assert.equal(new Date(easternMidnight(2027, 5, 10)).toISOString(), "2027-06-10T04:00:00.000Z");
});

// ── Sad ──────────────────────────────────────────────────────────────

test("late Wednesday evening UTC-side is still Wednesday in Eastern time", () => {
  const e = eastern(Date.parse("2026-12-03T04:59:00Z"));
  assert.deepEqual([e.d, e.hour, e.weekday], [2, 23, 3]);
});

test("on the day clocks spring forward, midnight is still standard time (05:00 UTC)", () => {
  assert.equal(new Date(easternMidnight(2027, 2, 14)).toISOString(), "2027-03-14T05:00:00.000Z");
});

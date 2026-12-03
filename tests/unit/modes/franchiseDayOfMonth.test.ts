/**
 * dayOfMonth (src/domain/modes/franchise.ts): days of the Franchise month
 * already gone at a moment, read in Eastern time (0 on the 1st). A late
 * joiner's starting money depends on it. Passes under any machine time zone.
 *
 * No invalid-input path: callers pass the server's clock (new Date()), never a
 * value from a player. (An Invalid Date gives NaN, not an error.)
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { dayOfMonth } from "@/domain/modes/franchise";

// ── Happy ────────────────────────────────────────────────────────────

test("midday Eastern on December 15th: 14 days gone", () => {
  assert.equal(dayOfMonth(new Date("2026-12-15T17:00:00Z")), 14);
});

test("the 1st of the month is day 0, and the 31st is day 30", () => {
  assert.equal(dayOfMonth(new Date("2026-12-01T12:00:00Z")), 0);
  assert.equal(dayOfMonth(new Date("2026-12-31T12:00:00Z")), 30);
});

// ── Sad ──────────────────────────────────────────────────────────────

test("just before midnight Eastern (05:00 UTC in winter) it's still the last day of the old month", () => {
  assert.equal(dayOfMonth(new Date("2026-12-01T04:59:59Z")), 29);
  assert.equal(dayOfMonth(new Date("2026-12-01T05:00:00Z")), 0);
});

test("in summer the day turns at 04:00 UTC (Eastern daylight time)", () => {
  assert.equal(dayOfMonth(new Date("2026-07-01T03:59:59Z")), 29);
  assert.equal(dayOfMonth(new Date("2026-07-01T04:00:00Z")), 0);
});
